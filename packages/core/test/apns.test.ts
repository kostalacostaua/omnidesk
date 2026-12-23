import { afterEach, describe, expect, it } from 'vitest';
import http2 from 'node:http2';
import { createPublicKey, generateKeyPairSync, verify } from 'node:crypto';
import type { AddressInfo } from 'node:net';
import { apnsConfigFromEnv, createApnsClient, isApnsToken } from '../src/apns.js';

/**
 * Пуши Apple проверяются на подставном сервере, который говорит на том
 * же HTTP/2: настоящий Apple отсюда недоступен, а ошибка в заголовке
 * здесь значит, что вызов на телефон не придёт вовсе.
 */
const { privateKey, publicKey } = generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
const P8 = privateKey.export({ type: 'pkcs8', format: 'pem' }).toString();
const TOKEN = 'ab'.repeat(32);

interface Seen { path: string; headers: Record<string, string>; body: string }
let server: http2.Http2Server | null = null;
afterEach(() => { server?.close(); server = null; });

async function apple(reply: (seen: Seen) => { status: number; body?: string }) {
  const seen: Seen[] = [];
  server = http2.createServer();
  server.on('stream', (stream, headers) => {
    let body = '';
    stream.on('data', (d: Buffer) => { body += d.toString('utf8'); });
    stream.on('end', () => {
      const one: Seen = { path: String(headers[':path']), headers: headers as Record<string, string>, body };
      seen.push(one);
      const r = reply(one);
      stream.respond({ ':status': r.status });
      stream.end(r.body ?? '');
    });
  });
  await new Promise<void>((res) => server!.listen(0, '127.0.0.1', res));
  const port = (server.address() as AddressInfo).port;
  const cfg = apnsConfigFromEnv({
    APNS_KEY_P8: P8, APNS_KEY_ID: 'KEY1234567', APNS_TEAM_ID: 'TEAM123456', APNS_BUNDLE_ID: 'com.rozmovio.app',
    APNS_HOST: `http://127.0.0.1:${port}`,
  })!;
  return { seen, client: createApnsClient(cfg) };
}

describe('настройки', () => {
  it('без ключа пушей нет, и это не ошибка', () => {
    expect(apnsConfigFromEnv({})).toBeNull();
    expect(apnsConfigFromEnv({ APNS_KEY_P8: P8, APNS_KEY_ID: 'K', APNS_TEAM_ID: 'T' })).toBeNull();
  });

  it('ключ читается как есть, одной строкой с \\n и в base64', () => {
    const base = { APNS_KEY_ID: 'K', APNS_TEAM_ID: 'T', APNS_BUNDLE_ID: 'b' };
    expect(apnsConfigFromEnv({ ...base, APNS_KEY_P8: P8 })?.keyP8).toBe(P8.trim());
    expect(apnsConfigFromEnv({ ...base, APNS_KEY_P8: P8.trim().replace(/\n/g, '\\n') })?.keyP8).toBe(P8.trim());
    expect(apnsConfigFromEnv({ ...base, APNS_KEY_P8: Buffer.from(P8).toString('base64') })?.keyP8).toBe(P8);
    expect(apnsConfigFromEnv({ ...base, APNS_KEY_P8: 'мусор' })).toBeNull();
  });

  // Чужой адрес увёл бы токены устройств и подпись на сторону.
  it('адрес Apple подменяется только на эту же машину', () => {
    const base = { APNS_KEY_P8: P8, APNS_KEY_ID: 'K', APNS_TEAM_ID: 'T', APNS_BUNDLE_ID: 'b' };
    expect(apnsConfigFromEnv({ ...base, APNS_HOST: 'https://evil.example' })?.host).toBeUndefined();
    expect(apnsConfigFromEnv({ ...base, APNS_HOST: 'http://127.0.0.1:9' })?.host).toBe('http://127.0.0.1:9');
  });

  it('токен устройства — только шестнадцатеричные знаки', () => {
    expect(isApnsToken(TOKEN)).toBe(true);
    expect(isApnsToken('zz'.repeat(32))).toBe(false);
    expect(isApnsToken('../../etc')).toBe(false);
  });
});

describe('отправка', () => {
  it('вызов уходит как voip: своя тема, срочно, живёт секунды', async () => {
    const { seen, client } = await apple(() => ({ status: 200 }));
    const before = Math.floor(Date.now() / 1000);
    const r = await client.send({ token: TOKEN, sandbox: true, type: 'voip', ttlSeconds: 45, payload: { callId: 'c1', name: 'Роман' } });
    client.close();
    expect(r).toEqual({ ok: true, status: 200, gone: false });
    const h = seen[0]!.headers;
    expect(seen[0]!.path).toBe('/3/device/' + TOKEN);
    expect(h['apns-push-type']).toBe('voip');
    expect(h['apns-topic']).toBe('com.rozmovio.app.voip');
    expect(h['apns-priority']).toBe('10');
    const exp = Number(h['apns-expiration']);
    expect(exp).toBeGreaterThanOrEqual(before + 44);
    expect(exp).toBeLessThanOrEqual(before + 47);
    expect(JSON.parse(seen[0]!.body)).toEqual({ callId: 'c1', name: 'Роман' });
  });

  it('подпись настоящая: Apple проверит её тем же способом', async () => {
    const { seen, client } = await apple(() => ({ status: 200 }));
    await client.send({ token: TOKEN, sandbox: false, type: 'alert', ttlSeconds: 3600, payload: { aps: { alert: 'x' } } });
    client.close();
    const jwt = String(seen[0]!.headers['authorization']).replace(/^bearer /, '');
    const [head, body, sig] = jwt.split('.') as [string, string, string];
    expect(JSON.parse(Buffer.from(head, 'base64url').toString())).toEqual({ alg: 'ES256', kid: 'KEY1234567' });
    expect(JSON.parse(Buffer.from(body, 'base64url').toString()).iss).toBe('TEAM123456');
    const ok = verify('sha256', Buffer.from(`${head}.${body}`),
      { key: createPublicKey(publicKey.export({ type: 'spki', format: 'pem' })), dsaEncoding: 'ieee-p1363' },
      Buffer.from(sig, 'base64url'));
    expect(ok).toBe(true);
  });

  it('обычное уведомление: тема приложения и метка замены', async () => {
    const { seen, client } = await apple(() => ({ status: 200 }));
    await client.send({ token: TOKEN, sandbox: false, type: 'alert', ttlSeconds: 3600, collapseId: 'call-c1', payload: { aps: {} } });
    client.close();
    expect(seen[0]!.headers['apns-topic']).toBe('com.rozmovio.app');
    expect(seen[0]!.headers['apns-collapse-id']).toBe('call-c1');
  });

  it('одна подпись и одно соединение на пачку', async () => {
    const { seen, client } = await apple(() => ({ status: 200 }));
    await Promise.all([1, 2, 3].map(() => client.send({ token: TOKEN, sandbox: true, type: 'voip', ttlSeconds: 45, payload: {} })));
    client.close();
    expect(seen).toHaveLength(3);
    expect(new Set(seen.map((s) => s.headers['authorization'])).size).toBe(1);
  });

  it('удалённое приложение и чужой токен — повод забыть токен', async () => {
    const a = await apple(() => ({ status: 410, body: JSON.stringify({ reason: 'Unregistered' }) }));
    expect(await a.client.send({ token: TOKEN, sandbox: true, type: 'voip', ttlSeconds: 45, payload: {} }))
      .toEqual({ ok: false, status: 410, reason: 'Unregistered', gone: true });
    a.client.close(); server?.close();
    const b = await apple(() => ({ status: 400, body: JSON.stringify({ reason: 'BadDeviceToken' }) }));
    expect((await b.client.send({ token: TOKEN, sandbox: true, type: 'voip', ttlSeconds: 45, payload: {} })).gone).toBe(true);
    b.client.close();
  });

  it('сбой Apple токен не стирает', async () => {
    const { client } = await apple(() => ({ status: 503, body: JSON.stringify({ reason: 'ServiceUnavailable' }) }));
    const r = await client.send({ token: TOKEN, sandbox: true, type: 'voip', ttlSeconds: 45, payload: {} });
    client.close();
    expect(r.ok).toBe(false);
    expect(r.gone).toBe(false);
  });

  it('кривой токен до Apple не доходит', async () => {
    const { seen, client } = await apple(() => ({ status: 200 }));
    const r = await client.send({ token: '../x', sandbox: true, type: 'voip', ttlSeconds: 45, payload: {} });
    client.close();
    expect(r.gone).toBe(true);
    expect(seen).toHaveLength(0);
  });
});
