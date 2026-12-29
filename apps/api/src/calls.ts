import type { FastifyInstance } from 'fastify';
import type { Redis } from 'ioredis';
import { randomUUID } from 'node:crypto';
import { WebSocketServer, type WebSocket } from 'ws';
import {
  MetaApiError,
  TG_CALLS_ON,
  TG_CALL_CMD,
  TG_FRAME_BYTES,
  tgMicChannel,
  tgSpkChannel,
  decryptJson,
  graphGet,
  graphPost,
  listWaCalls,
  looksLikeSdp,
  parseWaCallPermission,
  parseWaCallingSettings,
  patchWaCall,
  readWaCall,
  waCallActionBody,
  waCallAnswerBody,
  waCallConnectBody,
  waCallLockKey,
  waCallPermissionBody,
  waCallingSettingsBody,
  withTenant,
  type CallRedis,
  type GraphOptions,
  type Pool,
  type NotifyPayload,
  type WaCallState,
} from '@omnidesk/core';
import { channelScope } from './scope.js';

/**
 * Звонки WhatsApp Business в кабинете.
 *
 * Голос через нас не идёт: браузер оператора и Meta соединяются
 * напрямую. Здесь — только переговоры о соединении. Браузер приносит
 * своё описание соединения (SDP), мы передаём его в Meta под токеном
 * канала; то, что прислала Meta, лежит в Redis, и браузер забирает
 * его обычным опросом.
 *
 * Опрос, а не сокет, потому что так устроен весь кабинет, и для
 * звонка этого хватает: у оператора на ответ 30–60 секунд, а опрос
 * идёт раз в две. Запрос дешёвый — одно чтение из Redis, в базу он
 * ходит только когда звонок действительно есть.
 *
 * Звонки Telegram устроены иначе, и это видно по коду. Официального
 * пути для них нет: звонок держит служба сессий, а не браузер. Ей мы
 * шлём команды (принять, отклонить, позвонить) через Redis, а звук
 * оператора и собеседника идёт через нас сокетом — кадрами по 10 мс.
 * Состояние звонка лежит в том же хеше, поле provider = 'tg'.
 *
 * Чего здесь нет и что стоит знать заранее:
 *  — своего медиасервера и TURN. Если сеть оператора не выпускает
 *    UDP наружу, звонок соединится, а звука не будет;
 *  — записи разговора;
 *  — видео: у Meta его пока нет.
 */

interface Auth {
  tenantId: string;
  userId: string;
}

export interface CallsDeps {
  pool: Pool;
  masterKey: Buffer;
  requireAuth: (req: unknown) => Auth | null;
  redis: Redis;
  /**
   * Адрес Graph API. В работе не задаётся; нужен, чтобы проверить
   * звонок целиком на подставном сервере, не трогая настоящую Meta.
   */
  graphRoot?: string;
  /**
   * Сообщить телефонам команды, что звонок принят или отклонён: карточка
   * вызова в шторке больше не нужна. Не задано — карточку уберёт конец
   * звонка.
   */
  callEnded?: (tenantId: string, payload: NotifyPayload, dedup: string) => Promise<unknown>;
}

/** Сколько звонок может звенеть, прежде чем мы перестанем его показывать. Meta ждёт ответа до минуты. */
const RING_MS = 90_000;
/** Сколько ждём ответа на исходящий. */
const DIAL_MS = 120_000;
/** Разговор длиннее — это забытая запись, а не разговор. */
const TALK_MS = 4 * 3600_000;
/** Сколько после конца звонок ещё виден вкладкам: чтобы та, где шёл разговор, успела его закрыть. */
const ENDED_MS = 20_000;

const PERMISSION_TEXT_DEFAULT = 'Можна вам зателефонувати у WhatsApp?';

export function registerCalls(app: FastifyInstance, deps: CallsDeps): void {
  const { pool, masterKey, requireAuth } = deps;
  const redis = deps.redis as unknown as CallRedis;
  const graph: GraphOptions = deps.graphRoot ? { root: deps.graphRoot } : {};
  const auth401 = { error: 'unauthorized' };

  /** Канал WhatsApp Business, если он есть и человеку виден. Токен наружу не уходит. */
  async function waChannel(
    auth: Auth,
    channelId: string,
  ): Promise<{ id: string; phoneNumberId: string; token: string } | null> {
    if (!/^[0-9a-f-]{36}$/i.test(channelId)) return null;
    const row = await withTenant(pool, auth.tenantId, async (db) => {
      const { rows } = await db.query<{ id: string; credentials_enc: Buffer | null }>(
        `SELECT c.id, c.credentials_enc
           FROM channels c
          WHERE c.id = $1 AND c.type = 'whatsapp'
            AND ${channelScope('c.id', '$2')}`,
        [channelId, auth.userId],
      );
      return rows[0] ?? null;
    });
    if (!row?.credentials_enc) return null;
    try {
      const creds = decryptJson<{ pageId?: string; pageToken?: string }>(
        masterKey, auth.tenantId, row.credentials_enc,
      );
      if (!creds.pageId || !creds.pageToken) return null;
      return { id: row.id, phoneNumberId: creds.pageId, token: creds.pageToken };
    } catch {
      return null;
    }
  }

  /** Диалог, его канал и номер собеседника — всё, что нужно, чтобы позвонить. */
  async function waConversation(auth: Auth, conversationId: string) {
    if (!/^[0-9a-f-]{36}$/i.test(conversationId)) return null;
    return withTenant(pool, auth.tenantId, async (db) => {
      const { rows } = await db.query<{
        id: string; channel_id: string; channel_type: string; contact_id: string;
        peer: string | null; name: string | null;
      }>(
        `SELECT c.id, c.channel_id, ch.type AS channel_type, c.contact_id,
                (SELECT ci.external_id FROM contact_identities ci
                  WHERE ci.contact_id = c.contact_id AND ci.channel_type = ch.type
                  LIMIT 1) AS peer,
                ct.display_name AS name
           FROM conversations c
           JOIN channels ch ON ch.id = c.channel_id
           JOIN contacts ct ON ct.id = c.contact_id
          WHERE c.id = $1
            AND ${channelScope('c.channel_id', '$2')}`,
        [conversationId, auth.userId],
      );
      return rows[0] ?? null;
    });
  }

  async function userName(auth: Auth): Promise<string> {
    const name = await withTenant(pool, auth.tenantId, async (db) => {
      const { rows } = await db.query<{ full_name: string | null; email: string | null }>(
        `SELECT full_name, email FROM users WHERE id = $1`,
        [auth.userId],
      );
      return rows[0]?.full_name || rows[0]?.email || '';
    });
    return String(name).slice(0, 80);
  }

  /** Что Meta сказала об отказе — одной строкой, годной показать человеку. */
  function metaMessage(err: unknown): string {
    if (err instanceof MetaApiError) return String(err.body.message ?? err.message).slice(0, 300);
    return err instanceof Error ? err.message.slice(0, 300) : 'error';
  }

  /** Звонок по идентификатору — только свой и только в видимом канале. */
  async function ownCall(
    auth: Auth,
    callId: string,
  ): Promise<{ state: WaCallState; channel: { id: string; phoneNumberId: string; token: string } } | null> {
    if (!/^[A-Za-z0-9._=:-]{6,200}$/.test(callId)) return null;
    const state = await readWaCall(redis, callId);
    // Идентификатор звонка выдаёт Meta, и угадать чужой нельзя — но
    // проверка компании здесь не от угадывания, а по правилу: чужое
    // состояние не отдаём, даже если кто-то узнал идентификатор.
    if (!state || state.tenantId !== auth.tenantId || !state.channelId) return null;
    const channel = await waChannel(auth, state.channelId);
    return channel ? { state, channel } : null;
  }

  /** Виден ли человеку канал — любой, не только WhatsApp. */
  async function channelSeen(auth: Auth, channelId: string): Promise<boolean> {
    if (!/^[0-9a-f-]{36}$/i.test(channelId)) return false;
    return withTenant(pool, auth.tenantId, async (db) => {
      const { rows } = await db.query(
        `SELECT 1 FROM channels c WHERE c.id = $1 AND ${channelScope('c.id', '$2')}`,
        [channelId, auth.userId],
      );
      return rows.length > 0;
    });
  }

  /** Звонок Telegram по идентификатору — свой и в видимом канале. */
  async function ownTgCall(auth: Auth, callId: string): Promise<WaCallState | null> {
    if (!/^[A-Za-z0-9._=:-]{6,200}$/.test(callId)) return null;
    const state = await readWaCall(redis, callId);
    if (!state || state.provider !== 'tg' || state.tenantId !== auth.tenantId || !state.channelId) return null;
    return (await channelSeen(auth, state.channelId)) ? state : null;
  }

  /** Звонок принят или отклонён здесь — на остальных устройствах он больше не «звонит». */
  const dismiss = (state: WaCallState, callId: string, text: string): void => {
    if (!deps.callEnded || !state.tenantId) return;
    void deps.callEnded(
      state.tenantId,
      {
        who: state.peerName ?? (state.peer ? (state.provider === 'tg' ? state.peer : '+' + state.peer) : null),
        text,
        channel: state.provider === 'tg' ? 'Telegram' : 'whatsapp',
        channelId: state.channelId ?? null,
        conversationId: state.conversationId ?? null,
        call: 'end',
        callId,
      },
      `call-end:${callId}`,
    ).catch(() => undefined);
  };

  const tgOn = async (): Promise<boolean> => (await deps.redis.get(TG_CALLS_ON)) === '1';
  const tgCmd = (cmd: Record<string, unknown>) => deps.redis.publish(TG_CALL_CMD, JSON.stringify(cmd));

  /** Работают ли звонки Telegram: кабинет спрашивает один раз при входе. */
  app.get('/calls/caps', async (req, reply) => {
    const auth = requireAuth(req);
    if (!auth) return reply.code(401).send(auth401);
    return { telegram: await tgOn() };
  });

  // ───────────────────────── что сейчас звонит ─────────────────────────

  app.get('/calls', async (req, reply) => {
    const auth = requireAuth(req);
    if (!auth) return reply.code(401).send(auth401);

    const all = await listWaCalls(redis, auth.tenantId);
    if (!all.length) return { calls: [] };

    const now = Date.now();
    const live = all.filter((c) => {
      const started = Number(c.startedAt ?? 0);
      const age = now - started;
      if (c.state === 'ringing') return age < RING_MS;
      if (c.state === 'dialing') return age < DIAL_MS;
      if (c.state === 'active') return age < TALK_MS;
      if (c.state === 'ended') return now - Number(c.endedAt ?? 0) < ENDED_MS;
      return false;
    });
    if (!live.length) return { calls: [] };

    // Каналы, которые человеку видны: звонок в чужой для него канал он
    // не должен ни увидеть, ни принять.
    const ids = Array.from(new Set(live.map((c) => c.channelId).filter(Boolean))) as string[];
    const seen = await withTenant(pool, auth.tenantId, async (db) => {
      const { rows } = await db.query<{ id: string }>(
        `SELECT c.id FROM channels c
          WHERE c.id = ANY($1::uuid[]) AND ${channelScope('c.id', '$2')}`,
        [ids, auth.userId],
      );
      return new Set(rows.map((r) => r.id));
    });

    return {
      calls: live
        .filter((c) => c.channelId && seen.has(c.channelId))
        .map((c) => {
          const mine = c.userId === auth.userId;
          return {
            id: c.id,
            provider: c.provider === 'tg' ? 'tg' : 'wa',
            error: c.state === 'ended' && mine ? c.error ?? null : null,
            direction: c.direction === 'out' ? 'out' : 'in',
            state: c.state,
            channelId: c.channelId,
            conversationId: c.conversationId ?? null,
            contactId: c.contactId ?? null,
            name: c.peerName ?? null,
            phone: c.peer ? '+' + c.peer : null,
            startedAt: Number(c.startedAt ?? 0) || null,
            acceptedAt: Number(c.acceptedAt ?? 0) || null,
            mine,
            userName: c.userName ?? null,
            remoteRinging: c.remoteRinging === '1',
            result: c.result ?? null,
            // Описание соединения отдаём только тому, кому оно нужно:
            // предложение — пока звонок звенит, ответ — тому, кто набрал.
            offerSdp: c.state === 'ringing' && c.direction !== 'out' ? c.offerSdp ?? null : null,
            answerSdp: mine && c.direction === 'out' && c.state !== 'ended' ? c.answerSdp ?? null : null,
          };
        }),
    };
  });

  // ───────────────────────── журнал звонков ─────────────────────────

  /**
   * Все звонки компании списком: когда, с кем, чем кончился и сколько
   * длился.
   *
   * Отдельного хранилища у журнала нет: это те же отметки, что стоят в
   * лентах диалогов, собранные вместе. Поэтому в нём нет звонков,
   * которых не видно в диалоге, и нет расхождений между «в чате
   * написано» и «в журнале написано».
   *
   * Человек видит звонки только тех каналов, которые ему видны.
   * Листается назад по времени: `before` — время последней строки.
   */
  app.get<{ Querystring: { before?: string; limit?: string; kind?: string } }>(
    '/calls/history',
    async (req, reply) => {
      const auth = requireAuth(req);
      if (!auth) return reply.code(401).send(auth401);

      const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 50));
      const beforeMs = req.query.before ? Date.parse(String(req.query.before)) : NaN;
      const before = Number.isFinite(beforeMs) ? new Date(beforeMs) : null;
      const kind = ['in', 'out', 'missed'].includes(String(req.query.kind)) ? String(req.query.kind) : '';

      const rows = await withTenant(pool, auth.tenantId, async (db) => {
        const { rows: found } = await db.query<{
          id: string; sent_at: Date; direction: string; result: string | null; seconds: number | null;
          conversation_id: string; contact_id: string; display_name: string | null; phone_e164: string | null;
          channel_id: string; channel_type: string; channel_name: string | null;
          user_name: string | null; user_email: string | null; auto: boolean | null;
          rec_id: string | null; rec_here: boolean | null; rec_crm: string | null;
          rec_crm_kind: string | null; rec_error: string | null;
        }>(
          `SELECT m.id, m.sent_at, m.direction,
                  m.content->>'result' AS result,
                  NULLIF(m.content->>'seconds', '')::int AS seconds,
                  (m.content->>'auto')::bool AS auto,
                  m.conversation_id, c.contact_id, ct.display_name, ct.phone_e164,
                  ch.id AS channel_id, ch.type AS channel_type, ch.display_name AS channel_name,
                  u.full_name AS user_name, u.email AS user_email,
                  r.id AS rec_id, (r.storage_key IS NOT NULL) AS rec_here, r.crm_status AS rec_crm,
                  r.crm_kind AS rec_crm_kind, r.crm_error AS rec_error
             FROM messages m
             LEFT JOIN call_recordings r ON r.call_id = m.external_id
             JOIN conversations c ON c.id = m.conversation_id
             JOIN contacts ct ON ct.id = c.contact_id
             JOIN channels ch ON ch.id = m.channel_id
             LEFT JOIN users u ON u.id = m.sender_user_id
            WHERE m.kind = 'call'
              AND ${channelScope('m.channel_id', '$1')}
              AND ($2::timestamptz IS NULL OR m.sent_at < $2)
              AND ($3::text = ''
                OR ($3::text = 'missed' AND m.direction::text = 'in'
                    AND m.content->>'result' IS DISTINCT FROM 'answered')
                OR ($3::text IN ('in', 'out') AND m.direction::text = $3::text))
            ORDER BY m.sent_at DESC
            LIMIT $4`,
          [auth.userId, before, kind, limit + 1],
        );
        return found;
      });

      const more = rows.length > limit;
      return {
        calls: rows.slice(0, limit).map((r) => ({
          id: r.id,
          at: r.sent_at,
          direction: r.direction === 'out' ? 'out' : 'in',
          result: r.result ?? null,
          seconds: r.seconds ?? null,
          // Отметку поставил человек руками или её записал сам звонок.
          auto: r.auto === true,
          conversationId: r.conversation_id,
          contactId: r.contact_id,
          name: r.display_name,
          phone: r.phone_e164,
          channelId: r.channel_id,
          channelType: r.channel_type,
          channelName: r.channel_name,
          userName: r.user_name || r.user_email || null,
          /* Запись разговора: где она сейчас. here — лежит у нас и её
             можно послушать; иначе она только в CRM. */
          recording: r.rec_id
            ? {
                id: r.rec_id,
                here: r.rec_here === true,
                crm: r.rec_crm ?? 'none',
                crmKind: r.rec_crm_kind,
                error: r.rec_error,
              }
            : null,
        })),
        more,
      };
    },
  );

  // ───────────────────────── замер звука ─────────────────────────

  /**
   * Что браузер оператора знает о звуке звонка: сколько ушло и пришло,
   * слышен ли микрофон, жив ли сокет.
   *
   * Голос WhatsApp идёт между браузером и Meta мимо нас, и без этого
   * замера на вопрос «почему клиент меня не слышал» ответить нечем:
   * в наших логах такой звонок выглядит безупречно. Пишется только в
   * лог, числа и короткие строки; самого звука здесь нет.
   */
  const statValue = (v: unknown, depth: number): unknown => {
    if (typeof v === 'number') return Number.isFinite(v) ? v : null;
    if (typeof v === 'boolean' || v === null) return v;
    if (typeof v === 'string') return v.slice(0, 80);
    if (depth > 0 && v && typeof v === 'object' && !Array.isArray(v)) {
      const out: Record<string, unknown> = {};
      for (const [k, val] of Object.entries(v as Record<string, unknown>).slice(0, 24)) {
        if (/^[A-Za-z][A-Za-z0-9]{0,23}$/.test(k)) out[k] = statValue(val, depth - 1);
      }
      return out;
    }
    return null;
  };

  app.post<{ Params: { id: string }; Body: Record<string, unknown> }>(
    '/calls/:id/stats',
    { bodyLimit: 8 * 1024 },
    async (req, reply) => {
      const auth = requireAuth(req);
      if (!auth) return reply.code(401).send(auth401);
      if (!/^[A-Za-z0-9._=:-]{6,200}$/.test(req.params.id)) return reply.code(404).send({ error: 'call_not_found' });
      const state = await readWaCall(redis, req.params.id);
      if (!state || state.tenantId !== auth.tenantId) return reply.code(404).send({ error: 'call_not_found' });
      req.log.info(
        { callId: req.params.id, userId: auth.userId, stats: statValue(req.body ?? {}, 2) },
        'Замер звука звонка',
      );
      return { ok: true };
    },
  );

  // ───────────────────────── входящий: принять ─────────────────────────

  app.post<{ Params: { id: string }; Body: { sdp?: string } }>(
    '/calls/:id/accept',
    async (req, reply) => {
      const auth = requireAuth(req);
      if (!auth) return reply.code(401).send(auth401);

      // Звонок Telegram принимает служба сессий: браузеру нечего
      // описывать, он только отдаст и получит звук.
      const tgCall = await ownTgCall(auth, req.params.id);
      if (tgCall) {
        if (tgCall.direction === 'out' || tgCall.state !== 'ringing') {
          return reply.code(409).send({ error: 'call_gone' });
        }
        const taken = await deps.redis.set(waCallLockKey(req.params.id), auth.userId, 'EX', 90, 'NX');
        if (!taken) return reply.code(409).send({ error: 'call_taken' });
        await patchWaCall(redis, req.params.id, { userId: auth.userId, userName: await userName(auth) });
        await tgCmd({ op: 'accept', callId: req.params.id, userId: auth.userId });
        dismiss(tgCall, req.params.id, 'Дзвінок прийнято');
        return { ok: true, provider: 'tg' };
      }

      const sdp = req.body?.sdp;
      if (!looksLikeSdp(sdp)) return reply.code(400).send({ error: 'bad_sdp' });

      const own = await ownCall(auth, req.params.id);
      if (!own) return reply.code(404).send({ error: 'call_not_found' });
      const { state, channel } = own;
      if (state.direction === 'out' || state.state !== 'ringing') {
        return reply.code(409).send({ error: 'call_gone' });
      }

      /* Двое нажали «принять» одновременно. Meta возьмёт первого, а
         второй получил бы от неё невнятный отказ уже после того, как
         его браузер включил микрофон. Замок решает это до запроса:
         второй сразу видит «уже принял такой-то». */
      const lock = await deps.redis.set(waCallLockKey(req.params.id), auth.userId, 'EX', 90, 'NX');
      if (!lock) return reply.code(409).send({ error: 'call_taken' });

      const path = `${channel.phoneNumberId}/calls`;
      try {
        // Сначала pre_accept: на нём Meta поднимает соединение, и
        // первые слова после accept не обрезаются. SDP в обоих
        // запросах должен совпадать — поэтому один и тот же.
        await graphPost(path, { access_token: channel.token }, waCallAnswerBody(req.params.id, 'pre_accept', sdp), graph);
        await graphPost(path, { access_token: channel.token }, waCallAnswerBody(req.params.id, 'accept', sdp), graph);
      } catch (err) {
        await deps.redis.del(waCallLockKey(req.params.id));
        req.log.warn({ callId: req.params.id }, 'Meta не приняла ответ на звонок: ' + metaMessage(err));
        return reply.code(502).send({ error: 'meta_refused', message: metaMessage(err) });
      }

      await patchWaCall(redis, req.params.id, {
        state: 'active',
        userId: auth.userId,
        userName: await userName(auth),
        acceptedAt: String(Date.now()),
      });
      dismiss(state, req.params.id, 'Дзвінок прийнято');
      return { ok: true };
    },
  );

  // ───────────────────────── отклонить и положить трубку ─────────────────────────

  app.post<{ Params: { id: string } }>('/calls/:id/reject', async (req, reply) => {
    const auth = requireAuth(req);
    if (!auth) return reply.code(401).send(auth401);

    const tgCall = await ownTgCall(auth, req.params.id);
    if (tgCall) {
      if (tgCall.state !== 'ringing') return reply.code(409).send({ error: 'call_gone' });
      await patchWaCall(redis, req.params.id, { rejected: '1', userId: auth.userId, userName: await userName(auth) });
      await tgCmd({ op: 'reject', callId: req.params.id });
      dismiss(tgCall, req.params.id, 'Дзвінок відхилено');
      return { ok: true };
    }

    const own = await ownCall(auth, req.params.id);
    if (!own) return reply.code(404).send({ error: 'call_not_found' });
    if (own.state.state !== 'ringing') return reply.code(409).send({ error: 'call_gone' });

    await patchWaCall(redis, req.params.id, { rejected: '1', userId: auth.userId, userName: await userName(auth) });
    try {
      await graphPost(
        `${own.channel.phoneNumberId}/calls`,
        { access_token: own.channel.token },
        waCallActionBody(req.params.id, 'reject'),
        graph,
      );
    } catch (err) {
      // Клиент мог положить трубку секундой раньше — тогда отклонять
      // уже нечего, и это не ошибка оператора.
      req.log.info({ callId: req.params.id }, 'Отклонение звонка не понадобилось: ' + metaMessage(err));
    }
    dismiss(own.state, req.params.id, 'Дзвінок відхилено');
    return { ok: true };
  });

  app.post<{ Params: { id: string } }>('/calls/:id/hangup', async (req, reply) => {
    const auth = requireAuth(req);
    if (!auth) return reply.code(401).send(auth401);

    const tgCall = await ownTgCall(auth, req.params.id);
    if (tgCall) {
      if (tgCall.state !== 'ended') await tgCmd({ op: 'hangup', callId: req.params.id });
      return { ok: true };
    }

    const own = await ownCall(auth, req.params.id);
    if (!own) return reply.code(404).send({ error: 'call_not_found' });
    if (own.state.state === 'ended') return { ok: true };

    try {
      // terminate шлём всегда, даже если браузер уже закрыл соединение:
      // так просит Meta — по нему она считает длительность и деньги.
      await graphPost(
        `${own.channel.phoneNumberId}/calls`,
        { access_token: own.channel.token },
        waCallActionBody(req.params.id, 'terminate'),
        graph,
      );
    } catch (err) {
      req.log.info({ callId: req.params.id }, 'Завершение звонка не понадобилось: ' + metaMessage(err));
    }
    return { ok: true };
  });

  // ───────────────────────── исходящий ─────────────────────────

  app.post<{ Params: { id: string }; Body: { sdp?: string } }>(
    '/conversations/:id/call',
    async (req, reply) => {
      const auth = requireAuth(req);
      if (!auth) return reply.code(401).send(auth401);

      const conv = await waConversation(auth, req.params.id);
      if (!conv) return reply.code(404).send({ error: 'conversation_not_found' });

      if (conv.channel_type === 'telegram_user') {
        // Собеседник, которому пишем первыми, может быть известен только
        // по номеру — тогда у него ещё нет идентификатора Telegram, и
        // позвонить ему нельзя, пока он не ответит в переписке.
        if (!conv.peer || !/^[0-9]+$/.test(conv.peer) || !(await tgOn())) {
          return reply.code(400).send({ error: 'not_callable' });
        }
        const callId = 'tg.out.' + randomUUID();
        const name = await userName(auth);
        await patchWaCall(redis, callId, {
          id: callId, provider: 'tg', tenantId: auth.tenantId, channelId: conv.channel_id,
          conversationId: conv.id, contactId: conv.contact_id, direction: 'out', peer: conv.peer,
          ...(conv.name ? { peerName: conv.name } : {}),
          state: 'dialing', userId: auth.userId, userName: name, startedAt: String(Date.now()),
        }, { tenantId: auth.tenantId });
        await tgCmd({
          op: 'start', callId, channelId: conv.channel_id, peer: conv.peer,
          userId: auth.userId, conversationId: conv.id, ...(conv.name ? { peerName: conv.name } : {}),
        });
        return { id: callId, provider: 'tg' };
      }

      const sdp = req.body?.sdp;
      if (!looksLikeSdp(sdp)) return reply.code(400).send({ error: 'bad_sdp' });

      if (conv.channel_type !== 'whatsapp' || !conv.peer) {
        return reply.code(400).send({ error: 'not_callable' });
      }
      const channel = await waChannel(auth, conv.channel_id);
      if (!channel) return reply.code(400).send({ error: 'not_callable' });

      let callId = '';
      try {
        const res = await graphPost<{ calls?: Array<{ id?: string }> }>(
          `${channel.phoneNumberId}/calls`,
          { access_token: channel.token },
          waCallConnectBody(conv.peer, sdp),
          graph,
        );
        callId = String(res.calls?.[0]?.id ?? '');
      } catch (err) {
        // 138006 — клиент не давал разрешения на звонки. Это не сбой, а
        // состояние, и кабинет предлагает в ответ попросить разрешение.
        if (err instanceof MetaApiError && err.body.code === 138006) {
          return reply.code(409).send({ error: 'no_permission' });
        }
        req.log.warn({ conversationId: conv.id }, 'Meta не начала звонок: ' + metaMessage(err));
        return reply.code(502).send({ error: 'meta_refused', message: metaMessage(err) });
      }
      if (!callId) return reply.code(502).send({ error: 'meta_refused', message: 'no call id' });

      await patchWaCall(redis, callId, {
        id: callId,
        tenantId: auth.tenantId,
        channelId: channel.id,
        conversationId: conv.id,
        contactId: conv.contact_id,
        direction: 'out',
        peer: conv.peer,
        ...(conv.name ? { peerName: conv.name } : {}),
        state: 'dialing',
        userId: auth.userId,
        userName: await userName(auth),
        startedAt: String(Date.now()),
      }, { tenantId: auth.tenantId });

      return { id: callId };
    },
  );

  // ───────────────────────── разрешение на звонки ─────────────────────────

  app.get<{ Params: { id: string } }>('/conversations/:id/call-permission', async (req, reply) => {
    const auth = requireAuth(req);
    if (!auth) return reply.code(401).send(auth401);

    const conv = await waConversation(auth, req.params.id);
    if (!conv) return reply.code(404).send({ error: 'conversation_not_found' });
    // У Telegram согласия заранее не спрашивают: запрещены ли звонки,
    // решают настройки приватности собеседника, и узнаётся это на звонке.
    if (conv.channel_type === 'telegram_user') {
      const can = Boolean(conv.peer) && /^[0-9]+$/.test(conv.peer ?? '') && (await tgOn());
      return { callable: can, provider: 'tg', granted: true, canCall: can, canAsk: false, expiresAt: null };
    }
    if (conv.channel_type !== 'whatsapp' || !conv.peer) return { callable: false };
    const channel = await waChannel(auth, conv.channel_id);
    if (!channel) return { callable: false };

    try {
      const raw = await graphGet(
        `${channel.phoneNumberId}/call_permissions`,
        { access_token: channel.token, user_wa_id: conv.peer },
        graph,
      );
      return { callable: true, ...parseWaCallPermission(raw) };
    } catch (err) {
      // Не узнали — не значит «нельзя». Кнопка звонка остаётся: если
      // разрешения нет, Meta скажет это на самом звонке, и тогда
      // предложим попросить.
      return { callable: true, granted: false, canCall: true, canAsk: true, expiresAt: null, unknown: metaMessage(err) };
    }
  });

  app.post<{ Params: { id: string }; Body: { text?: string } }>(
    '/conversations/:id/call-permission',
    async (req, reply) => {
      const auth = requireAuth(req);
      if (!auth) return reply.code(401).send(auth401);

      const conv = await waConversation(auth, req.params.id);
      if (!conv) return reply.code(404).send({ error: 'conversation_not_found' });
      if (conv.channel_type !== 'whatsapp' || !conv.peer) {
        return reply.code(400).send({ error: 'not_callable' });
      }
      const channel = await waChannel(auth, conv.channel_id);
      if (!channel) return reply.code(400).send({ error: 'not_callable' });

      const text = String(req.body?.text ?? '').trim().slice(0, 300) || PERMISSION_TEXT_DEFAULT;

      let wamid = '';
      try {
        const res = await graphPost<{ messages?: Array<{ id?: string }> }>(
          `${channel.phoneNumberId}/messages`,
          { access_token: channel.token },
          waCallPermissionBody(conv.peer, text),
          graph,
        );
        wamid = String(res.messages?.[0]?.id ?? '');
      } catch (err) {
        req.log.info({ conversationId: conv.id }, 'Просьба о звонке не ушла: ' + metaMessage(err));
        return reply.code(502).send({ error: 'meta_refused', message: metaMessage(err) });
      }

      // Просьба — это сообщение клиенту, и в ленте она должна стоять
      // как сообщение: иначе ответ «клієнт дозволив дзвінки» появится
      // без вопроса, на который он отвечает.
      await withTenant(pool, auth.tenantId, async (db) => {
        await db.query(
          `INSERT INTO messages
             (tenant_id, conversation_id, channel_id, external_id, direction, sender_type,
              sender_user_id, content, status, sent_at)
           VALUES ($1, $2, $3, $4, 'out', 'agent', $5, $6, 'sent', now())
           ON CONFLICT (tenant_id, channel_id, external_id)
             WHERE external_id IS NOT NULL
             DO NOTHING`,
          [
            auth.tenantId, conv.id, conv.channel_id, wamid || null, auth.userId,
            JSON.stringify({ text, callPermissionRequest: true }),
          ],
        );
        await db.query(
          `UPDATE conversations SET last_message_at = now() WHERE id = $1`,
          [conv.id],
        );
      });
      return { ok: true };
    },
  );

  // ───────────────────────── настройка канала ─────────────────────────

  /**
   * Включены ли звонки на номере.
   *
   * Спрашиваем у Meta, а не у себя: звонки могли включить или
   * выключить в WhatsApp Manager, и наша отметка тогда врёт. Свою
   * отметку заодно поправляем — по ней кабинет решает, показывать ли
   * кнопку звонка и опрашивать ли звонки вообще.
   */
  app.get<{ Params: { id: string } }>('/settings/channels/:id/calling', async (req, reply) => {
    const auth = requireAuth(req);
    if (!auth) return reply.code(401).send(auth401);

    const channel = await waChannel(auth, req.params.id);
    if (!channel) return reply.code(404).send({ error: 'channel_not_found' });

    try {
      const raw = await graphGet(`${channel.phoneNumberId}/settings`, { access_token: channel.token }, graph);
      const s = parseWaCallingSettings(raw);
      await remember(auth, channel.id, s.enabled);
      return { ...s, known: true };
    } catch (err) {
      return { enabled: false, restricted: null, known: false, message: metaMessage(err) };
    }
  });

  app.post<{ Params: { id: string }; Body: { enabled?: boolean } }>(
    '/settings/channels/:id/calling',
    async (req, reply) => {
      const auth = requireAuth(req);
      if (!auth) return reply.code(401).send(auth401);

      const allowed = await withTenant(pool, auth.tenantId, async (db) => {
        const { rows } = await db.query(
          `SELECT 1 FROM users WHERE id = $1 AND role IN ('owner','admin')`,
          [auth.userId],
        );
        return rows.length > 0;
      });
      if (!allowed) return reply.code(403).send({ error: 'forbidden' });

      const channel = await waChannel(auth, req.params.id);
      if (!channel) return reply.code(404).send({ error: 'channel_not_found' });

      const enabled = req.body?.enabled === true;
      try {
        await graphPost(
          `${channel.phoneNumberId}/settings`,
          { access_token: channel.token },
          waCallingSettingsBody(enabled),
          graph,
        );
      } catch (err) {
        /* Самая частая причина отказа — суточный лимит номера меньше
           2000 получателей: Meta включает звонки только с него. Своего
           кода у этого отказа в документации нет, поэтому показываем
           её текст как есть, а про лимит кабинет говорит рядом. */
        req.log.info({ channelId: channel.id }, 'Meta не изменила настройку звонков: ' + metaMessage(err));
        return reply.code(502).send({ error: 'meta_refused', message: metaMessage(err) });
      }
      await remember(auth, channel.id, enabled);
      return { enabled };
    },
  );

  // ───────────────────────── звук звонка Telegram ─────────────────────────

  /**
   * Сокет, по которому браузер оператора отдаёт и получает звук.
   *
   * Первым сообщением браузер называет себя и звонок: заголовков у
   * сокета в браузере нет, а класть токен в адрес — значит оставить
   * его в логах. До этого сообщения сокет ничего не передаёт, и на
   * него даётся пять секунд.
   *
   * Слушать звонок может только тот, кто его принял или набрал: звук
   * собеседника — не для всей компании.
   */
  interface AudioSocket { ws: WebSocket; got: number; sent: number; dropped: number }
  const sockets = new Map<string, AudioSocket>();
  let spk: Redis | null = null;
  const listenSpk = (): void => {
    if (spk) return;
    spk = deps.redis.duplicate();
    spk.on('pmessageBuffer', (_pattern: Buffer, channel: Buffer, message: Buffer) => {
      const name = channel.toString();
      const s = sockets.get(name.slice('tgcall:'.length, name.length - ':spk'.length));
      if (!s || s.ws.readyState !== 1) return;
      // Отставший браузер не должен копить звук в памяти сервера:
      // лучше потерять кадр, чем отдать его через две секунды.
      if (s.ws.bufferedAmount >= 128 * 1024) { s.dropped += 1; return; }
      s.sent += 1;
      s.ws.send(message, { binary: true });
    });
    void spk.psubscribe(tgSpkChannel('*')).catch(() => undefined);
  };

  const wss = new WebSocketServer({ noServer: true, maxPayload: 32 * 1024 });
  app.server.on('upgrade', (req, socket, head) => {
    if ((req.url ?? '').split('?')[0] !== '/calls/audio') { socket.destroy(); return; }
    wss.handleUpgrade(req, socket, head, (ws) => {
      let callId = '';
      /* Приветствие проверяется не мгновенно: до Redis и обратно. Всё это
         время браузер уже может слать звук — раньше такой кадр принимался
         за «звук вместо приветствия», и сокет закрывался на первой же
         сотне миллисекунд. На стенде Redis рядом, и гонки не было видно;
         на живом сервере так молчал каждый звонок. Теперь кадры до
         конца проверки просто пропускаются. */
      let checking = false;
      let me: AudioSocket | null = null;
      const hello = setTimeout(() => ws.close(4001, 'hello timeout'), 5000);
      ws.on('message', (data, isBinary) => {
        if (!callId) {
          if (checking) return;
          if (isBinary) { ws.close(4002, 'hello expected'); return; }
          checking = true;
          void (async () => {
            let msg: { token?: string; callId?: string } = {};
            try { msg = JSON.parse(String(data)) as typeof msg; } catch { /* ниже */ }
            const auth = requireAuth({ headers: { authorization: 'Bearer ' + String(msg.token ?? '') } });
            const state = auth ? await ownTgCall(auth, String(msg.callId ?? '')) : null;
            if (!auth || !state || state.userId !== auth.userId || state.state === 'ended') {
              ws.close(4003, 'forbidden');
              return;
            }
            clearTimeout(hello);
            if (ws.readyState !== 1) return;
            const id = String(msg.callId);
            sockets.get(id)?.ws.close(4004, 'replaced');
            me = { ws, got: 0, sent: 0, dropped: 0 };
            sockets.set(id, me);
            callId = id;
            listenSpk();
            // Браузер начинает слать звук только после этого ответа.
            ws.send('{"ok":true}');
          })().catch(() => ws.close(4003, 'forbidden'));
          return;
        }
        if (!isBinary) return;
        const buf = data as Buffer;
        // Ровно кадры, и не больше десяти за раз: всё остальное — не звук.
        if (!buf.length || buf.length % TG_FRAME_BYTES !== 0 || buf.length > TG_FRAME_BYTES * 10) return;
        if (me) me.got += buf.length / TG_FRAME_BYTES;
        void deps.redis.publish(tgMicChannel(callId), buf).catch(() => undefined);
      });
      const bye = (code?: number): void => {
        clearTimeout(hello);
        if (callId && sockets.get(callId) === me) sockets.delete(callId);
        /* Сколько кадров прошло в каждую сторону — единственный способ
           потом понять по логам, был ли в разговоре звук. Кадр — 10 мс. */
        app.log.info(
          { callId: callId || null, code: code ?? null, micFrames: me?.got ?? 0, spkFrames: me?.sent ?? 0, spkDropped: me?.dropped ?? 0 },
          'Сокет звука звонка закрыт',
        );
        me = null;
        callId = '';
      };
      let closed = false;
      ws.on('close', (code) => { if (!closed) { closed = true; bye(code); } });
      ws.on('error', () => { if (!closed) { closed = true; bye(); } });
    });
  });

  /* Остановка сервера (каждая выкладка) не должна ждать, пока оператор
     договорит: открытый сокет держал бы старый процесс до принудительного
     конца. Сокеты рвём сами — кабинет поднимет звук на новом процессе. */
  app.addHook('preClose', async () => {
    for (const client of wss.clients) client.terminate();
    spk?.disconnect();
  });

  async function remember(auth: Auth, channelId: string, enabled: boolean): Promise<void> {
    await withTenant(pool, auth.tenantId, async (db) => {
      await db.query(
        `UPDATE channels SET meta = COALESCE(meta, '{}'::jsonb) || jsonb_build_object('calling', $2::bool)
          WHERE id = $1 AND COALESCE((meta->>'calling')::bool, false) IS DISTINCT FROM $2::bool`,
        [channelId, enabled],
      );
    });
  }
}
