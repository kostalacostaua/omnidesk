import type { FastifyInstance } from 'fastify';
import type { Redis } from 'ioredis';
import {
  MetaApiError,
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
                  WHERE ci.contact_id = c.contact_id AND ci.channel_type = 'whatsapp'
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

  // ───────────────────────── входящий: принять ─────────────────────────

  app.post<{ Params: { id: string }; Body: { sdp?: string } }>(
    '/calls/:id/accept',
    async (req, reply) => {
      const auth = requireAuth(req);
      if (!auth) return reply.code(401).send(auth401);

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
      return { ok: true };
    },
  );

  // ───────────────────────── отклонить и положить трубку ─────────────────────────

  app.post<{ Params: { id: string } }>('/calls/:id/reject', async (req, reply) => {
    const auth = requireAuth(req);
    if (!auth) return reply.code(401).send(auth401);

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
    return { ok: true };
  });

  app.post<{ Params: { id: string } }>('/calls/:id/hangup', async (req, reply) => {
    const auth = requireAuth(req);
    if (!auth) return reply.code(401).send(auth401);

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

      const sdp = req.body?.sdp;
      if (!looksLikeSdp(sdp)) return reply.code(400).send({ error: 'bad_sdp' });

      const conv = await waConversation(auth, req.params.id);
      if (!conv) return reply.code(404).send({ error: 'conversation_not_found' });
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
