/**
 * Отметка о звонке в ленте — общая для всех, кто умеет звонить.
 *
 * Звонок WhatsApp заканчивается в воркере (о конце сообщает вебхук),
 * звонок Telegram — в службе сессий (она сама держит соединение).
 * Записать в ленту нужно одно и то же: что звонок был, чем кончился,
 * сколько длился. И завести диалог, если его ещё нет: позвонить можно,
 * ни разу не написав.
 */

import type { TenantClient } from './db.js';

/** Клиент базы с выставленным контекстом компании. */
export type CallDb = TenantClient;

export interface CallPeer {
  tenantId: string;
  channelId: string;
  /** Тип канала — он же тип идентичности контакта. */
  channelType: string;
  /** Идентификатор собеседника в канале: номер у WhatsApp, id пользователя у Telegram. */
  peer: string;
  name?: string | undefined;
  phone?: string | undefined;
  /** Что положить в профиль идентичности, если она создаётся (у Telegram — accessHash). */
  profile?: Record<string, unknown> | undefined;
  at: Date;
}

/**
 * Контакт и диалог для звонка.
 *
 * Окно ответа не трогаем: открывает ли звонок окно переписки, зависит
 * от канала, и обещать оператору «можно писать» на догадке нельзя.
 * У нового диалога окно закрыто, у существующего остаётся каким было.
 */
export async function ensureCallConversation(
  db: CallDb,
  p: CallPeer,
): Promise<{ conversationId: string; contactId: string }> {
  const { rows: known } = await db.query<{ contact_id: string }>(
    `SELECT contact_id FROM contact_identities
      WHERE tenant_id = $1 AND channel_type = $2 AND external_id = $3
      LIMIT 1`,
    [p.tenantId, p.channelType, p.peer],
  );
  let contactId = known[0]?.contact_id;

  if (!contactId) {
    const { rows } = await db.query<{ id: string }>(
      `INSERT INTO contacts (tenant_id, display_name, phone_e164)
       VALUES ($1, $2, $3) RETURNING id`,
      [p.tenantId, p.name ?? null, p.phone ?? null],
    );
    const { rows: linked } = await db.query<{ contact_id: string }>(
      `INSERT INTO contact_identities (tenant_id, contact_id, channel_type, external_id, raw_profile)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (tenant_id, channel_type, external_id) DO UPDATE
         SET raw_profile = contact_identities.raw_profile
       RETURNING contact_id`,
      [
        p.tenantId, rows[0]!.id, p.channelType, p.peer,
        JSON.stringify({ ...(p.profile ?? {}), name: p.name, phone: p.phone }),
      ],
    );
    contactId = linked[0]!.contact_id;
  }

  const { rows: conv } = await db.query<{ id: string }>(
    `INSERT INTO conversations
       (tenant_id, channel_id, contact_id, status,
        window_expires_at, window_type, last_message_at, unread_count)
     VALUES ($1, $2, $3, 'open', $4, 'standard', $4, 0)
     ON CONFLICT (tenant_id, channel_id, contact_id) DO UPDATE
       SET last_message_at = GREATEST(conversations.last_message_at, EXCLUDED.last_message_at)
     RETURNING id`,
    [p.tenantId, p.channelId, contactId, p.at],
  );
  return { conversationId: conv[0]!.id, contactId };
}

export interface CallLogEntry {
  conversationId: string;
  /** Идентификатор звонка: по нему повтор той же записи отсеивается. */
  callId: string;
  direction: 'in' | 'out';
  result: 'answered' | 'no_answer' | 'declined';
  seconds: number;
  /** Оператор, который говорил или набирал. */
  userId?: string | null | undefined;
  at: Date;
}

/**
 * Записать звонок в ленту. Возвращает true, если запись появилась
 * сейчас, и false, если она уже была.
 *
 * Пропущенный входящий — это обращение, на которое не ответили: диалог
 * поднимается в списке и получает счётчик, как от сообщения.
 * Состоявшийся разговор счётчик не трогает — его оператор сам и вёл.
 */
export async function writeCallLog(db: CallDb, e: CallLogEntry): Promise<boolean> {
  const { rowCount } = await db.query(
    `INSERT INTO messages
       (tenant_id, conversation_id, channel_id, external_id, direction, sender_type,
        sender_user_id, content, status, kind, sent_at)
     SELECT c.tenant_id, c.id, c.channel_id, $2, $3, $4, $5::uuid,
            jsonb_build_object('result', $6::text, 'seconds', $7::int, 'auto', true),
            'note', 'call', $8
       FROM conversations c
      WHERE c.id = $1
     ON CONFLICT (tenant_id, channel_id, external_id)
       WHERE external_id IS NOT NULL
       DO NOTHING`,
    [
      e.conversationId,
      e.callId,
      e.direction,
      e.direction === 'in' ? 'customer' : 'agent',
      e.userId || null,
      e.result,
      e.seconds > 0 ? Math.min(Math.floor(e.seconds), 4 * 60 * 60) : null,
      e.at,
    ],
  );
  if (!rowCount) return false;

  const missed = e.direction === 'in' && e.result !== 'answered';
  await db.query(
    `UPDATE conversations
        SET last_message_at = GREATEST(last_message_at, $2),
            unread_count = unread_count + $3::int,
            status = CASE WHEN $3::int = 1 AND status = 'resolved' THEN 'open' ELSE status END
      WHERE id = $1`,
    [e.conversationId, e.at, missed ? 1 : 0],
  );
  return true;
}
