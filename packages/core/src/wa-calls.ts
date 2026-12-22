/**
 * Звонки WhatsApp Business (Cloud API Calling).
 *
 * Голос идёт не через нас: браузер оператора и серверы Meta
 * договариваются напрямую, по WebRTC. Наша часть — почта между ними.
 * Meta присылает вебхуком предложение соединения (SDP), мы отдаём его
 * браузеру, браузер отвечает своим, мы передаём ответ обратно в Meta.
 * Поэтому здесь нет ни звука, ни сокетов — только разбор вебхуков,
 * тела запросов и состояние звонка, которое живёт в Redis ровно
 * столько, сколько длится звонок.
 *
 * Почему Redis, а не таблица. Звонок — это минуты, и девять десятых
 * того, что о нём надо знать, после разговора не нужно никому:
 * предложение соединения, кто из операторов успел нажать «принять»,
 * звонит ли ещё. В базу попадает одно — отметка в ленте, когда звонок
 * закончился: был, столько-то длился, кто говорил.
 *
 * Состояние лежит хешем, а не строкой JSON, намеренно. Пишут в него
 * двое — api (оператор принял, оператор набрал) и воркер (Meta
 * сообщила). У исходящего звонка ответ Meta вебхуком приходит через
 * доли секунды после нашего запроса и может обогнать запись api.
 * С хешем каждый пишет свои поля и никто не затирает чужие; со
 * строкой пришлось бы читать, менять и писать обратно — и терять
 * то, что другой записал между чтением и записью.
 */

import type { MetaWebhookPayload } from './normalize.js';

/** Что сообщил вебхук о звонке — в одном виде для всех трёх случаев. */
export interface WaCallEvent {
  /** connect — соединение предложено или принято; status — гудки, ответ, отказ; terminate — конец. */
  kind: 'connect' | 'status' | 'terminate';
  callId: string;
  phoneNumberId: string;
  /** in — звонит клиент, out — звоним мы. Для status всегда out: у входящих статусов нет. */
  direction: 'in' | 'out';
  /** Номер собеседника цифрами, как в идентичности контакта. Может быть пустым у status без recipient_id. */
  peer: string;
  peerName?: string;
  sdpType?: 'offer' | 'answer';
  sdp?: string;
  /** RINGING / ACCEPTED / REJECTED у status; COMPLETED / FAILED у terminate. */
  status?: string;
  /** Секунды разговора. Есть только если трубку сняли. */
  duration?: number;
  at: Date;
  /** Что Meta написала о сбое, одной строкой. */
  error?: string;
}

interface RawCall {
  id?: string;
  from?: string;
  to?: string;
  event?: string;
  direction?: string;
  timestamp?: string;
  status?: string | string[];
  duration?: number;
  session?: { sdp_type?: string; sdp?: string };
  connection?: { webrtc?: { sdp?: string } };
}

interface RawStatus {
  id?: string;
  type?: string;
  status?: string;
  timestamp?: string;
  recipient_id?: string;
}

const digits = (v: unknown): string => String(v ?? '').replace(/\D/g, '');

function when(ts: unknown): Date {
  const n = Number(ts);
  return Number.isFinite(n) && n > 0 ? new Date(n * 1000) : new Date();
}

/**
 * Достаёт события звонков из вебхука.
 *
 * Направление Meta пишет не везде: в части примеров у connect его
 * нет. Тогда оно видно по тому, что лежит в session — нам прислали
 * предложение (звонит клиент) или ответ на наше (звоним мы).
 */
export function extractWaCalls(payload: MetaWebhookPayload): WaCallEvent[] {
  const out: WaCallEvent[] = [];

  for (const entry of payload.entry ?? []) {
    for (const change of entry.changes ?? []) {
      if (change.field !== 'calls') continue;
      const value = change.value as typeof change.value & {
        calls?: RawCall[];
        statuses?: RawStatus[];
        errors?: Array<{ code?: number; message?: string; error_data?: { details?: string } }>;
      };
      const phoneNumberId = String(value.metadata?.phone_number_id ?? '');
      if (!phoneNumberId) continue;

      const names = new Map<string, string>();
      let onlyName: string | undefined;
      for (const c of value.contacts ?? []) {
        if (!c.profile?.name) continue;
        onlyName = c.profile.name;
        if (c.wa_id) names.set(digits(c.wa_id), c.profile.name);
      }

      const err = value.errors?.[0];
      const error = err
        ? [err.code, err.error_data?.details || err.message].filter(Boolean).join(' ').slice(0, 300)
        : undefined;

      for (const c of value.calls ?? []) {
        const id = String(c.id ?? '');
        if (!id) continue;
        const event = String(c.event ?? '').toLowerCase();
        if (event !== 'connect' && event !== 'terminate') continue;

        const sdpType = c.session?.sdp_type === 'answer' ? 'answer'
          : c.session?.sdp_type === 'offer' ? 'offer' : undefined;
        const sdp = c.session?.sdp || c.connection?.webrtc?.sdp || undefined;

        const direction: 'in' | 'out' =
          c.direction === 'BUSINESS_INITIATED' ? 'out'
          : c.direction === 'USER_INITIATED' ? 'in'
          : sdpType === 'answer' ? 'out' : 'in';

        const peer = digits(direction === 'in' ? c.from : c.to);
        const ev: WaCallEvent = {
          kind: event,
          callId: id,
          phoneNumberId,
          direction,
          peer,
          at: when(c.timestamp),
        };
        const name = names.get(peer) ?? (names.size <= 1 ? onlyName : undefined);
        if (name) ev.peerName = name;

        if (event === 'connect') {
          if (sdp) {
            ev.sdp = sdp;
            ev.sdpType = sdpType ?? (direction === 'in' ? 'offer' : 'answer');
          }
        } else {
          // В одном из примеров Meta статус пришёл списком из одного слова.
          const st = Array.isArray(c.status) ? c.status[0] : c.status;
          if (st) ev.status = String(st).toUpperCase();
          const d = Number(c.duration);
          if (Number.isFinite(d) && d > 0) ev.duration = Math.floor(d);
          if (error) ev.error = error;
        }
        out.push(ev);
      }

      for (const s of value.statuses ?? []) {
        if (s.type !== 'call' || !s.id || !s.status) continue;
        out.push({
          kind: 'status',
          callId: String(s.id),
          phoneNumberId,
          direction: 'out',
          peer: digits(s.recipient_id),
          status: String(s.status).toUpperCase(),
          at: when(s.timestamp),
        });
      }
    }
  }
  return out;
}

/** Чем закончился звонок — теми же словами, что у ручной отметки в ленте. */
export type WaCallResult = 'answered' | 'no_answer' | 'declined';

/**
 * Итог звонка для ленты.
 *
 * Трубку сняли — «поговорили», сколько бы ни длилось. Не сняли —
 * различаем, отклонил ли кто-то звонок кнопкой или он просто
 * отзвенел: для оператора «клиент сбросил» и «клиент не услышал» —
 * разные поводы перезванивать.
 */
export function waCallResult(s: {
  duration?: number | null;
  accepted?: boolean;
  rejected?: boolean;
}): WaCallResult {
  if ((s.duration ?? 0) > 0 || s.accepted) return 'answered';
  return s.rejected ? 'declined' : 'no_answer';
}

// ───────────────────────── тела запросов ─────────────────────────

type Body = Record<string, unknown>;

/**
 * Ответ браузера на предложение соединения — и для pre_accept, и для
 * accept: Meta требует, чтобы SDP в обоих совпадал байт в байт.
 */
export function waCallAnswerBody(callId: string, action: 'pre_accept' | 'accept', sdp: string): Body {
  return {
    messaging_product: 'whatsapp',
    call_id: callId,
    action,
    session: { sdp_type: 'answer', sdp },
  };
}

export function waCallActionBody(callId: string, action: 'reject' | 'terminate'): Body {
  return { messaging_product: 'whatsapp', call_id: callId, action };
}

/** Исходящий звонок: наше предложение соединения. */
export function waCallConnectBody(to: string, sdp: string): Body {
  return {
    messaging_product: 'whatsapp',
    to: digits(to),
    action: 'connect',
    session: { sdp_type: 'offer', sdp },
  };
}

/**
 * Просьба разрешить звонки. Обычное сообщение с кнопками «разрешить» и
 * «не разрешать»: уходит только пока открыто окно ответа, как и любой
 * свободный текст.
 */
export function waCallPermissionBody(to: string, text: string): Body {
  const body = text.trim().slice(0, 1024);
  return {
    messaging_product: 'whatsapp',
    recipient_type: 'individual',
    to: digits(to),
    type: 'interactive',
    interactive: {
      type: 'call_permission_request',
      action: { name: 'call_permission_request' },
      ...(body ? { body: { text: body } } : {}),
    },
  };
}

/** Включить или выключить звонки на номере. Кнопка звонка у клиента появляется и пропадает вместе с этим. */
export function waCallingSettingsBody(enabled: boolean): Body {
  return {
    calling: enabled
      ? { status: 'ENABLED', call_icon_visibility: 'DEFAULT' }
      : { status: 'DISABLED' },
  };
}

/** Что Meta отвечает на вопрос «можно ли звонить этому человеку». */
export interface WaCallPermission {
  /** Разрешение есть — временное или постоянное. */
  granted: boolean;
  /** Звонить можно прямо сейчас: разрешение есть и суточный предел не выбран. */
  canCall: boolean;
  /** Просить разрешение можно: Meta даёт одну просьбу в сутки и две в неделю. */
  canAsk: boolean;
  /** Когда кончается временное разрешение. У постоянного — null. */
  expiresAt: string | null;
}

/**
 * Разбор ответа GET /<номер>/call_permissions.
 *
 * В документации у Meta два описания этого ответа с разными словами
 * для статуса. Поэтому «разрешено» понимаем широко — по любому из
 * них, — а решает в итоге не статус, а список действий: там прямо
 * сказано, можно ли звонить и можно ли просить.
 */
export function parseWaCallPermission(raw: unknown): WaCallPermission {
  const r = (raw ?? {}) as {
    permission?: { status?: string; expiration_time?: number };
    actions?: Array<{ action_name?: string; can_perform_action?: boolean }>;
  };
  const status = String(r.permission?.status ?? '').toLowerCase();
  const granted = status === 'temporary' || status === 'permanent' || status === 'granted';

  const can = (name: string): boolean | undefined =>
    r.actions?.find((a) => a.action_name === name)?.can_perform_action;

  const exp = Number(r.permission?.expiration_time);
  return {
    granted,
    canCall: can('start_call') ?? granted,
    canAsk: can('send_call_permission_request') ?? !granted,
    expiresAt: Number.isFinite(exp) && exp > 0 ? new Date(exp * 1000).toISOString() : null,
  };
}

/** Разбор ответа GET /<номер>/settings: включены ли звонки и не наказан ли номер. */
export function parseWaCallingSettings(raw: unknown): { enabled: boolean; restricted: string | null } {
  const c = ((raw ?? {}) as { calling?: {
    status?: string;
    restrictions?: { restrictions_list?: Array<{ type?: string; expiration?: number }> };
  } }).calling;
  const list = c?.restrictions?.restrictions_list ?? [];
  return {
    enabled: String(c?.status ?? '').toUpperCase() === 'ENABLED',
    restricted: list.length ? list.map((x) => String(x.type ?? '')).filter(Boolean).join(', ') || 'restricted' : null,
  };
}

/**
 * Ответ клиента на просьбу о разрешении — текстом для ленты.
 *
 * Приходит обычным входящим сообщением особого вида. Без этого разбора
 * оно пропадало бы молча: текста в нём нет, и оператор не узнал бы,
 * что клиент нажал.
 */
export function waCallPermissionReplyText(interactive: unknown): string | null {
  const i = (interactive ?? {}) as {
    type?: string;
    call_permission_reply?: { response?: string; is_permanent?: boolean; expiration_timestamp?: string | number };
  };
  if (i.type !== 'call_permission_reply' || !i.call_permission_reply) return null;
  const r = i.call_permission_reply;
  if (String(r.response).toLowerCase() !== 'accept') return 'Клієнт не дозволив дзвінки';
  if (r.is_permanent) return 'Клієнт дозволив дзвінки';
  const exp = Number(r.expiration_timestamp);
  if (!Number.isFinite(exp) || exp <= 0) return 'Клієнт дозволив дзвінки';
  const d = new Date(exp * 1000);
  const dd = String(d.getUTCDate()).padStart(2, '0');
  const mm = String(d.getUTCMonth() + 1).padStart(2, '0');
  return `Клієнт дозволив дзвінки до ${dd}.${mm}`;
}

// ───────────────────────── проверка SDP ─────────────────────────

/**
 * Похоже ли это на SDP от браузера.
 *
 * Не разбор — отсев. Строка приходит от браузера и уходит в Meta под
 * токеном клиента; пускать туда произвольный текст на сотню килобайт
 * незачем. Проверяем то, без чего соединения не будет вовсе: версия,
 * аудио, отпечаток ключа и параметры ICE.
 */
export function looksLikeSdp(sdp: unknown): sdp is string {
  if (typeof sdp !== 'string') return false;
  if (sdp.length < 100 || sdp.length > 20_000) return false;
  return (
    /^v=0\r?\n/.test(sdp) &&
    /\nm=audio /.test(sdp) &&
    /\na=fingerprint:/.test(sdp) &&
    /\na=ice-ufrag:/.test(sdp)
  );
}

// ───────────────────────── состояние в Redis ─────────────────────────

/** Сколько живёт запись о звонке, который идёт. Дольше любого разговора. */
export const WA_CALL_TTL = 6 * 3600;
/** Сколько живёт запись после конца: чтобы открытые вкладки успели узнать, что звонок кончился. */
export const WA_CALL_ENDED_TTL = 120;

export const waCallKey = (callId: string): string => 'wacall:' + callId;
export const waCallLockKey = (callId: string): string => 'wacall:' + callId + ':lock';
/** Список звонков компании: упорядочен по времени начала. */
export const waCallIndexKey = (tenantId: string): string => 'wacalls:' + tenantId;

/**
 * Состояние звонка, как оно лежит в хеше. Все значения — строки: так
 * их хранит Redis, и притворяться, что там числа и булевы, значило бы
 * помнить о преобразовании в каждом месте чтения.
 */
export interface WaCallState {
  id?: string;
  /** Чей звонок: 'tg' — Telegram; пусто — WhatsApp Business. От этого зависит, как браузер берёт звук. */
  provider?: string;
  tenantId?: string;
  channelId?: string;
  conversationId?: string;
  contactId?: string;
  /** in / out */
  direction?: string;
  peer?: string;
  peerName?: string;
  /**
   * ringing   — входящий звенит, никто не принял;
   * dialing   — исходящий набран, ждём;
   * active    — разговор;
   * ended     — всё.
   */
  state?: string;
  /** Предложение соединения от Meta (входящий). */
  offerSdp?: string;
  /** Ответ Meta на наше предложение (исходящий). */
  answerSdp?: string;
  /** Оператор, который принял или набрал. */
  userId?: string;
  userName?: string;
  /** Миллисекунды. */
  startedAt?: string;
  acceptedAt?: string;
  endedAt?: string;
  /** '1', если звонок отклонён кнопкой — нашей или клиента. */
  rejected?: string;
  /** Клиент уже слышит гудки (исходящий). */
  remoteRinging?: string;
  result?: string;
  seconds?: string;
  error?: string;
}

/** Та часть ioredis, которая здесь нужна. Пакет core от ioredis не зависит. */
export interface CallRedis {
  hset(key: string, values: Record<string, string>): Promise<unknown>;
  hgetall(key: string): Promise<Record<string, string>>;
  expire(key: string, seconds: number): Promise<unknown>;
  zadd(key: string, score: number, member: string): Promise<unknown>;
  zrange(key: string, start: number, stop: number): Promise<string[]>;
  zrem(key: string, ...members: string[]): Promise<unknown>;
}

/**
 * Дописать поля в состояние звонка.
 *
 * Пустые значения пропускаются, а не пишутся пустой строкой: пишут
 * двое, и «я этого не знаю» одного не должно стирать «я это знаю»
 * другого.
 */
export async function patchWaCall(
  redis: CallRedis,
  callId: string,
  fields: WaCallState,
  opts: { tenantId?: string; ttl?: number } = {},
): Promise<void> {
  const clean: Record<string, string> = {};
  for (const [k, v] of Object.entries(fields)) {
    if (v !== undefined && v !== null && v !== '') clean[k] = String(v);
  }
  if (Object.keys(clean).length) await redis.hset(waCallKey(callId), clean);
  await redis.expire(waCallKey(callId), opts.ttl ?? WA_CALL_TTL);
  if (opts.tenantId) {
    await redis.zadd(waCallIndexKey(opts.tenantId), Date.now(), callId);
    await redis.expire(waCallIndexKey(opts.tenantId), WA_CALL_TTL);
  }
}

export async function readWaCall(redis: CallRedis, callId: string): Promise<WaCallState | null> {
  const h = await redis.hgetall(waCallKey(callId));
  return h && Object.keys(h).length ? (h as WaCallState) : null;
}

/**
 * Звонки компании, которые ещё имеют смысл для экрана: идущие и только
 * что законченные. Протухшие записи из списка заодно убираются — их
 * хеш уже истёк, и держать на него ссылку незачем.
 */
export async function listWaCalls(redis: CallRedis, tenantId: string): Promise<WaCallState[]> {
  const ids = await redis.zrange(waCallIndexKey(tenantId), 0, -1);
  if (!ids.length) return [];
  const out: WaCallState[] = [];
  const dead: string[] = [];
  for (const id of ids.slice(-50)) {
    const s = await readWaCall(redis, id);
    if (!s || !s.state) dead.push(id);
    else out.push({ ...s, id });
  }
  if (dead.length) await redis.zrem(waCallIndexKey(tenantId), ...dead);
  return out;
}

// ───────────────────────── звонки Telegram ─────────────────────────

/*
 * У Telegram звонок держит служба сессий, а не браузер: ей кабинет
 * шлёт команды, и через неё же идёт звук. Имена каналов Redis лежат
 * здесь, потому что ими пользуются двое — api и служба сессий.
 */

/** Команды кабинета: принять, отклонить, положить трубку, позвонить. */
export const TG_CALL_CMD = 'tgcalls:cmd';
/** Отметка «звонки Telegram работают»: её держит служба сессий, пока жива. */
export const TG_CALLS_ON = 'tgcalls:on';
/** Звук оператора к собеседнику: кадры по 10 мс, 48 кГц, моно, 16 бит. */
export const tgMicChannel = (callId: string): string => 'tgcall:' + callId + ':mic';
/** Звук собеседника к оператору, в том же виде. */
export const tgSpkChannel = (callId: string): string => 'tgcall:' + callId + ':spk';
/** Один кадр звука в байтах. */
export const TG_FRAME_BYTES = 960;
