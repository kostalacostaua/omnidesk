import type { FastifyInstance } from 'fastify';
import {
  TurboSmsError,
  decryptJson,
  encryptJson,
  smsFailureText,
  smsParts,
  smsPhone,
  smsState,
  turboSmsBalance,
  turboSmsRoot,
  turboSmsSend,
  turboSmsSenders,
  turboSmsStatus,
  withTenant,
  type Pool,
  type TurboSmsOptions,
} from '@omnidesk/core';
import { channelScope } from './scope.js';

/**
 * SMS клиенту через TurboSMS.
 *
 * Не канал, а действие в диалоге. Ответить на SMS клиент сюда не может:
 * API TurboSMS входящих не отдаёт. Завести под это отдельный «канал»
 * значило бы показать в списке диалог, в котором всегда говорит одна
 * сторона. Поэтому SMS уходит из того разговора, где оператор сейчас,
 * на телефон из карточки клиента, и остаётся в ленте отметкой со
 * своим статусом доставки.
 *
 * Запись создаётся до обращения к TurboSMS и в очередь отправки канала
 * не попадает: у неё свой kind, и уйти в WhatsApp вместо SMS ей нечем.
 *
 * Доставку узнаём, когда на ленту смотрят: SMS с неизвестной судьбой
 * в открытом диалоге — повод спросить TurboSMS. Отдельного обхода по
 * всем компаниям нет: статус нужен тому, кто читает ленту, а не базе.
 */

interface SmsDeps {
  pool: Pool;
  masterKey: Buffer;
  requireAuth: (req: unknown) => { tenantId: string; userId: string } | null;
  /** Подмена для тестов; в работе — настоящий fetch. */
  fetchImpl?: typeof fetch;
}

interface SettingsRow {
  token_enc: Buffer;
  token_hint: string;
  sender: string;
  last_error: string | null;
}

const auth401 = { error: 'unauthorized' };

/** Имя отправителя: буквы, цифры и то, что операторы разрешают в альфа-имени. */
const SENDER = /^[A-Za-z0-9 ._&-]{2,25}$/;

/**
 * Потолок отправки на компанию в минуту.
 *
 * SMS стоит денег клиента, и зажатая клавиша или зациклившийся скрипт
 * с токеном оператора не должны успеть опустошить счёт. Тридцать в
 * минуту руками не набрать; рассылки — не то, для чего эта кнопка.
 */
const SEND_PER_MINUTE = 30;

/** Не чаще раза в столько спрашиваем TurboSMS про один диалог. */
const REFRESH_EVERY_MS = 10_000;
/** Дольше этого оператор связи SMS не хранит: дальше статус уже не изменится. */
const REFRESH_WINDOW = '3 days';

function hint(token: string): string {
  const tail = token.trim().slice(-4);
  return tail ? `…${tail}` : '';
}

function publicView(row: SettingsRow | null) {
  return {
    connected: Boolean(row),
    provider: 'turbosms',
    sender: row?.sender ?? '',
    keyHint: row?.token_hint ?? '',
    lastError: row?.last_error ?? null,
  };
}

export interface SmsApi {
  /**
   * Освежить доставку SMS в диалоге. Вызывается при чтении ленты и не
   * ждёт ответа TurboSMS: лента отдаётся сразу, новый статус придёт со
   * следующим опросом.
   */
  refresh(tenantId: string, conversationId: string): void;
}

export function registerSms(app: FastifyInstance, deps: SmsDeps): SmsApi {
  const { pool, masterKey, requireAuth } = deps;
  const root = turboSmsRoot(process.env);

  async function load(tenantId: string): Promise<SettingsRow | null> {
    return withTenant(pool, tenantId, async (db) => {
      const { rows } = await db.query<SettingsRow>(
        `SELECT token_enc, token_hint, sender, last_error FROM sms_settings WHERE tenant_id = $1`,
        [tenantId],
      );
      return rows[0] ?? null;
    });
  }

  function client(tenantId: string, row: SettingsRow): TurboSmsOptions | null {
    try {
      const { token } = decryptJson<{ token: string }>(masterKey, tenantId, row.token_enc);
      return token ? { token, root, ...(deps.fetchImpl ? { fetchImpl: deps.fetchImpl } : {}) } : null;
    } catch {
      return null;
    }
  }

  async function remember(tenantId: string, error: string | null): Promise<void> {
    await withTenant(pool, tenantId, async (db) => {
      await db.query(`UPDATE sms_settings SET last_error = $2 WHERE tenant_id = $1`, [tenantId, error]);
    });
  }

  // ── Подключение ────────────────────────────────────────────────

  app.get('/settings/sms', async (req, reply) => {
    const a = requireAuth(req);
    if (!a) return reply.code(401).send(auth401);
    return publicView(await load(a.tenantId));
  });

  app.put<{ Body: { token?: string; sender?: string } }>('/settings/sms', async (req, reply) => {
    const a = requireAuth(req);
    if (!a) return reply.code(401).send(auth401);

    const token = String(req.body?.token ?? '').trim();
    const sender = String(req.body?.sender ?? '').trim();
    if (!SENDER.test(sender)) return reply.code(400).send({ error: 'bad_sender' });
    if (token.length > 200) return reply.code(400).send({ error: 'bad_token' });

    const existing = await load(a.tenantId);
    // Пустое поле токена — «оставить прежний», а не «стереть»: иначе
    // смена имени отправителя требовала бы вводить токен заново.
    if (!token && !existing) return reply.code(400).send({ error: 'token_required' });

    /* Новый токен проверяем сразу, на самом дешёвом запросе. Об
       опечатке человек должен узнать сейчас, а не из первого SMS,
       которое не ушло клиенту. */
    if (token) {
      try {
        await turboSmsBalance({ token, root, ...(deps.fetchImpl ? { fetchImpl: deps.fetchImpl } : {}) });
      } catch (err) {
        const status = err instanceof TurboSmsError ? err.status : 'network';
        return reply.code(400).send({ error: 'check_failed', detail: smsFailureText(status) });
      }
    }

    const enc = token ? encryptJson(masterKey, a.tenantId, { token }) : existing!.token_enc;
    const tokenHint = token ? hint(token) : existing!.token_hint;

    await withTenant(pool, a.tenantId, async (db) => {
      await db.query(
        `INSERT INTO sms_settings (tenant_id, token_enc, token_hint, sender, last_error, updated_at)
         VALUES ($1, $2, $3, $4, NULL, now())
         ON CONFLICT (tenant_id) DO UPDATE SET
           token_enc = EXCLUDED.token_enc, token_hint = EXCLUDED.token_hint,
           sender = EXCLUDED.sender, last_error = NULL, updated_at = now()`,
        [a.tenantId, enc, tokenHint, sender],
      );
    });

    app.log.info({ tenantId: a.tenantId, sender }, 'TurboSMS подключён');
    return publicView(await load(a.tenantId));
  });

  app.delete('/settings/sms', async (req, reply) => {
    const a = requireAuth(req);
    if (!a) return reply.code(401).send(auth401);
    await withTenant(pool, a.tenantId, async (db) => {
      await db.query(`DELETE FROM sms_settings WHERE tenant_id = $1`, [a.tenantId]);
    });
    return { ok: true };
  });

  /**
   * Проверка связи: остаток и имена отправителей из кабинета TurboSMS.
   * По списку имён видно, одобрено ли то, что вписано у нас.
   */
  app.post('/settings/sms/check', async (req, reply) => {
    const a = requireAuth(req);
    if (!a) return reply.code(401).send(auth401);
    const row = await load(a.tenantId);
    const ts = row && client(a.tenantId, row);
    if (!row || !ts) return reply.code(400).send({ error: 'not_connected' });

    try {
      const balance = await turboSmsBalance(ts);
      // Список имён — подсказка. Не отдали — остаток всё равно покажем.
      const senders = await turboSmsSenders(ts).catch(() => []);
      await remember(a.tenantId, null);
      return { ok: true, balance, senders, sender: row.sender };
    } catch (err) {
      const status = err instanceof TurboSmsError ? err.status : 'network';
      const detail = smsFailureText(status);
      await remember(a.tenantId, detail);
      return reply.code(400).send({ error: 'check_failed', detail });
    }
  });

  // ── Отправка ───────────────────────────────────────────────────

  const sentAt = new Map<string, number[]>();

  /** Занять место в минутном окне компании. Нет места — отказ. */
  function takeSlot(tenantId: string): boolean {
    const now = Date.now();
    const recent = (sentAt.get(tenantId) ?? []).filter((at) => now - at < 60_000);
    if (recent.length >= SEND_PER_MINUTE) {
      sentAt.set(tenantId, recent);
      return false;
    }
    recent.push(now);
    sentAt.set(tenantId, recent);
    return true;
  }

  app.post<{ Params: { id: string }; Body: { text?: string } }>(
    '/conversations/:id/sms',
    async (req, reply) => {
      const a = requireAuth(req);
      if (!a) return reply.code(401).send(auth401);

      const text = String(req.body?.text ?? '').trim();
      if (!text) return reply.code(400).send({ error: 'empty_text' });
      const parts = smsParts(text);
      if (parts.tooLong) return reply.code(400).send({ error: 'text_too_long', limit: parts.limit });

      const settings = await load(a.tenantId);
      const ts = settings && client(a.tenantId, settings);
      if (!settings || !ts) return reply.code(400).send({ error: 'not_connected' });
      if (!takeSlot(a.tenantId)) return reply.code(429).send({ error: 'too_many' });

      /* Запись ложится в ленту до отправки. Иначе SMS, ушедшее за
         секунду до падения процесса, не оставило бы следа: клиент его
         получил, а в диалоге пусто, и следующий оператор шлёт второе. */
      const row = await withTenant(pool, a.tenantId, async (db) => {
        const { rows: found } = await db.query<{ phone: string | null }>(
          `SELECT ct.phone_e164 AS phone
             FROM conversations c
             JOIN contacts ct ON ct.id = c.contact_id
            WHERE c.id = $1 AND ${channelScope('c.channel_id', '$2')}`,
          [req.params.id, a.userId],
        );
        if (!found[0]) return { error: 'conversation_not_found' as const };
        const to = smsPhone(found[0].phone);
        if (!to) return { error: 'no_phone' as const };

        const { rows } = await db.query<{ id: string }>(
          `INSERT INTO messages
             (tenant_id, conversation_id, channel_id, direction, sender_type,
              sender_user_id, content, status, kind)
           SELECT c.tenant_id, c.id, c.channel_id, 'out', 'agent', $2,
                  jsonb_build_object('text', $3::text,
                    'sms', jsonb_build_object('to', $4::text, 'sender', $5::text, 'parts', $6::int)),
                  'pending', 'sms'
             FROM conversations c
            WHERE c.id = $1
           RETURNING id`,
          [req.params.id, a.userId, text, to, settings.sender, parts.parts],
        );
        return { id: rows[0]!.id, to };
      });

      if ('error' in row) {
        return reply.code(row.error === 'no_phone' ? 400 : 404).send({ error: row.error });
      }

      try {
        const messageId = await turboSmsSend(ts, {
          to: row.to, sender: settings.sender, text, sequenceId: row.id,
        });
        await withTenant(pool, a.tenantId, async (db) => {
          await db.query(
            `UPDATE messages SET status = 'sent', external_id = $2 WHERE id = $1 AND kind = 'sms'`,
            [row.id, `tsms:${messageId}`],
          );
        });
        app.log.info({ tenantId: a.tenantId, messageId: row.id, parts: parts.parts }, 'SMS отправлено');
        return { id: row.id, status: 'sent', parts: parts.parts };
      } catch (err) {
        const status = err instanceof TurboSmsError ? err.status : 'network';
        const detail = smsFailureText(status);
        await withTenant(pool, a.tenantId, async (db) => {
          await db.query(
            `UPDATE messages SET status = 'failed', failure = $2::jsonb WHERE id = $1 AND kind = 'sms'`,
            [row.id, JSON.stringify({ error: status, message: detail })],
          );
        });
        /* Отказы, которые чинятся в настройках, показываем и там: тот,
           кто отправлял, не всегда тот, кто может пополнить счёт. */
        if (['REQUIRED_BALANCE', 'INVALID_TOKEN', 'REQUIRED_AUTH', 'REQUIRED_ACTIVE_USER',
          'NOT_ALLOWED_MESSAGE_SENDER', 'NOT_ALLOWED_MESSAGE_SENDER_NOT_ACTIVE',
          'INVALID_MESSAGE_SENDER'].includes(status)) {
          await remember(a.tenantId, detail);
        }
        app.log.warn({ tenantId: a.tenantId, messageId: row.id, status }, 'SMS не отправлено');
        /* 502 — только когда до TurboSMS не достучались. Его отказ по
           балансу, имени или номеру — не сбой сервера, а ответ по
           существу: 5xx на каждый пустой счёт клиента превращал бы
           журнал ошибок в шум. */
        const ours = status === 'network' || status === 'bad_response';
        return reply.code(ours ? 502 : 422).send({ error: 'sms_failed', id: row.id, detail });
      }
    },
  );

  // ── Доставка ───────────────────────────────────────────────────

  const lastAsked = new Map<string, number>();

  async function refreshNow(tenantId: string, conversationId: string): Promise<void> {
    const pending = await withTenant(pool, tenantId, async (db) => {
      /* Запись без идентификатора TurboSMS старше двух минут — это
         отправка, оборванная на полпути (процесс перезапустили). Что с
         ней стало, мы не узнаем; оставлять её «надсилається» навсегда
         хуже, чем сказать прямо. */
      await db.query(
        `UPDATE messages
            SET status = 'failed', failure = $2::jsonb
          WHERE conversation_id = $1 AND kind = 'sms' AND status = 'pending'
            AND external_id IS NULL AND sent_at < now() - interval '2 minutes'`,
        [conversationId, JSON.stringify({ error: 'lost', message: smsFailureText('lost') })],
      );
      const { rows } = await db.query<{ id: string; external_id: string }>(
        `SELECT id, external_id FROM messages
          WHERE conversation_id = $1 AND kind = 'sms' AND status = 'sent'
            AND external_id LIKE 'tsms:%'
            AND sent_at > now() - interval '${REFRESH_WINDOW}'
          ORDER BY sent_at DESC LIMIT 50`,
        [conversationId],
      );
      return rows;
    });
    if (!pending.length) return;

    const settings = await load(tenantId);
    const ts = settings && client(tenantId, settings);
    if (!ts) return;

    const states = await turboSmsStatus(ts, pending.map((p) => p.external_id.slice(5)));
    const byId = new Map(states.map((s) => [s.messageId, s.status]));

    await withTenant(pool, tenantId, async (db) => {
      for (const p of pending) {
        const raw = byId.get(p.external_id.slice(5));
        if (!raw) continue;
        const next = smsState(raw);
        if (next === 'sent') continue;
        await db.query(
          `UPDATE messages SET status = $2, failure = $3::jsonb
            WHERE id = $1 AND kind = 'sms' AND status = 'sent'`,
          [
            p.id,
            next,
            next === 'failed' ? JSON.stringify({ error: raw, message: smsFailureText(raw) }) : null,
          ],
        );
      }
    });
  }

  return {
    refresh(tenantId, conversationId) {
      const now = Date.now();
      if (now - (lastAsked.get(conversationId) ?? 0) < REFRESH_EVERY_MS) return;
      lastAsked.set(conversationId, now);
      // Карта не должна расти вечно: старые отметки ничего не защищают.
      if (lastAsked.size > 5000) {
        for (const [k, at] of lastAsked) if (now - at > 60_000) lastAsked.delete(k);
      }
      void refreshNow(tenantId, conversationId).catch((err: unknown) => {
        app.log.warn(
          { tenantId, conversationId, error: err instanceof Error ? err.message : String(err) },
          'Статус SMS не обновился',
        );
      });
    },
  };
}
