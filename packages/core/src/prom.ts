import { createHash } from 'node:crypto';
import { normalizePhone } from './viber.js';
import type { ChannelType, UnifiedMessage } from './types.js';

/**
 * Чат Prom.ua.
 *
 * Токен продавец создаёт в кабинете Prom (Налаштування → Управління
 * API-токенами) и сам решает, к каким разделам он даёт доступ; нам
 * нужен раздел чата. Вебхуков нет: новые сообщения забираются опросом
 * истории чата по времени.
 *
 * Комната чата у Prom одна на пару «покупатель — компания», её имя
 * («{покупатель}_{компания}_buyer») и есть адрес, по которому мы
 * отвечаем. Время во всех ответах — UTC.
 */

export const PROM_CHANNEL: ChannelType = 'prom';

export interface PromCreds {
  token: string;
}

export class PromError extends Error {
  constructor(
    /** bad_token, no_access, network, bad_response, refused. */
    public readonly reason: string,
    message = reason,
  ) {
    super(message);
    this.name = 'PromError';
  }
}

const ROOT = 'https://my.prom.ua/api/v1';

/** Корень API из окружения: подменить можно только на свою машину. */
export function promRoot(env: Record<string, string | undefined>): string {
  const raw = (env['PROM_API_ROOT'] ?? '').trim().replace(/\/+$/, '');
  return /^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(raw) ? raw : ROOT;
}

export interface PromOptions {
  root?: string;
  fetchImpl?: typeof fetch;
}

type Row = Record<string, unknown>;

async function call(o: PromOptions, token: string, method: 'GET' | 'POST', path: string, body?: Row): Promise<Row> {
  const doFetch = o.fetchImpl ?? fetch;
  let res: Response;
  try {
    res = await doFetch(`${o.root ?? ROOT}${path}`, {
      method,
      headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
      ...(body ? { body: JSON.stringify(body) } : {}),
      signal: AbortSignal.timeout(25_000),
    });
  } catch {
    throw new PromError('network', 'Не вдалося звʼязатися з Prom.ua');
  }
  if (res.status === 401) throw new PromError('bad_token', 'Prom.ua не прийняв токен');
  if (res.status === 403) throw new PromError('no_access', 'У токена Prom.ua немає доступу до чату');
  let data: Row;
  try {
    data = (await res.json()) as Row;
  } catch {
    throw new PromError('bad_response', 'Prom.ua відповів незрозуміло');
  }
  if (!res.ok || data?.['status'] === 'error' || data?.['error']) {
    const text = String(data?.['message'] ?? data?.['error'] ?? `HTTP ${res.status}`);
    throw new PromError('refused', text.slice(0, 300));
  }
  return data ?? {};
}

/** Формат времени в запросах Prom: 2023-08-22T12:50:34, UTC. */
export function promDate(at: Date): string {
  return at.toISOString().slice(0, 19);
}

/** Время из ответа Prom — UTC, часто без зоны. */
export function promTime(raw: unknown, fallback: Date = new Date()): Date {
  const s = String(raw ?? '').trim();
  if (!s) return fallback;
  const d = new Date(/[zZ]|[+-]\d\d:?\d\d$/.test(s) ? s : `${s}Z`);
  return Number.isNaN(d.getTime()) ? fallback : d;
}

export interface PromMessage {
  id: string;
  /** Комната: адрес, по которому отвечаем. */
  room: string;
  text: string;
  /** Написал покупатель, а не компания. */
  incoming: boolean;
  at: string;
  userName: string;
  userPhone: string;
  /** К чему относится сообщение: заказ или товар. */
  context: string;
}

function message(m: Row): PromMessage | null {
  const id = m['id'] != null ? String(m['id']) : '';
  const room = String(m['room_ident'] ?? '');
  if (!id || !room) return null;
  const type = String(m['type'] ?? 'message');
  // Служебные сообщения самой площадки — не реплики покупателя.
  if (type === 'notification' || type === 'system') return null;

  const files = (Array.isArray(m['attachments']) ? (m['attachments'] as Row[]) : [])
    .map((a) => String(a?.['attachment_name'] ?? '')).filter(Boolean);
  const kind = String(m['context_item_type'] ?? '');
  const ref = m['context_item_id'] != null ? String(m['context_item_id']) : '';
  const context = kind === 'order' && ref ? `Замовлення № ${ref}` : kind === 'product' && ref ? `Товар № ${ref}` : '';

  const body = typeof m['body'] === 'string' ? m['body'].trim() : '';
  const text = [body, files.length ? `[файл: ${files.join(', ')}]` : ''].filter(Boolean).join('\n')
    // «Контекст» без текста — покупатель открыл чат с карточки заказа или товара.
    || (type === 'context' && context ? `[${context}]` : '');
  if (!text) return null;

  return {
    id: `pr:${id}`, room, text,
    incoming: m['is_sender'] !== true,
    at: String(m['date_sent'] ?? ''),
    userName: String(m['user_name'] ?? '').trim(),
    userPhone: String(m['user_phone'] ?? '').trim(),
    context,
  };
}

export const PROM_PAGE = 100;

/** Сообщения всех комнат, отправленные после указанного времени, от старых к новым. */
export async function promHistory(
  token: string,
  since: Date,
  offset: number,
  o: PromOptions = {},
): Promise<{ messages: PromMessage[]; count: number }> {
  const q = new URLSearchParams({
    date_from: promDate(since), sort: 'asc', limit: String(PROM_PAGE), offset: String(offset), project: 'all',
  });
  const data = await call(o, token, 'GET', `/chat/messages_history?${q.toString()}`);
  const list = ((data['data'] as Row | undefined)?.['messages'] ?? data['messages']) as Row[] | undefined;
  const rows = Array.isArray(list) ? list : [];
  return {
    messages: rows.map(message).filter((m): m is PromMessage => m !== null),
    count: rows.length,
  };
}

/**
 * Проверка токена и то, чем отличить эту компанию от другой.
 *
 * Отдельного «кто я» у API нет. Номер компании стоит в имени любой
 * комнаты чата; если комнат ещё нет, каналу хватит отпечатка токена.
 */
export async function promCheck(token: string, o: PromOptions = {}): Promise<{ company: string }> {
  const data = await call(o, token, 'GET', '/chat/rooms?limit=1&status=active&project=all');
  const rooms = ((data['data'] as Row | undefined)?.['rooms'] ?? data['rooms']) as Row[] | undefined;
  const ident = String((Array.isArray(rooms) ? rooms[0] : undefined)?.['ident'] ?? '');
  const company = /^\d+_(\d+)_buyer$/.exec(ident)?.[1];
  return { company: company ?? `t${createHash('sha256').update(token).digest('hex').slice(0, 16)}` };
}

export const PROM_TEXT_MAX = 2000;

/** Ответить в комнату. Возвращает идентификатор нашего сообщения. */
export async function promSend(token: string, room: string, text: string, o: PromOptions = {}): Promise<string> {
  const data = await call(o, token, 'POST', '/chat/send_message', { room_ident: room, body: text.slice(0, PROM_TEXT_MAX) });
  const id = (data['data'] as Row | undefined)?.['message_id'] ?? data['message_id'];
  if (id == null || id === '') throw new PromError('bad_response', 'Prom.ua не повернув номер повідомлення');
  return `pr:${String(id)}`;
}

/** Привести сообщение покупателя к общему виду. */
export function normalizeProm(
  msg: PromMessage,
  ctx: { tenantId: string; channelId: string },
): UnifiedMessage | null {
  if (!msg.incoming) return null;
  const phone = normalizePhone(msg.userPhone);
  return {
    tenantId: ctx.tenantId,
    channelId: ctx.channelId,
    channelType: PROM_CHANNEL,
    externalId: msg.id,
    peerId: msg.room,
    peerProfile: {
      ...(msg.userName ? { name: msg.userName } : {}),
      ...(phone ? { phone } : {}),
    },
    direction: 'in',
    senderType: 'customer',
    content: {
      text: msg.text,
      // Тот же ключ, что у Rozetka: кабинет показывает тему над сообщением одинаково.
      ...(msg.context ? { rozetka: { subject: msg.context } } : {}),
    } as UnifiedMessage['content'],
    status: 'delivered',
    sentAt: promTime(msg.at),
    raw: msg,
  };
}
