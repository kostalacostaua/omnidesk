/**
 * Запись разговора.
 *
 * Голос звонка WhatsApp идёт между браузером оператора и Meta мимо
 * наших серверов, поэтому записывает разговор сам кабинет: сводит
 * микрофон и голос собеседника в одну дорожку и после отбоя присылает
 * файл. У Telegram звук идёт через нас, но записывается так же — один
 * путь на оба канала, и запись звучит одинаково.
 *
 * Дальше у файла две судьбы, и выбирает компания:
 *
 *   both — лежит у нас и уходит в CRM, в карточку клиента;
 *   crm  — уходит в CRM и после этого у нас удаляется.
 *
 * «Только CRM» не значит «у нас никогда не было»: файл живёт у нас до
 * тех пор, пока CRM его не приняла. Удалить раньше — значит потерять
 * запись, если CRM в этот момент недоступна или клиента в ней ещё нет.
 */
import { CrmError, type BitrixCall } from './crm-simple.js';
import { webmOpusToOgg } from './ogg-opus.js';

export type RecordingKeep = 'both' | 'crm';

export type RecordingCrmStatus = 'none' | 'pending' | 'sent' | 'failed' | 'no_record';

export interface RecordingFile {
  name: string;
  body: Buffer;
  mime: string;
}

/** Больше не принимаем: четыре часа разговора при нашем качестве — около 45 МБ. */
export const RECORDING_MAX_BYTES = 64 * 1024 * 1024;

/**
 * Привести присланное к виду, который открывается везде, где можно.
 *
 * Chrome пишет Opus в обёртке WebM. Тот же звук в обёртке Ogg понимают
 * плееры и CRM, которые про WebM не слышали, поэтому перекладываем —
 * без перекодирования. Не вышло переложить — оставляем как есть: запись
 * важнее обёртки. Safari пишет AAC в MP4, его не трогаем.
 */
export function normalizeRecording(
  body: Buffer,
  mime: string,
): { body: Buffer; mime: string; ext: string; seconds: number | null } | null {
  const type = (mime || '').toLowerCase().split(';')[0]!.trim();
  if (type === 'audio/webm') {
    const ogg = webmOpusToOgg(body);
    if (ogg) return { body: ogg.ogg, mime: 'audio/ogg', ext: 'ogg', seconds: ogg.seconds };
    return { body, mime: 'audio/webm', ext: 'webm', seconds: null };
  }
  if (type === 'audio/ogg') return { body, mime: 'audio/ogg', ext: 'ogg', seconds: null };
  if (type === 'audio/mp4' || type === 'audio/aac' || type === 'audio/x-m4a') {
    return { body, mime: 'audio/mp4', ext: 'm4a', seconds: null };
  }
  return null;
}

const two = (n: number): string => (n < 10 ? '0' + n : String(n));

/**
 * Имя файла: по нему запись находят в CRM среди прочих вложений.
 * Только латиница и цифры — имя уходит в чужие системы в заголовке
 * формы, и кириллица там превращается в вопросительные знаки.
 */
export function recordingFileName(at: Date, channelType: string, ext: string): string {
  const d = `${at.getUTCFullYear()}-${two(at.getUTCMonth() + 1)}-${two(at.getUTCDate())}`;
  const t = `${two(at.getUTCHours())}${two(at.getUTCMinutes())}`;
  const ch = /telegram/.test(channelType) ? 'telegram' : /whatsapp/.test(channelType) ? 'whatsapp' : 'call';
  return `rozmovio-call-${d}-${t}utc-${ch}.${ext.replace(/[^a-z0-9]/gi, '') || 'ogg'}`;
}

/** Подпись к записи в CRM: что это, когда и кто говорил. */
export function recordingComment(p: {
  direction: 'in' | 'out';
  channel: string;
  seconds: number;
  operator?: string | null;
}): string {
  const m = Math.floor(p.seconds / 60);
  const s = p.seconds % 60;
  return [
    `Запис розмови · ${p.channel} · ${p.direction === 'in' ? 'вхідний' : 'вихідний'} дзвінок`,
    `Тривалість ${m}:${two(s)}`,
    p.operator ? `Оператор: ${p.operator}` : '',
    'Rozmovio',
  ].filter(Boolean).join('\n');
}

type FetchLike = (url: string, init?: Record<string, unknown>) => Promise<{
  ok: boolean;
  status: number;
  json(): Promise<unknown>;
  text(): Promise<string>;
}>;

function formWith(file: RecordingFile, extra: Record<string, string> = {}): FormData {
  const form = new FormData();
  for (const [k, v] of Object.entries(extra)) form.append(k, v);
  form.append('file', new Blob([new Uint8Array(file.body)], { type: file.mime }), file.name);
  return form;
}

/**
 * Zoho CRM: вложение в карточку лида или контакта.
 *
 * Права на вложения Zoho выдаёт отдельно от прав на сам модуль. Кто
 * подключал Zoho до появления записи разговоров, тот этого права не
 * давал, и Zoho ответит отказом по правам — его называем своим кодом,
 * чтобы кабинет сказал «увійдіть через Zoho ще раз», а не «помилка».
 */
export async function zohoAttachRecording(
  apiDomain: string,
  token: string,
  moduleName: string,
  recordId: string,
  file: RecordingFile,
  opts: { fetchImpl?: FetchLike } = {},
): Promise<string> {
  if (!/^[A-Za-z_]{2,40}$/.test(moduleName) || !/^[0-9]{5,30}$/.test(recordId)) {
    throw new CrmError('Zoho: невідома картка клієнта', 'refused');
  }
  const doFetch = opts.fetchImpl ?? (fetch as unknown as FetchLike);
  const res = await doFetch(`${apiDomain}/crm/v6/${moduleName}/${recordId}/Attachments`, {
    method: 'POST',
    headers: { authorization: `Zoho-oauthtoken ${token}` },
    body: formWith(file),
    signal: AbortSignal.timeout(120_000),
  });
  const payload = (await res.json().catch(() => null)) as
    | { code?: string; message?: string; data?: Array<{ code?: string; message?: string; details?: { id?: string } }> }
    | null;
  const code = payload?.code ?? payload?.data?.[0]?.code ?? '';
  if (res.status === 401 && /SCOPE/i.test(code)) {
    throw new CrmError('Zoho не дала права на вкладення — увійдіть через Zoho ще раз', 'scope');
  }
  if (/SCOPE/i.test(code)) {
    throw new CrmError('Zoho не дала права на вкладення — увійдіть через Zoho ще раз', 'scope');
  }
  if (res.status === 401) throw new CrmError('Zoho не прийняла доступ', 'expired_token');
  if (!res.ok || (code && code !== 'SUCCESS')) {
    const why = payload?.data?.[0]?.message ?? payload?.message ?? `HTTP ${res.status}`;
    throw new CrmError(`Zoho не прийняла запис: ${String(why).slice(0, 160)}`, 'refused');
  }
  return String(payload?.data?.[0]?.details?.id ?? '');
}

/** Битрикс24: комментарий с файлом в ленте лида, контакта или сделки. */
export async function bitrixAttachRecording(
  call: BitrixCall,
  moduleName: string,
  recordId: string,
  comment: string,
  file: RecordingFile,
): Promise<string> {
  const type = moduleName.toLowerCase();
  if (!['lead', 'contact', 'deal', 'company'].includes(type) || !/^[0-9]{1,18}$/.test(recordId)) {
    throw new CrmError('Бітрікс: невідома картка клієнта', 'refused');
  }
  const out = await call('crm.timeline.comment.add', {
    fields: {
      ENTITY_ID: Number(recordId),
      ENTITY_TYPE: type,
      COMMENT: comment,
      FILES: [[file.name, file.body.toString('base64')]],
    },
  });
  return String(out ?? '');
}

/** Pipedrive: файл в карточку человека. */
export async function pipedriveAttachRecording(
  domain: string,
  token: string,
  personId: string,
  file: RecordingFile,
  opts: { fetchImpl?: FetchLike } = {},
): Promise<string> {
  if (!/^[0-9]{1,18}$/.test(personId)) throw new CrmError('Pipedrive: невідома картка клієнта', 'refused');
  const site = `https://${domain.replace(/^https?:\/\//i, '').replace(/\/.*$/, '')}`;
  const doFetch = opts.fetchImpl ?? (fetch as unknown as FetchLike);
  const res = await doFetch(`${site}/api/v1/files`, {
    method: 'POST',
    headers: token.startsWith('Bearer ') ? { authorization: token } : { 'x-api-token': token },
    body: formWith(file, { person_id: personId }),
    signal: AbortSignal.timeout(120_000),
  });
  if (res.status === 401 || res.status === 403) throw new CrmError('Pipedrive не прийняв токен', 'bad_key');
  const payload = (await res.json().catch(() => null)) as
    | { success?: boolean; error?: string; data?: { id?: number | string } }
    | null;
  if (!res.ok || payload?.success === false) {
    throw new CrmError(`Pipedrive не прийняв запис: ${String(payload?.error ?? res.status).slice(0, 160)}`, 'refused');
  }
  return String(payload?.data?.id ?? '');
}
