import { afterEach, describe, expect, it } from 'vitest';
import Fastify, { type FastifyInstance } from 'fastify';
import { registerDevices } from '../src/devices.js';

/** Регистрация телефона с приложением — настоящими запросами, с подставной базой. */
const TENANT = '11111111-1111-4111-8111-111111111111';
const USER = '22222222-2222-4222-8222-222222222222';
const TOKEN = 'AB'.repeat(32);

let app: FastifyInstance | null = null;
afterEach(async () => { await app?.close(); app = null; });

function start() {
  const queries: Array<{ sql: string; params: unknown[] }> = [];
  const pool = {
    async connect() {
      return {
        async query(sql: string, params: unknown[] = []) { queries.push({ sql, params }); return { rows: [], rowCount: 1 }; },
        release() { /* нечего */ },
      };
    },
  };
  app = Fastify();
  registerDevices(app, {
    pool: pool as never,
    requireAuth: (req) =>
      (req as { headers: { authorization?: string } }).headers.authorization === 'Bearer good'
        ? { tenantId: TENANT, userId: USER } : null,
  });
  const own = () => queries.filter((q) => /app_devices/.test(q.sql));
  return { app, own };
}

const post = (a: FastifyInstance, payload: unknown, auth = 'Bearer good') =>
  a.inject({ method: 'POST', url: '/devices', headers: { authorization: auth }, payload: payload as object });

describe('телефон с приложением', () => {
  it('токен записывается на вошедшего человека, в нижнем регистре', async () => {
    const { app: a, own } = start();
    const res = await post(a, { platform: 'ios', kind: 'voip', token: TOKEN, sandbox: true });
    expect(res.statusCode).toBe(200);
    expect(own()).toHaveLength(1);
    expect(own()[0]!.params).toEqual([TENANT, USER, 'ios', 'voip', TOKEN.toLowerCase(), true]);
    // Повторная регистрация обновляет владельца, а не плодит строки.
    expect(own()[0]!.sql).toContain('ON CONFLICT (tenant_id, platform, kind, token) DO UPDATE');
  });

  it('без входа — отказ, и в базу ничего не идёт', async () => {
    const { app: a, own } = start();
    expect((await post(a, { platform: 'ios', kind: 'voip', token: TOKEN }, 'Bearer bad')).statusCode).toBe(401);
    expect(own()).toHaveLength(0);
  });

  it('мусор вместо токена, вида или платформы не принимается', async () => {
    const { app: a, own } = start();
    for (const body of [
      { platform: 'ios', kind: 'voip', token: 'short' },
      { platform: 'ios', kind: 'voip', token: 'zz'.repeat(32) },
      { platform: 'ios', kind: 'sms', token: TOKEN },
      { platform: 'windows', kind: 'voip', token: TOKEN },
      {},
    ]) {
      expect((await post(a, body)).statusCode, JSON.stringify(body)).toBe(400);
    }
    expect(own()).toHaveLength(0);
  });

  it('песочница включается только явным true', async () => {
    const { app: a, own } = start();
    await post(a, { platform: 'ios', kind: 'alert', token: TOKEN, sandbox: 'yes' });
    expect(own()[0]!.params[5]).toBe(false);
  });

  // Чужой телефон отсюда не отключить.
  it('выход удаляет только свой токен', async () => {
    const { app: a, own } = start();
    const res = await a.inject({ method: 'DELETE', url: '/devices', headers: { authorization: 'Bearer good' }, payload: { token: TOKEN } });
    expect(res.statusCode).toBe(200);
    expect(own()[0]!.sql).toContain('user_id = $2');
    expect(own()[0]!.params).toEqual([TENANT, USER, TOKEN.toLowerCase()]);
  });
});
