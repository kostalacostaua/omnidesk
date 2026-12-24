import { createHash, timingSafeEqual } from 'node:crypto';
import type { BitrixCall } from './crm-simple.js';

/**
 * Открытые линии Битрикс24.
 *
 * Rozmovio становится «коннектором» открытой линии: сообщение клиента
 * из любого нашего канала появляется чатом в мессенджере Битрикса, а
 * ответ оператора оттуда уходит клиенту через тот же канал. Так
 * работают в Битриксе все внешние мессенджеры, и менеджеру не нужно
 * открывать второй кабинет.
 *
 * Один наш диалог — один чат линии: и «пользователь», и «чат» у
 * Битрикса получают номер диалога. По нему же ответ оператора находит
 * дорогу обратно.
 *
 * Методы коннектора работают только у приложения с правом imopenlines;
 * вебхуку Битрикс на них отвечает отказом.
 */

export const BITRIX_CONNECTOR = 'rozmovio';
export const BITRIX_OL_SCOPE = 'imopenlines';
export const BITRIX_OL_EVENT = 'OnImConnectorMessageAdd';

/** Знак коннектора в списке каналов линии: белый пузырь на тёмном круге. */
const ICON =
  'data:image/svg+xml;charset=US-ASCII,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 70 71">' +
      '<rect x="15" y="17" width="40" height="28" rx="10" fill="#fff"/>' +
      '<path d="M24 43v12l12-12z" fill="#fff"/></svg>',
  );

export function olRegisterParams(settingsUrl: string): Record<string, unknown> {
  return {
    ID: BITRIX_CONNECTOR,
    NAME: 'Rozmovio',
    ICON: { DATA_IMAGE: ICON, COLOR: '#0E0E0E', SIZE: '100%', POSITION: 'center' },
    ICON_DISABLED: { DATA_IMAGE: ICON, COLOR: '#B5B8BD', SIZE: '100%', POSITION: 'center' },
    PLACEMENT_HANDLER: settingsUrl,
    // Подпись «Имя оператора:» перед текстом клиенту не нужна.
    NEED_SIGNATURE: false,
    NEED_SYSTEM_MESSAGES: false,
    NEWSLETTER: false,
    // Правку и удаление уже отправленного наши каналы не повторят.
    DEL_EXTERNAL_MESSAGES: false,
    EDIT_INTERNAL_MESSAGES: false,
    DEL_INTERNAL_MESSAGES: false,
    CHAT_GROUP: false,
  };
}

function refused(result: unknown): string {
  const r = result as { result?: unknown; error?: unknown; error_description?: unknown } | null;
  if (r && typeof r === 'object' && r.result === false) {
    return String(r.error_description ?? r.error ?? 'Бітрікс відмовив');
  }
  return '';
}

/**
 * Зарегистрировать коннектор и подписаться на ответы операторов.
 * Повторный вызов безвреден: регистрация с тем же кодом обновляет
 * запись, а подписка ставится, только если такой ещё нет.
 */
export async function olSetup(call: BitrixCall, settingsUrl: string, eventsUrl: string): Promise<void> {
  const why = refused(await call('imconnector.register', olRegisterParams(settingsUrl)));
  if (why) throw new Error(why);

  let bound = false;
  try {
    const list = (await call('event.get', {})) as Array<{ event?: string; handler?: string }> | null;
    bound = (Array.isArray(list) ? list : []).some(
      (e) => String(e?.event ?? '').toUpperCase() === BITRIX_OL_EVENT.toUpperCase() && e?.handler === eventsUrl,
    );
  } catch {
    bound = false;
  }
  if (!bound) await call('event.bind', { event: BITRIX_OL_EVENT, handler: eventsUrl });
}

export interface OlLine {
  id: number;
  name: string;
  active: boolean;
}

export async function olLines(call: BitrixCall): Promise<OlLine[]> {
  const list = (await call('imopenlines.config.list.get', {
    PARAMS: { select: ['ID', 'LINE_NAME', 'ACTIVE'], order: { ID: 'ASC' } },
  })) as Array<Record<string, unknown>> | null;
  return (Array.isArray(list) ? list : [])
    .map((l) => ({
      id: Number(l['ID']),
      name: String(l['LINE_NAME'] ?? '').trim(),
      active: String(l['ACTIVE'] ?? 'Y') !== 'N',
    }))
    .filter((l) => Number.isInteger(l.id) && l.id > 0);
}

export async function olConnect(call: BitrixCall, line: number): Promise<void> {
  // «1» строкой: пустое значение и «0» Битрикс читает как «выключить».
  await call('imconnector.activate', { CONNECTOR: BITRIX_CONNECTOR, LINE: line, ACTIVE: '1' });
  await call('imconnector.connector.data.set', {
    CONNECTOR: BITRIX_CONNECTOR,
    LINE: line,
    DATA: { ID: `${BITRIX_CONNECTOR}_${line}`, NAME: 'Rozmovio' },
  });
}

export async function olDisconnect(call: BitrixCall, line: number): Promise<void> {
  await call('imconnector.activate', { CONNECTOR: BITRIX_CONNECTOR, LINE: line, ACTIVE: '0' });
}

export interface OlInbound {
  conversationId: string;
  /** Номер сообщения у нас: по нему Битрикс не возьмёт одно и то же дважды. */
  messageId: string;
  text: string;
  files: string[];
  sentAt: Date;
  name: string;
  phone: string | null;
  channel: string;
}

/** Имя для Битрикса: он принимает буквы, пробел, дефис и апостроф, до 25 знаков. */
export function olName(raw: string): string {
  const s = raw.replace(/[^\p{L}\p{M} '\-]/gu, ' ').replace(/\s+/g, ' ').trim();
  return s.slice(0, 25).trim();
}

export function olMessage(m: OlInbound): Record<string, unknown> {
  const text = [m.text, m.files.length ? `[файл: ${m.files.join(', ')}]` : ''].filter(Boolean).join('\n');
  const name = olName(m.name);
  return {
    user: {
      id: m.conversationId,
      ...(name ? { name } : {}),
      ...(m.phone ? { phone: m.phone, skip_phone_validate: 'Y' } : {}),
    },
    message: {
      id: m.messageId,
      date: Math.floor(m.sentAt.getTime() / 1000),
      text: text || '[повідомлення без тексту]',
    },
    chat: {
      id: m.conversationId,
      name: [m.name.trim() || m.phone || 'Клієнт', m.channel].filter(Boolean).join(' · ').slice(0, 120),
    },
  };
}

/** Передать сообщение клиента в линию. Отказ Битрикса становится ошибкой с его словами. */
export async function olSend(call: BitrixCall, line: number, m: OlInbound): Promise<void> {
  const res = (await call('imconnector.send.messages', {
    CONNECTOR: BITRIX_CONNECTOR,
    LINE: line,
    MESSAGES: [olMessage(m)],
  })) as { SUCCESS?: unknown; DATA?: { RESULT?: Array<{ SUCCESS?: unknown; ERRORS?: unknown }> } } | null;

  const item = res?.DATA?.RESULT?.[0];
  if (res && res.SUCCESS === false) throw new Error('Бітрікс не прийняв повідомлення');
  if (item && item.SUCCESS === false) {
    throw new Error(`Бітрікс не прийняв повідомлення: ${JSON.stringify(item.ERRORS ?? '').slice(0, 200)}`);
  }
}

export interface OlDelivery {
  im: number;
  chat: number;
  line: number;
}

/** Сказать Битриксу, что ответ оператора ушёл клиенту. */
export async function olDelivered(
  call: BitrixCall,
  d: OlDelivery,
  messageId: string,
  conversationId: string,
): Promise<void> {
  await call('imconnector.send.status.delivery', {
    CONNECTOR: BITRIX_CONNECTOR,
    LINE: d.line,
    MESSAGES: [{
      im: { chat_id: d.chat, message_id: d.im },
      message: { id: [messageId], date: Math.floor(Date.now() / 1000) },
      chat: { id: conversationId },
    }],
  });
}

/* ── Событие «оператор ответил» ───────────────────────────────── */

/**
 * Битрикс шлёт событие формой с ключами вида data[MESSAGES][0][im][chat_id].
 * Разбор формы у нас плоский, поэтому вложенность собирается здесь;
 * уже вложенное тело (JSON) проходит без изменений.
 */
export function olNest(body: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = Object.create(null) as Record<string, unknown>;
  for (const [key, value] of Object.entries(body ?? {})) {
    const parts = key.split(/[\[\]]+/).filter((p) => p !== '');
    if (parts.length <= 1 || !key.includes('[')) {
      out[key] = value;
      continue;
    }
    // Чужие ключи не должны дотянуться до прототипа.
    if (parts.some((p) => p === '__proto__' || p === 'constructor' || p === 'prototype') || parts.length > 8) continue;
    let at = out;
    for (let i = 0; i < parts.length - 1; i++) {
      const p = parts[i]!;
      const next = at[p];
      if (!next || typeof next !== 'object') at[p] = Object.create(null);
      at = at[p] as Record<string, unknown>;
    }
    at[parts[parts.length - 1]!] = value;
  }
  return out;
}

function list(v: unknown): Array<Record<string, unknown>> {
  if (Array.isArray(v)) return v as Array<Record<string, unknown>>;
  if (v && typeof v === 'object') return Object.values(v as Record<string, unknown>) as Array<Record<string, unknown>>;
  return [];
}

function obj(v: unknown): Record<string, unknown> {
  return v && typeof v === 'object' ? (v as Record<string, unknown>) : {};
}

export interface OlReply {
  conversationId: string;
  im: number;
  chat: number;
  operatorId: number;
  text: string;
}

export interface OlEvent {
  event: string;
  connector: string;
  line: number;
  appToken: string;
  memberId: string;
  replies: OlReply[];
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function olEvent(raw: Record<string, unknown>): OlEvent {
  const body = olNest(raw);
  const data = obj(body['data']);
  const auth = obj(body['auth']);
  const replies: OlReply[] = [];

  for (const m of list(data['MESSAGES']).slice(0, 20)) {
    const im = obj(m['im']);
    const message = obj(m['message']);
    const conversationId = String(obj(m['chat'])['id'] ?? '');
    const imId = Number(im['message_id']);
    if (!UUID.test(conversationId) || !Number.isInteger(imId) || imId <= 0) continue;

    const links = list(message['files'])
      .map((f) => {
        const link = String(f['link'] ?? '');
        return /^https:\/\//.test(link) ? [String(f['name'] ?? '').trim(), link].filter(Boolean).join(': ') : '';
      })
      .filter(Boolean);
    const text = [olPlain(String(message['text'] ?? '')), ...links].filter(Boolean).join('\n').slice(0, 4096);
    if (!text) continue;

    replies.push({
      conversationId: conversationId.toLowerCase(),
      im: imId,
      chat: Number(im['chat_id']) || 0,
      operatorId: Number(message['user_id']) || 0,
      text,
    });
  }

  return {
    event: String(body['event'] ?? '').toUpperCase(),
    connector: String(data['CONNECTOR'] ?? ''),
    line: Number(data['LINE']) || 0,
    appToken: String(auth['application_token'] ?? ''),
    memberId: String(auth['member_id'] ?? ''),
    replies,
  };
}

/**
 * Текст оператора без разметки Битрикса.
 *
 * Клиент в мессенджере увидел бы «[b]…[/b]» как есть. Подпись с именем
 * оператора мы просим не ставить, но старые порталы ставят её всё
 * равно. Снимается она только в том виде, в каком её пишет Битрикс —
 * жирное имя с двоеточием и перенос строки: жирное начало без
 * переноса — это слова самого оператора, и они остаются.
 */
export function olPlain(raw: string): string {
  return raw
    .replace(/\r/g, '')
    .replace(/^\s*\[b\][^\[\]\n]{1,80}:\[\/b\] ?\[br\]/i, '')
    .replace(/\[br\s*\/?\]/gi, '\n')
    .replace(/\[url=([^\]\s]+)\]([\s\S]*?)\[\/url\]/gi, (_all, href: string, label: string) =>
      label.trim() && label.trim() !== href ? `${label.trim()} (${href})` : href)
    .replace(/\[(user|chat|send|put|call|icon)(=[^\]]*)?\]/gi, '')
    .replace(/\[\/?(b|i|u|s|url|user|chat|send|put|call|code|quote|size|color|icon)(=[^\]]*)?\]/gi, '')
    .replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&')
    .replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n')
    .trim();
}

/** Ключ приложения в базе не лежит — только его отпечаток. */
export function olTokenHash(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

export function olTokenMatches(token: string, hash: string | null | undefined): boolean {
  if (!token || !hash || !/^[0-9a-f]{64}$/.test(hash)) return false;
  return timingSafeEqual(Buffer.from(olTokenHash(token), 'hex'), Buffer.from(hash, 'hex'));
}
