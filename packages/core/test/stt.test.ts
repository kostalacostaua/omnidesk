import { describe, expect, it } from 'vitest';
import { STT_DEFAULT, STT_PRESETS, SttError, sttCheck, sttFileName, sttProvider, sttRoot, sttTranscribe } from '../src/stt.js';

/**
 * Расшифровка голосовых: что уходит сервису и как читаются его отказы.
 */
function fake(answer: () => { status?: number; body: string }) {
  const calls: Array<{ url: string; auth: string; form: FormData | null }> = [];
  const fetchImpl = (async (url: string, init: RequestInit) => {
    calls.push({
      url,
      auth: String((init.headers as Record<string, string>)['authorization']),
      form: init.body instanceof FormData ? init.body : null,
    });
    const a = answer();
    return new Response(a.body, { status: a.status ?? 200 });
  }) as unknown as typeof fetch;
  return { calls, o: { fetchImpl } };
}

const cfg = { baseUrl: 'https://api.groq.com/openai/v1/', model: 'whisper-large-v3-turbo', apiKey: 'k-123' };
const ogg = { bytes: Buffer.from('OggS....'), mime: 'audio/ogg; codecs=opus' };

describe('запрос', () => {
  it('файл уходит под именем с понятным расширением, вместе с моделью и ключом', async () => {
    const { calls, o } = fake(() => ({ body: JSON.stringify({ text: '  Добрий день  ' }) }));
    expect(await sttTranscribe(cfg, ogg, o)).toBe('Добрий день');
    expect(calls[0]!.url).toBe('https://api.groq.com/openai/v1/audio/transcriptions');
    expect(calls[0]!.auth).toBe('Bearer k-123');
    const f = calls[0]!.form!;
    expect((f.get('file') as File).name).toBe('voice.ogg');
    expect((f.get('file') as File).type).toBe('audio/ogg');
    expect(f.get('model')).toBe('whisper-large-v3-turbo');
    expect(f.get('language')).toBeNull();
  });

  it('язык передаётся, только когда его выбрали и модель его знает', async () => {
    const { calls, o } = fake(() => ({ body: '{"text":"ok"}' }));
    await sttTranscribe({ ...cfg, language: 'uk' }, ogg, o);
    expect(calls[0]!.form!.get('language')).toBe('uk');
    // У gpt-transcribe подсказка языка называется иначе — её не шлём вовсе.
    await sttTranscribe({ ...cfg, model: 'gpt-transcribe', language: 'uk' }, ogg, o);
    expect(calls[1]!.form!.get('language')).toBeNull();
  });

  it('в запросе только файл и модель: лишнего новая модель может не принять', async () => {
    const { calls, o } = fake(() => ({ body: '{"text":"ok","languages":["uk"]}' }));
    expect(await sttTranscribe({ ...cfg, model: 'gpt-transcribe' }, ogg, o)).toBe('ok');
    expect([...calls[0]!.form!.keys()].sort()).toEqual(['file', 'model']);
  });

  it('готовые сервисы узнаются по адресу', () => {
    expect(sttProvider('https://api.groq.com/openai/v1')).toBe('groq');
    expect(sttProvider('https://api.openai.com/v1')).toBe('openai');
    expect(sttProvider('https://api.openai.com.evil.example/v1')).toBe('custom');
    expect(sttProvider('https://stt.my-company.ua/v1')).toBe('custom');
    expect(STT_PRESETS['openai']).toEqual({ baseUrl: 'https://api.openai.com/v1', model: 'gpt-transcribe' });
  });

  it('имя файла — по типу, а если типа нет, по расширению', () => {
    expect(sttFileName('audio/ogg')).toBe('voice.ogg');
    expect(sttFileName('audio/mpeg')).toBe('voice.mp3');
    expect(sttFileName('audio/mp4')).toBe('voice.m4a');
    expect(sttFileName('application/octet-stream', 'AUD-1.opus')).toBe('voice.ogg');
    expect(sttFileName('application/octet-stream', 'note.oga')).toBe('voice.ogg');
    expect(sttFileName('audio/amr')).toBe('');
    expect(sttFileName('application/pdf', 'doc.pdf')).toBe('');
  });
});

describe('отказы', () => {
  it('чужой формат и слишком большой файл не доходят до сервиса', async () => {
    const { calls, o } = fake(() => ({ body: '{}' }));
    await expect(sttTranscribe(cfg, { bytes: Buffer.from('x'), mime: 'audio/amr' }, o)).rejects.toMatchObject({ reason: 'unsupported' });
    await expect(sttTranscribe(cfg, { bytes: Buffer.alloc(21 * 1024 * 1024), mime: 'audio/ogg' }, o)).rejects.toMatchObject({ reason: 'too_large' });
    expect(calls).toHaveLength(0);
  });

  it('ответы сервиса разбираются по смыслу', async () => {
    const at = (status: number, body = '{}') => sttTranscribe(cfg, ogg, fake(() => ({ status, body })).o);
    await expect(at(401)).rejects.toMatchObject({ reason: 'bad_key' });
    await expect(at(429)).rejects.toMatchObject({ reason: 'limit' });
    await expect(at(413)).rejects.toMatchObject({ reason: 'too_large' });
    await expect(at(400, '{"error":{"message":"could not decode audio"}}')).rejects.toMatchObject({ reason: 'unsupported', message: 'could not decode audio' });
    await expect(at(500)).rejects.toMatchObject({ reason: 'refused' });
    await expect(at(200, '<html>')).rejects.toMatchObject({ reason: 'bad_response' });
    const dead = { fetchImpl: (async () => { throw new Error('x'); }) as unknown as typeof fetch };
    await expect(sttTranscribe(cfg, ogg, dead)).rejects.toBeInstanceOf(SttError);
  });

  it('проверка ключа: отказ — только на 401 и 403', async () => {
    await expect(sttCheck(cfg, fake(() => ({ status: 401, body: '' })).o)).rejects.toMatchObject({ reason: 'bad_key' });
    await expect(sttCheck(cfg, fake(() => ({ status: 404, body: '' })).o)).resolves.toBeUndefined();
    const ok = fake(() => ({ body: '{"data":[]}' }));
    await sttCheck(cfg, ok.o);
    expect(ok.calls[0]!.url).toBe('https://api.groq.com/openai/v1/models');
  });
});

describe('адрес', () => {
  it('подмена — только на свою машину', () => {
    expect(sttRoot({}, STT_DEFAULT.baseUrl)).toBe('https://api.groq.com/openai/v1');
    expect(sttRoot({ STT_API_ROOT: 'http://127.0.0.1:4082' }, STT_DEFAULT.baseUrl)).toBe('http://127.0.0.1:4082');
    expect(sttRoot({ STT_API_ROOT: 'https://evil.example' }, STT_DEFAULT.baseUrl)).toBe('https://api.groq.com/openai/v1');
  });
});
