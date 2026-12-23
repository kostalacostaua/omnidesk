import { afterEach, describe, expect, it } from 'vitest';
import Fastify, { type FastifyInstance } from 'fastify';
import { WebSocket } from 'ws';
import type { AddressInfo } from 'node:net';
import { TG_FRAME_BYTES, tgMicChannel } from '@omnidesk/core';
import { registerCalls } from '../src/calls.js';

/**
 * Сокет звука звонка Telegram — настоящий, не по тексту исходника.
 *
 * Поводом стала поломка, которой не было видно ни в одном тесте:
 * браузер слал первый кадр микрофона раньше, чем сервер успевал
 * проверить приветствие (до Redis и обратно), сервер принимал кадр за
 * «звук вместо приветствия» и закрывал сокет. На стенде Redis отвечал
 * мгновенно, и гонки не было; на живом сервере молчал каждый звонок.
 * Здесь Redis отвечает с задержкой — как настоящий.
 */
const TENANT = '11111111-1111-4111-8111-111111111111';
const USER = '22222222-2222-4222-8222-222222222222';
const CHANNEL = '33333333-3333-4333-8333-333333333333';
const CALL = 'tg.out.44444444-4444-4444-8444-444444444444';

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function fakes(opts: { delay: number; userId?: string; state?: string }) {
  const published: Array<{ channel: string; bytes: number }> = [];
  const redis = {
    async hgetall() {
      await sleep(opts.delay);
      return {
        id: CALL, provider: 'tg', tenantId: TENANT, channelId: CHANNEL,
        userId: opts.userId ?? USER, state: opts.state ?? 'dialing',
      };
    },
    async publish(channel: string, buf: Buffer) { published.push({ channel, bytes: buf.length }); return 1; },
    async get() { return '1'; },
    duplicate() { return { on() { /* слушать нечего */ }, async psubscribe() { return 1; }, disconnect() { /* нечего */ } }; },
  };
  const pool = {
    async connect() {
      return { async query() { return { rows: [{ ok: 1 }], rowCount: 1 }; }, release() { /* нечего */ } };
    },
  };
  const requireAuth = (req: { headers: { authorization?: string } }) =>
    req.headers.authorization === 'Bearer good' ? { tenantId: TENANT, userId: USER, role: 'owner' } : null;
  return { redis, pool, requireAuth, published };
}

let app: FastifyInstance | null = null;
afterEach(async () => { await app?.close(); app = null; });

async function start(opts: { delay: number; userId?: string; state?: string }) {
  const f = fakes(opts);
  app = Fastify();
  registerCalls(app, {
    pool: f.pool as never, masterKey: Buffer.alloc(32), requireAuth: f.requireAuth as never, redis: f.redis as never,
  });
  await app.listen({ port: 0, host: '127.0.0.1' });
  const port = (app.server.address() as AddressInfo).port;
  return { ...f, url: `ws://127.0.0.1:${port}/calls/audio` };
}

function dial(url: string) {
  const ws = new WebSocket(url);
  const got: string[] = [];
  let closed: number | null = null;
  ws.on('message', (d, bin) => { if (!bin) got.push(String(d)); });
  ws.on('close', (code) => { closed = code; });
  const opened = new Promise<void>((res, rej) => { ws.once('open', () => res()); ws.once('error', rej); });
  return { ws, got, opened, closed: () => closed };
}

describe('сокет звука звонка', () => {
  it('кадры, пришедшие во время проверки приветствия, сокет не закрывают', async () => {
    const s = await start({ delay: 120 });
    const c = dial(s.url);
    await c.opened;
    c.ws.send(JSON.stringify({ token: 'good', callId: CALL }));
    // Микрофон не ждёт: кадры идут сразу, пока сервер ещё ходит в Redis.
    for (let i = 0; i < 5; i += 1) { c.ws.send(Buffer.alloc(TG_FRAME_BYTES)); await sleep(10); }
    await sleep(250);
    expect(c.closed()).toBeNull();
    expect(c.got).toEqual(['{"ok":true}']);
    // Ранние кадры пропущены, а не опубликованы без проверки.
    expect(s.published).toHaveLength(0);

    c.ws.send(Buffer.alloc(TG_FRAME_BYTES * 2));
    await sleep(60);
    expect(s.published).toEqual([{ channel: tgMicChannel(CALL), bytes: TG_FRAME_BYTES * 2 }]);
    c.ws.close();
  });

  it('звук вместо приветствия по-прежнему закрывает сокет', async () => {
    const s = await start({ delay: 0 });
    const c = dial(s.url);
    await c.opened;
    c.ws.send(Buffer.alloc(TG_FRAME_BYTES));
    await sleep(80);
    expect(c.closed()).toBe(4002);
    expect(s.published).toHaveLength(0);
  });

  it('чужой звонок и чужой токен — отказ, и ни кадра дальше', async () => {
    const other = await start({ delay: 20, userId: '55555555-5555-4555-8555-555555555555' });
    const a = dial(other.url);
    await a.opened;
    a.ws.send(JSON.stringify({ token: 'good', callId: CALL }));
    a.ws.send(Buffer.alloc(TG_FRAME_BYTES));
    await sleep(150);
    expect(a.closed()).toBe(4003);
    expect(a.got).toEqual([]);
    expect(other.published).toHaveLength(0);
    await app?.close();

    const s = await start({ delay: 20 });
    const b = dial(s.url);
    await b.opened;
    b.ws.send(JSON.stringify({ token: 'bad', callId: CALL }));
    await sleep(150);
    expect(b.closed()).toBe(4003);
  });

  it('законченный звонок слушать нельзя', async () => {
    const s = await start({ delay: 10, state: 'ended' });
    const c = dial(s.url);
    await c.opened;
    c.ws.send(JSON.stringify({ token: 'good', callId: CALL }));
    await sleep(120);
    expect(c.closed()).toBe(4003);
  });

  it('мусор вместо кадров не публикуется', async () => {
    const s = await start({ delay: 5 });
    const c = dial(s.url);
    await c.opened;
    c.ws.send(JSON.stringify({ token: 'good', callId: CALL }));
    await sleep(80);
    c.ws.send(Buffer.alloc(TG_FRAME_BYTES + 1));
    c.ws.send(Buffer.alloc(TG_FRAME_BYTES * 11));
    c.ws.send('text');
    await sleep(60);
    expect(s.published).toHaveLength(0);
    expect(c.closed()).toBeNull();
    c.ws.close();
  });
});
