/**
 * Расшифровка голосовых.
 *
 * Говорим с сервисом на языке OpenAI — POST /audio/transcriptions с
 * файлом. На нём же отвечают Groq (у него есть бесплатный тариф) и
 * десяток других, поэтому клиент выбирает сервис адресом и ключом, а
 * не мы — кодом. Ключ его собственный: голос клиентов уходит туда,
 * куда решил владелец кабинета, и ни в какой наш общий счёт.
 */

export const STT_DEFAULT = {
  baseUrl: 'https://api.groq.com/openai/v1',
  model: 'whisper-large-v3-turbo',
};

/**
 * Готовые сервисы. Адрес и модель подставляются за человека: он
 * выбирает название, а не вспоминает, как пишется адрес API.
 * «custom» — любой другой сервис с тем же языком запросов.
 */
export const STT_PRESETS: Record<string, { baseUrl: string; model: string }> = {
  groq: { baseUrl: 'https://api.groq.com/openai/v1', model: 'whisper-large-v3-turbo' },
  openai: { baseUrl: 'https://api.openai.com/v1', model: 'gpt-transcribe' },
};

/** Какой из готовых сервисов стоит за адресом. */
export function sttProvider(baseUrl: string): 'groq' | 'openai' | 'custom' {
  const host = /^https?:\/\/([^/:]+)/i.exec(baseUrl)?.[1]?.toLowerCase() ?? '';
  if (host === 'api.groq.com') return 'groq';
  if (host === 'api.openai.com') return 'openai';
  return 'custom';
}

export class SttError extends Error {
  constructor(
    /** bad_key, limit, too_large, unsupported, network, bad_response, refused. */
    public readonly reason: string,
    message = reason,
  ) {
    super(message);
    this.name = 'SttError';
  }
}

export interface SttConfig {
  baseUrl: string;
  model: string;
  apiKey: string;
  /** Код языка (uk, en…). Пусто — сервис определяет сам. */
  language?: string;
}

/** Стенд: подменить сервис можно только на свою машину. */
export function sttRoot(env: Record<string, string | undefined>, baseUrl: string): string {
  const stand = (env['STT_API_ROOT'] ?? '').trim().replace(/\/+$/, '');
  if (/^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(stand)) return stand;
  return baseUrl.replace(/\/+$/, '');
}

/** Расширение, по которому сервис узнаёт формат. Пусто — такой звук он не примет. */
export function sttFileName(mime: string, filename = ''): string {
  const m = mime.split(';')[0]!.trim().toLowerCase();
  const byMime: Record<string, string> = {
    'audio/ogg': 'ogg', 'audio/opus': 'ogg', 'application/ogg': 'ogg',
    'audio/mpeg': 'mp3', 'audio/mp3': 'mp3',
    'audio/mp4': 'm4a', 'audio/x-m4a': 'm4a', 'audio/m4a': 'm4a', 'audio/aac': 'm4a',
    'audio/wav': 'wav', 'audio/x-wav': 'wav', 'audio/webm': 'webm', 'audio/flac': 'flac',
  };
  const ext = byMime[m] ?? (/\.(ogg|oga|opus|mp3|m4a|mp4|wav|webm|flac)$/i.exec(filename)?.[1] ?? '').toLowerCase();
  if (!ext) return '';
  return `voice.${ext === 'oga' || ext === 'opus' ? 'ogg' : ext}`;
}

export const STT_MAX_BYTES = 20 * 1024 * 1024;

function why(status: number, body: string): SttError {
  let detail = '';
  try {
    const j = JSON.parse(body) as { error?: { message?: string } | string };
    detail = typeof j.error === 'string' ? j.error : String(j.error?.message ?? '');
  } catch {
    detail = '';
  }
  detail = detail.slice(0, 200);
  if (status === 401 || status === 403) return new SttError('bad_key', 'Сервіс розшифровки не прийняв ключ');
  if (status === 429) return new SttError('limit', 'Вичерпано ліміт сервісу розшифровки — спробуйте пізніше');
  if (status === 413) return new SttError('too_large', 'Запис завеликий для розшифровки');
  if (status === 400 || status === 415 || status === 422) {
    return new SttError('unsupported', detail || 'Сервіс не зміг прочитати цей запис');
  }
  return new SttError('refused', detail || `Сервіс розшифровки відповів ${status}`);
}

/** Проверить ключ, не тратя на это расшифровку: список моделей отдают все такие сервисы. */
export async function sttCheck(
  cfg: Pick<SttConfig, 'baseUrl' | 'apiKey'>,
  o: { fetchImpl?: typeof fetch } = {},
): Promise<void> {
  const doFetch = o.fetchImpl ?? fetch;
  let res: Response;
  try {
    res = await doFetch(`${cfg.baseUrl.replace(/\/+$/, '')}/models`, {
      headers: { authorization: `Bearer ${cfg.apiKey}` },
      signal: AbortSignal.timeout(15_000),
    });
  } catch {
    throw new SttError('network', 'Не вдалося звʼязатися із сервісом розшифровки');
  }
  if (res.status === 401 || res.status === 403) throw why(res.status, '');
  // Списка моделей у сервиса может не быть вовсе — это не повод отказывать.
}

export async function sttTranscribe(
  cfg: SttConfig,
  file: { bytes: Buffer; mime: string; filename?: string },
  o: { fetchImpl?: typeof fetch } = {},
): Promise<string> {
  const name = sttFileName(file.mime, file.filename);
  if (!name) throw new SttError('unsupported', 'Такий формат звуку не розшифровується');
  if (file.bytes.length > STT_MAX_BYTES) throw new SttError('too_large', 'Запис завеликий для розшифровки');

  const form = new FormData();
  form.append('file', new Blob([new Uint8Array(file.bytes)], { type: file.mime.split(';')[0] }), name);
  form.append('model', cfg.model);
  /*
   * Больше ничего обязательного: ответ по умолчанию у всех таких
   * сервисов — JSON с полем text, а лишний параметр новая модель может
   * и не принять. Подсказку языка шлём только тем, кто её точно знает:
   * у gpt-transcribe она называется иначе, и без неё он определяет язык
   * сам.
   */
  if (cfg.language && !/^gpt-transcribe/i.test(cfg.model)) form.append('language', cfg.language);

  const doFetch = o.fetchImpl ?? fetch;
  let res: Response;
  try {
    res = await doFetch(`${cfg.baseUrl.replace(/\/+$/, '')}/audio/transcriptions`, {
      method: 'POST',
      headers: { authorization: `Bearer ${cfg.apiKey}` },
      body: form,
      signal: AbortSignal.timeout(90_000),
    });
  } catch {
    throw new SttError('network', 'Не вдалося звʼязатися із сервісом розшифровки');
  }
  const body = await res.text().catch(() => '');
  if (!res.ok) throw why(res.status, body);
  try {
    const text = String((JSON.parse(body) as { text?: unknown }).text ?? '').trim();
    return text.slice(0, 8000);
  } catch {
    throw new SttError('bad_response', 'Сервіс розшифровки відповів незрозуміло');
  }
}
