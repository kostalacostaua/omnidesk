import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  bitrixAttachRecording,
  normalizeRecording,
  pipedriveAttachRecording,
  recordingComment,
  recordingFileName,
  zohoAttachRecording,
} from '../src/call-recording.js';
import { CrmError } from '../src/crm-simple.js';
import { createStorage } from '../src/storage.js';

const webm = Buffer.from(
  readFileSync(new URL('./fixtures/voice-chromium.webm.b64', import.meta.url), 'utf8').trim(),
  'base64',
);
const file = { name: 'rozmovio-call.ogg', body: Buffer.from('OggS-test'), mime: 'audio/ogg' };

type Call = { url: string; init: { method?: string; headers?: Record<string, string>; body?: FormData } };
function fake(reply: (c: Call) => { status?: number; body: unknown }) {
  const calls: Call[] = [];
  const fetchImpl = async (url: string, init?: Record<string, unknown>) => {
    const c = { url, init: (init ?? {}) as Call['init'] };
    calls.push(c);
    const r = reply(c);
    const status = r.status ?? 200;
    return { ok: status < 300, status, json: async () => r.body, text: async () => JSON.stringify(r.body) };
  };
  return { calls, fetchImpl };
}

describe('файл записи', () => {
  it('WebM от Chrome перекладывается в Ogg без перекодирования, длительность известна', () => {
    const out = normalizeRecording(webm, 'audio/webm;codecs=opus');
    expect(out?.mime).toBe('audio/ogg');
    expect(out?.ext).toBe('ogg');
    expect(out?.body.subarray(0, 4).toString('latin1')).toBe('OggS');
    expect(out?.seconds).toBeGreaterThan(1);
  });

  it('то, что переложить не вышло, остаётся как есть: запись важнее обёртки', () => {
    const junk = Buffer.from('not a webm at all, but still a recording');
    expect(normalizeRecording(junk, 'audio/webm')).toEqual({ body: junk, mime: 'audio/webm', ext: 'webm', seconds: null });
  });

  it('Ogg и MP4 принимаются, остальное — нет', () => {
    expect(normalizeRecording(Buffer.from('x'), 'audio/ogg; codecs=opus')?.ext).toBe('ogg');
    expect(normalizeRecording(Buffer.from('x'), 'audio/mp4')?.ext).toBe('m4a');
    expect(normalizeRecording(Buffer.from('x'), 'video/mp4')).toBeNull();
    expect(normalizeRecording(Buffer.from('x'), 'application/json')).toBeNull();
    expect(normalizeRecording(Buffer.from('x'), '')).toBeNull();
  });

  it('имя — латиницей, с датой и каналом', () => {
    const at = new Date('2026-12-29T14:05:00Z');
    expect(recordingFileName(at, 'whatsapp', 'ogg')).toBe('rozmovio-call-2026-12-29-1405utc-whatsapp.ogg');
    expect(recordingFileName(at, 'telegram_user', 'm4a')).toBe('rozmovio-call-2026-12-29-1405utc-telegram.m4a');
    expect(recordingFileName(at, 'viber', '../x')).toBe('rozmovio-call-2026-12-29-1405utc-call.x');
  });

  it('подпись говорит, что это, сколько длилось и кто говорил', () => {
    const text = recordingComment({ direction: 'in', channel: 'WhatsApp', seconds: 185, operator: 'Олена' });
    expect(text).toContain('вхідний');
    expect(text).toContain('Тривалість 3:05');
    expect(text).toContain('Оператор: Олена');
    expect(recordingComment({ direction: 'out', channel: 'Telegram', seconds: 5 })).not.toContain('Оператор');
  });
});

describe('запись в Zoho CRM', () => {
  it('уходит вложением в карточку и возвращает его номер', async () => {
    const { calls, fetchImpl } = fake(() => ({ body: { data: [{ code: 'SUCCESS', details: { id: '4150868000005277036' } }] } }));
    const id = await zohoAttachRecording('https://www.zohoapis.eu', 'tok', 'Leads', '1025042000008928009', file, { fetchImpl });
    expect(id).toBe('4150868000005277036');
    expect(calls[0]!.url).toBe('https://www.zohoapis.eu/crm/v6/Leads/1025042000008928009/Attachments');
    expect(calls[0]!.init.headers?.['authorization']).toBe('Zoho-oauthtoken tok');
    const sent = calls[0]!.init.body!.get('file') as File;
    expect(sent.name).toBe('rozmovio-call.ogg');
    expect(sent.type).toBe('audio/ogg');
  });

  it('нехватка прав названа своим кодом — по нему кабинет просит войти заново', async () => {
    const { fetchImpl } = fake(() => ({ status: 401, body: { code: 'OAUTH_SCOPE_MISMATCH', message: 'invalid oauth scope' } }));
    const err = await zohoAttachRecording('https://z', 'tok', 'Contacts', '123456', file, { fetchImpl }).catch((e) => e);
    expect(err).toBeInstanceOf(CrmError);
    expect((err as CrmError).code).toBe('scope');
  });

  it('истёкший доступ и отказ по существу различаются', async () => {
    const a = fake(() => ({ status: 401, body: { code: 'INVALID_TOKEN' } }));
    expect(((await zohoAttachRecording('https://z', 't', 'Leads', '123456', file, { fetchImpl: a.fetchImpl }).catch((e) => e)) as CrmError).code).toBe('expired_token');
    const b = fake(() => ({ status: 400, body: { data: [{ code: 'INVALID_DATA', message: 'the id given seems to be invalid' }] } }));
    const err = (await zohoAttachRecording('https://z', 't', 'Leads', '123456', file, { fetchImpl: b.fetchImpl }).catch((e) => e)) as CrmError;
    expect(err.code).toBe('refused');
    expect(err.message).toContain('seems to be invalid');
  });

  it('чужой модуль или номер записи до сети не доходят', async () => {
    const { calls, fetchImpl } = fake(() => ({ body: {} }));
    await expect(zohoAttachRecording('https://z', 't', 'Leads/../x', '123456', file, { fetchImpl })).rejects.toBeInstanceOf(CrmError);
    await expect(zohoAttachRecording('https://z', 't', 'Leads', '12/34', file, { fetchImpl })).rejects.toBeInstanceOf(CrmError);
    expect(calls).toHaveLength(0);
  });
});

describe('запись в Битрикс24 и Pipedrive', () => {
  it('Битрикс: комментарий с файлом в ленте лида', async () => {
    const seen: Array<{ method: string; params: Record<string, unknown> }> = [];
    const call = async (method: string, params: Record<string, unknown>) => { seen.push({ method, params }); return 999; };
    expect(await bitrixAttachRecording(call, 'lead', '5501', 'Запис розмови', file)).toBe('999');
    expect(seen[0]!.method).toBe('crm.timeline.comment.add');
    const f = seen[0]!.params['fields'] as { ENTITY_ID: number; ENTITY_TYPE: string; COMMENT: string; FILES: string[][] };
    expect(f.ENTITY_ID).toBe(5501);
    expect(f.ENTITY_TYPE).toBe('lead');
    expect(f.FILES[0]![0]).toBe('rozmovio-call.ogg');
    expect(Buffer.from(f.FILES[0]![1]!, 'base64').toString()).toBe('OggS-test');
    await expect(bitrixAttachRecording(call, 'invoice', '1', 'x', file)).rejects.toBeInstanceOf(CrmError);
  });

  it('Pipedrive: файл в карточку человека', async () => {
    const { calls, fetchImpl } = fake(() => ({ body: { success: true, data: { id: 77 } } }));
    expect(await pipedriveAttachRecording('acme.pipedrive.com', 'key', '42', file, { fetchImpl })).toBe('77');
    expect(calls[0]!.url).toBe('https://acme.pipedrive.com/api/v1/files');
    expect(calls[0]!.init.headers?.['x-api-token']).toBe('key');
    expect(calls[0]!.init.body!.get('person_id')).toBe('42');
    const bad = fake(() => ({ status: 401, body: {} }));
    expect(((await pipedriveAttachRecording('acme.pipedrive.com', 'key', '42', file, { fetchImpl: bad.fetchImpl }).catch((e) => e)) as CrmError).code).toBe('bad_key');
  });
});

describe('удаление из хранилища', () => {
  it('файл удаляется, повторное удаление — не ошибка', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'rec-'));
    const storage = createStorage({ STORAGE_DRIVER: 'local', STORAGE_LOCAL_PATH: dir } as NodeJS.ProcessEnv);
    await storage.put('calls/t/one.ogg', Buffer.from('abc'), 'audio/ogg');
    expect((await storage.get('calls/t/one.ogg'))?.body.toString()).toBe('abc');
    await storage.delete('calls/t/one.ogg');
    expect(await storage.get('calls/t/one.ogg')).toBeNull();
    await expect(storage.delete('calls/t/one.ogg')).resolves.toBeUndefined();
    await expect(storage.delete('../../etc/passwd')).rejects.toThrow();
  });
});
