/**
 * SMS через TurboSMS.
 *
 * Токен приносит клиент: баланс у него свой, имя отправителя он
 * регистрирует у TurboSMS сам. Мы только отправляем от его имени и
 * спрашиваем, дошло ли.
 *
 * Канал односторонний: ответ на SMS через этот API не приходит. Поэтому
 * здесь нет ничего про входящие, и в кабинете SMS — не переписка, а
 * сообщение клиенту, отмеченное в ленте.
 *
 * Особенности самого API, из-за которых код выглядит так, а не проще:
 * — HTTP-ответ всегда 200. Удалось или нет, сказано только в теле:
 *   response_code и response_status. Проверять res.ok бесполезно.
 * — Коды 800+ — тоже успех («принято», «принято частично»). Что стало
 *   с конкретным номером, написано в строке этого номера.
 * — Повтор запроса с тем же sequence_id не создаёт второе сообщение.
 *   Его мы и передаём: идентификатор нашей записи.
 */

export interface TurboSmsOptions {
  token: string;
  /** Корень API. Меняется только для стенда. */
  root?: string;
  fetchImpl?: typeof fetch;
}

export class TurboSmsError extends Error {
  constructor(
    /** response_status от TurboSMS или наш: network, bad_response. */
    public readonly status: string,
    public readonly code: number,
  ) {
    super(status);
    this.name = 'TurboSmsError';
  }
}

const ROOT = 'https://api.turbosms.ua';

/**
 * Корень API из окружения.
 *
 * Подменить адрес можно только на свою же машину: переменная, которая
 * позволяла бы увести токены клиентов на произвольный сервер, не должна
 * существовать вовсе.
 */
export function turboSmsRoot(env: Record<string, string | undefined>): string {
  const raw = (env['TURBOSMS_API_ROOT'] ?? '').trim().replace(/\/+$/, '');
  return /^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(raw) ? raw : ROOT;
}

interface Envelope {
  response_code?: number;
  response_status?: string;
  response_result?: unknown;
}

async function call(o: TurboSmsOptions, path: string, body: unknown, timeoutMs: number): Promise<Envelope> {
  const doFetch = o.fetchImpl ?? fetch;
  let res: Response;
  try {
    res = await doFetch(`${o.root ?? ROOT}${path}`, {
      method: 'POST',
      headers: {
        authorization: `Bearer ${o.token}`,
        'content-type': 'application/json',
      },
      body: JSON.stringify(body ?? {}),
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch {
    throw new TurboSmsError('network', 0);
  }
  let data: Envelope;
  try {
    data = (await res.json()) as Envelope;
  } catch {
    throw new TurboSmsError('bad_response', res.status);
  }
  if (!data || typeof data.response_code !== 'number') {
    throw new TurboSmsError('bad_response', res.status);
  }
  return data;
}

/** Успех целиком: 0 (OK), 1 (PONG) и всё от 800 — «принято». */
function okCode(code: number | undefined): boolean {
  return code === 0 || code === 1 || (typeof code === 'number' && code >= 800 && code < 900);
}

function fail(e: Envelope): never {
  throw new TurboSmsError(String(e.response_status || 'UNKNOWN'), Number(e.response_code) || 0);
}

/** Остаток на счёте. Заодно это самая дешёвая проверка токена. */
export async function turboSmsBalance(o: TurboSmsOptions): Promise<number> {
  const e = await call(o, '/user/balance.json', {}, 20_000);
  if (!okCode(e.response_code)) fail(e);
  const balance = Number((e.response_result as { balance?: unknown } | null)?.balance);
  return Number.isFinite(balance) ? balance : 0;
}

export interface TurboSmsSender {
  name: string;
  /** moderate, operator, national, international, revision, rejected. */
  status: string;
}

/** Имена отправителей, заведённые в кабинете TurboSMS. */
export async function turboSmsSenders(o: TurboSmsOptions): Promise<TurboSmsSender[]> {
  const e = await call(o, '/senders/list.json', { channel: 'sms' }, 20_000);
  if (!okCode(e.response_code)) fail(e);
  const list = Array.isArray(e.response_result) ? e.response_result : [];
  return list
    .map((s) => {
      const row = s as { name?: unknown; status?: unknown };
      return { name: String(row.name ?? '').trim(), status: String(row.status ?? '') };
    })
    .filter((s) => s.name);
}

export interface TurboSmsSend {
  /** Номер в международном виде без плюса: 380671234567. */
  to: string;
  sender: string;
  text: string;
  /** Наш идентификатор записи: повтор запроса не создаст второе SMS. */
  sequenceId: string;
}

/**
 * Отправить одно SMS. Возвращает идентификатор сообщения у TurboSMS —
 * по нему потом спрашивается доставка.
 */
export async function turboSmsSend(o: TurboSmsOptions, m: TurboSmsSend): Promise<string> {
  /* Ждём долго. TurboSMS просит не обрывать запрос на отправку: он
     обрабатывается целиком, и оборванный по таймауту запрос — это
     отправленное SMS, о котором мы не узнали. Минута — потолок, после
     которого дело уже не в медленном ответе. */
  const e = await call(
    o,
    '/message/send.json',
    {
      recipients: [m.to],
      sms: { sender: m.sender, text: m.text },
      sequence_id: m.sequenceId.slice(0, 40),
    },
    60_000,
  );
  const first = (Array.isArray(e.response_result) ? e.response_result[0] : null) as {
    response_code?: number;
    response_status?: string;
    message_id?: string | null;
  } | null;

  // Отказ по самому номеру важнее общего «принято частично».
  if (first && !okCode(first.response_code)) {
    throw new TurboSmsError(String(first.response_status || 'UNKNOWN'), Number(first.response_code) || 0);
  }
  if (!okCode(e.response_code)) fail(e);
  if (!first?.message_id) throw new TurboSmsError('bad_response', 0);
  return String(first.message_id);
}

export interface TurboSmsStatus {
  messageId: string;
  /** Queued, Accepted, Sent, Delivered, Read, Expired, Undelivered, Rejected, Unknown, Failed, Cancelled. */
  status: string;
}

/** Состояние доставки пачки сообщений. Незнакомые TurboSMS номера в ответ не попадают. */
export async function turboSmsStatus(o: TurboSmsOptions, ids: string[]): Promise<TurboSmsStatus[]> {
  if (!ids.length) return [];
  const e = await call(o, '/message/status.json', { messages: ids.slice(0, 200) }, 20_000);
  if (!okCode(e.response_code)) fail(e);
  const list = Array.isArray(e.response_result) ? e.response_result : [];
  const out: TurboSmsStatus[] = [];
  for (const item of list) {
    const row = item as { message_id?: unknown; status?: unknown; response_code?: unknown };
    if (!row.message_id || !okCode(Number(row.response_code))) continue;
    out.push({ messageId: String(row.message_id), status: String(row.status ?? '') });
  }
  return out;
}

export type SmsState = 'sent' | 'delivered' | 'failed';

/**
 * Состояние TurboSMS → наше.
 *
 * «Unknown» у оператора связи — не отказ: телефон выключен или вне
 * сети, и сообщение ещё может дойти. Отказом считаем только то, после
 * чего ждать нечего.
 */
export function smsState(status: string): SmsState {
  const s = status.trim().toLowerCase();
  if (s === 'delivered' || s === 'read') return 'delivered';
  if (['expired', 'undelivered', 'rejected', 'failed', 'cancelled'].includes(s)) return 'failed';
  return 'sent';
}

/**
 * Номер для TurboSMS: одни цифры, с кодом страны.
 *
 * Украинский номер, записанный по-домашнему (067…), дополняем кодом:
 * так его вводят в карточку чаще всего, и отказ «номер не распознан»
 * на своём же клиенте никто не поймёт.
 */
export function smsPhone(raw: string | null | undefined): string | null {
  let d = String(raw ?? '').replace(/\D/g, '');
  if (d.length === 10 && d.startsWith('0')) d = `38${d}`;
  return d.length >= 10 && d.length <= 15 ? d : null;
}

/* Основной набор GSM 03.38: текст целиком из этих знаков идёт по 160 в
   одном SMS. Любой знак вне набора — кириллица в первую очередь —
   переводит всё сообщение в UCS-2, и в одно SMS влезает 70. */
const GSM =
  '@£$¥èéùìòÇ\nØø\rÅåΔ_ΦΓΛΩΠΨΣΘΞÆæßÉ !"#¤%&\'()*+,-./0123456789:;<=>?' +
  '¡ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÑÜ§¿abcdefghijklmnopqrstuvwxyzäöñüà';
/** Эти знаки в наборе есть, но занимают два места. */
const GSM_EXT = '^{}\\[~]|€';

export interface SmsParts {
  /** Кириллица или другой знак вне латинского набора. */
  unicode: boolean;
  chars: number;
  /** Сколько SMS спишет оператор. */
  parts: number;
  /** Предел TurboSMS для такого текста. */
  limit: number;
  tooLong: boolean;
}

/** Сколько SMS займёт текст — столько и будет списано с баланса. */
export function smsParts(text: string): SmsParts {
  let unicode = false;
  let chars = 0;
  for (const ch of text) {
    if (GSM.includes(ch)) chars += 1;
    else if (GSM_EXT.includes(ch)) chars += 2;
    else {
      unicode = true;
      break;
    }
  }
  if (unicode) {
    // В UCS-2 счёт идёт по кодовым единицам: смайлик занимает две.
    chars = text.length;
    const parts = chars <= 70 ? 1 : Math.ceil(chars / 67);
    return { unicode, chars, parts: chars ? parts : 0, limit: 661, tooLong: chars > 661 };
  }
  const parts = chars <= 160 ? 1 : Math.ceil(chars / 153);
  return { unicode, chars, parts: chars ? parts : 0, limit: 1521, tooLong: chars > 1521 };
}

/**
 * Отказ TurboSMS человеческими словами.
 *
 * Оператору нужно понять, что делать: пополнить счёт, поправить имя
 * отправителя или номер. Код ответа ему этого не скажет.
 */
export function smsFailureText(status: string): string {
  const map: Record<string, string> = {
    REQUIRED_TOKEN: 'Токен TurboSMS не заданий',
    REQUIRED_AUTH: 'TurboSMS не прийняв токен — перевірте його в інтеграціях',
    INVALID_TOKEN: 'TurboSMS не прийняв токен — перевірте його в інтеграціях',
    REQUIRED_ACTIVE_USER: 'Обліковий запис TurboSMS заблоковано',
    REQUIRED_BALANCE: 'На рахунку TurboSMS недостатньо коштів',
    REQUIRED_MESSAGE_SENDER: 'Не вказано імʼя відправника',
    INVALID_MESSAGE_SENDER: 'TurboSMS не знає такого імені відправника',
    INVALID_SENDER: 'В імені відправника є недопустимі символи',
    NOT_ALLOWED_MESSAGE_SENDER: 'Це імʼя відправника не дозволене у вашому TurboSMS',
    NOT_ALLOWED_MESSAGE_SENDER_NOT_ACTIVE: 'Імʼя відправника ще не активоване в TurboSMS',
    INVALID_PHONE: 'TurboSMS не розпізнав номер клієнта',
    NOT_ALLOWED_NUMBER_STOPLIST: 'Номер клієнта у стоп-листі TurboSMS',
    NOT_ALLOWED_RECIPIENT_COUNTRY: 'Країна цього номера не ввімкнена у вашому TurboSMS',
    NOT_ALLOWED_MESSAGE_TEXT: 'TurboSMS відхилив текст: у ньому є заборонені фрагменти',
    NOT_ALLOWED_MESSAGE_TEXT_LENGTH: 'Текст задовгий для SMS',
    INVALID_MESSAGE_TEXT: 'TurboSMS не прийняв текст повідомлення',
    FAILED_DUPLICATE_REQUEST: 'Це SMS уже було надіслане',
    network: 'Не вдалося звʼязатися з TurboSMS. Перш ніж надсилати ще раз, перевірте в кабінеті TurboSMS, чи SMS не пішло',
    bad_response: 'TurboSMS відповів незрозуміло. Перевірте в кабінеті TurboSMS, чи SMS пішло',
    Expired: 'SMS не доставлене: телефон клієнта був поза мережею',
    Undelivered: 'SMS не доставлене оператором',
    Rejected: 'Оператор відхилив SMS',
    Failed: 'SMS не вдалося надіслати',
    Cancelled: 'SMS скасоване, кошти повернуті',
    lost: 'Надсилання перервалося. Перевірте в кабінеті TurboSMS, чи SMS пішло',
  };
  return map[status] ?? `TurboSMS відмовив: ${status}`;
}
