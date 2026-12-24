import { createHash } from 'node:crypto';
import type { ChannelType, UnifiedMessage } from './types.js';

/**
 * Чаты Rozetka Маркетплейс.
 *
 * Отдельного ключа API у Rozetka нет: продавец входит логином и
 * паролем менеджера и получает токен. Токен живёт сутки без запросов и
 * продлевается, пока им пользуются, — поэтому мы держим его в памяти
 * и входим заново, когда Rozetka говорит, что он устарел.
 *
 * Вебхуков нет: новые сообщения забираются опросом списка чатов.
 *
 * Особенности API:
 * — HTTP-ответ почти всегда 200; успех — в поле success, причина
 *   отказа — в errors.code и errors.message.
 * — Чаты бывают двух видов и приходят разными запросами: по заказам
 *   (msgType=orders) и вопросы о товарах (msgType=items).
 * — У покупателя может быть несколько чатов — по одному на заказ.
 *   Разговор у нас один на покупателя, а ответ уходит в тот чат, из
 *   которого пришло его последнее сообщение.
 */

export const ROZETKA_CHANNEL: ChannelType = 'rozetka';

export interface RozetkaCreds {
  username: string;
  /** Пароль менеджера. Лежит только внутри зашифрованных учётных данных канала. */
  password: string;
}

export class RozetkaError extends Error {
  constructor(
    /** bad_login, token, network, bad_response, refused. */
    public readonly reason: string,
    message = reason,
    public readonly code = 0,
  ) {
    super(message);
    this.name = 'RozetkaError';
  }
}

const ROOT = 'https://api-seller.rozetka.com.ua';

/** Корень API из окружения: подменить можно только на свою машину. */
export function rozetkaRoot(env: Record<string, string | undefined>): string {
  const raw = (env['ROZETKA_API_ROOT'] ?? '').trim().replace(/\/+$/, '');
  return /^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(raw) ? raw : ROOT;
}

export interface RozetkaOptions {
  root?: string;
  fetchImpl?: typeof fetch;
}

type Row = Record<string, unknown>;

/* Коды, которыми Rozetka говорит «токен не годится»: чужой, истёкший,
   сессия закрыта. На любой из них — войти заново и повторить. */
const TOKEN_CODES = new Set([1018, 1020, 5401, 6001]);
/* Неверные логин или пароль: повтор не поможет. */
const LOGIN_CODES = new Set([1004, 1021]);

async function call(
  o: RozetkaOptions,
  method: 'GET' | 'POST',
  path: string,
  token: string | null,
  body?: Row,
): Promise<Row> {
  const doFetch = o.fetchImpl ?? fetch;
  let res: Response;
  try {
    res = await doFetch(`${o.root ?? ROOT}${path}`, {
      method,
      headers: {
        'content-type': 'application/json',
        'content-language': 'uk',
        ...(token ? { authorization: `Bearer ${token}` } : {}),
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
      signal: AbortSignal.timeout(25_000),
    });
  } catch {
    throw new RozetkaError('network', 'Не вдалося звʼязатися з Rozetka');
  }
  let data: { success?: unknown; content?: unknown; errors?: { code?: unknown; message?: unknown; description?: unknown } };
  try {
    data = (await res.json()) as typeof data;
  } catch {
    throw new RozetkaError('bad_response', 'Rozetka відповіла незрозуміло');
  }
  if (data?.success === true) return (data.content ?? {}) as Row;

  const code = Number(data?.errors?.code) || 0;
  const text = String(data?.errors?.description || data?.errors?.message || 'Rozetka відмовила');
  if (LOGIN_CODES.has(code) || (!token && code === 1020)) {
    throw new RozetkaError('bad_login', 'Rozetka не прийняла логін або пароль', code);
  }
  if (TOKEN_CODES.has(code)) throw new RozetkaError('token', text, code);
  throw new RozetkaError('refused', text, code);
}

export interface RozetkaSession {
  token: string;
  /** Имя магазина — для названия канала. */
  market: string;
  marketId: string;
}

/** Вход. Пароль Rozetka принимает в base64 — так требует её API. */
export async function rozetkaLogin(creds: RozetkaCreds, o: RozetkaOptions = {}): Promise<RozetkaSession> {
  const content = await call(o, 'POST', '/sites', null, {
    username: creds.username,
    password: Buffer.from(creds.password, 'utf8').toString('base64'),
  });
  const token = typeof content['access_token'] === 'string' ? content['access_token'] : '';
  if (!token) throw new RozetkaError('bad_response', 'Rozetka не видала токен');
  const market = (content['market'] ?? {}) as Row;
  return { token, market: String(market['title'] ?? ''), marketId: String(market['id'] ?? '') };
}

export interface RozetkaMessage {
  /** Устойчивый идентификатор: номер сообщения или отпечаток, если номера нет. */
  id: string;
  chatId: string;
  /** Покупатель этого чата. */
  userId: string;
  userName: string;
  /** Тема чата: «Замовлення № …» или вопрос о товаре. */
  subject: string;
  orderId: string;
  /** 0 — заказ, 1 — вопрос о товаре, 2 — вопрос продавцу. */
  chatType: number;
  text: string;
  /** Написал покупатель, а не мы и не сама Rozetka от нашего имени. */
  incoming: boolean;
  at: string;
  /** Вложения есть, но скачать их можно только с токеном — у нас остаются именами. */
  files: string[];
}

/** Время Rozetka — киевское, без зоны: «2017-08-14 22:15:25». */
export function rozetkaTime(raw: unknown, fallback: Date = new Date()): Date {
  const m = /^(\d{4})-(\d\d)-(\d\d)[ T](\d\d):(\d\d):(\d\d)/.exec(String(raw ?? ''));
  if (!m) return fallback;
  const asUtc = Date.UTC(+m[1]!, +m[2]! - 1, +m[3]!, +m[4]!, +m[5]!, +m[6]!);
  // Смещение Киева на этот момент: летом +3, зимой +2.
  const kyiv = new Date(new Date(asUtc).toLocaleString('en-US', { timeZone: 'Europe/Kyiv' })).getTime();
  const utc = new Date(new Date(asUtc).toLocaleString('en-US', { timeZone: 'UTC' })).getTime();
  return new Date(asUtc - (kyiv - utc));
}

function messagesOf(chat: Row): RozetkaMessage[] {
  const chatId = String(chat['id'] ?? '');
  const user = (chat['user'] ?? {}) as Row;
  const userId = String(chat['user_id'] ?? user['id'] ?? '');
  if (!chatId || !userId) return [];
  const list = Array.isArray(chat['messages']) ? (chat['messages'] as Row[]) : [];
  const out: RozetkaMessage[] = [];
  for (const m of list) {
    if (!m || typeof m !== 'object') continue;
    const text = typeof m['body'] === 'string' ? m['body'].trim() : '';
    const files = (Array.isArray(m['files']) ? (m['files'] as Row[]) : [])
      .map((f) => String(f?.['name'] ?? '')).filter(Boolean);
    if (!text && !files.length) continue;
    // Заблокированное модерацией покупатель «не писал»: показывать его незачем.
    const status = Number(m['status']);
    if (status === 2 || status === 4) continue;
    const at = String(m['created'] ?? '');
    const id = m['id'] != null && m['id'] !== ''
      ? `rz:${String(m['id'])}`
      // В списке чатов сообщения приходят без номера. Отпечаток из
      // чата, времени и текста тот же при каждом опросе — дубль не
      // создаётся.
      : `rz:h${createHash('sha1').update(`${chatId}|${at}|${text}`).digest('hex').slice(0, 20)}`;
    // 2 — менеджер магазина. Всё остальное — покупатель или Rozetka.
    const ours = Number(m['sender']) === 2 || (m['seller_id'] != null && m['seller_id'] !== '');
    out.push({
      id, chatId, userId,
      userName: String(chat['user_fio'] ?? user['contact_fio'] ?? '').trim(),
      subject: String(chat['subject'] ?? '').trim(),
      orderId: chat['order_id'] != null ? String(chat['order_id']) : '',
      chatType: Number(chat['type']) || 0,
      text, incoming: !ours, at, files,
    });
  }
  return out;
}

export type RozetkaChatKind = 'orders' | 'items';

/**
 * Свежие чаты одного вида со всеми сообщениями, от недавно
 * изменённых. Двадцать на страницу — столько отдаёт Rozetka.
 */
export async function rozetkaChats(
  token: string,
  kind: RozetkaChatKind,
  page: number,
  o: RozetkaOptions = {},
): Promise<{ messages: RozetkaMessage[]; chats: Array<{ id: string; updated: string }>; pages: number }> {
  const q = new URLSearchParams({
    msgType: kind, expand: 'messages,user_fio', sort: '-updated', page: String(page),
  });
  const content = await call(o, 'GET', `/messages/search?${q.toString()}`, token);
  const chats = Array.isArray(content['chats']) ? (content['chats'] as Row[]) : [];
  const meta = (content['_meta'] ?? {}) as Row;
  return {
    messages: chats.flatMap(messagesOf),
    chats: chats.map((c) => ({ id: String(c['id'] ?? ''), updated: String(c['updated'] ?? '') })),
    pages: Number(meta['pageCount']) || 1,
  };
}

/** Ответить в чат. Возвращает идентификатор нашего сообщения. */
export async function rozetkaSend(
  token: string,
  m: { chatId: string; receiverId: string; text: string },
  o: RozetkaOptions = {},
): Promise<string> {
  const content = await call(o, 'POST', '/messages/create', token, {
    chat_id: Number(m.chatId), receiver_id: Number(m.receiverId), body: m.text, sendEmailUser: 1,
  });
  const status = Number(content['status']);
  if (status === 2 || status === 4) {
    throw new RozetkaError('refused', 'Rozetka заблокувала повідомлення модерацією');
  }
  if (content['id'] != null && content['id'] !== '') return `rz:${String(content['id'])}`;
  const at = String(content['created'] ?? '');
  return `rz:h${createHash('sha1').update(`${m.chatId}|${at}|${m.text}`).digest('hex').slice(0, 20)}`;
}

/** Привести сообщение покупателя к общему виду. */
export function normalizeRozetka(
  msg: RozetkaMessage,
  ctx: { tenantId: string; channelId: string },
): UnifiedMessage | null {
  if (!msg.incoming) return null;
  const text = [msg.text, msg.files.length ? `[файл: ${msg.files.join(', ')}]` : ''].filter(Boolean).join('\n');
  if (!text) return null;
  return {
    tenantId: ctx.tenantId,
    channelId: ctx.channelId,
    channelType: ROZETKA_CHANNEL,
    externalId: msg.id,
    // Разговор — с покупателем, а не с его отдельным заказом.
    peerId: msg.userId,
    peerProfile: { ...(msg.userName ? { name: msg.userName } : {}) },
    direction: 'in',
    senderType: 'customer',
    content: {
      text,
      // В какой чат Rozetka отвечать и о чём он — нужно и оператору, и отправке.
      rozetka: { chatId: msg.chatId, subject: msg.subject, orderId: msg.orderId, chatType: msg.chatType },
    } as UnifiedMessage['content'],
    status: 'delivered',
    sentAt: rozetkaTime(msg.at),
    raw: msg,
  };
}
