import { afterEach, describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import Fastify, { type FastifyInstance } from 'fastify';
import { encryptJson } from '@omnidesk/core';
import { registerSms } from '../src/sms.js';

/**
 * SMS клиенту: настоящие запросы к маршрутам, подставная база и
 * подставной TurboSMS.
 *
 * Что здесь нельзя сломать незаметно: SMS платное и уходит человеку на
 * телефон. Поэтому проверяется порядок (сначала след в ленте, потом
 * отправка), отказы до обращения к TurboSMS и то, что токен ни в каком
 * ответе не возвращается.
 */
const TENANT = '11111111-1111-4111-8111-111111111111';
const USER = '22222222-2222-4222-8222-222222222222';
const CONV = '33333333-3333-4333-8333-333333333333';
const ROW = '44444444-4444-4444-8444-444444444444';
const KEY = randomBytes(32);
const TOKEN = 'secret-token-abcd';

let app: FastifyInstance | null = null;
afterEach(async () => { await app?.close(); app = null; });

interface Opts { connected?: boolean; phone?: string | null; found?: boolean; reply?: unknown }

function start(o: Opts = {}) {
  const log: string[] = [];
  const queries: Array<{ sql: string; params: unknown[] }> = [];
  const settings = o.connected === false ? [] : [{
    token_enc: encryptJson(KEY, TENANT, { token: TOKEN }), token_hint: '…abcd', sender: 'Shop', last_error: null,
  }];
  const pool = {
    async connect() {
      return {
        async query(sql: string, params: unknown[] = []) {
          queries.push({ sql, params });
          if (/FROM sms_settings/.test(sql)) return { rows: settings, rowCount: settings.length };
          if (/SELECT ct\.phone_e164/.test(sql)) {
            return o.found === false ? { rows: [], rowCount: 0 } : { rows: [{ phone: o.phone === undefined ? '+380671234567' : o.phone }], rowCount: 1 };
          }
          if (/INSERT INTO messages/.test(sql)) { log.push('insert'); return { rows: [{ id: ROW }], rowCount: 1 }; }
          if (/UPDATE messages/.test(sql)) { log.push('update:' + (/'sent'/.test(sql) ? 'sent' : 'failed')); return { rows: [], rowCount: 1 }; }
          return { rows: [], rowCount: 1 };
        },
        release() { /* нечего */ },
      };
    },
  };
  const calls: Array<{ url: string; body: Record<string, unknown> }> = [];
  const fetchImpl = (async (url: string, init: RequestInit) => {
    calls.push({ url, body: JSON.parse(String(init.body)) as Record<string, unknown> });
    log.push('turbosms');
    return new Response(JSON.stringify(o.reply ?? {
      response_code: 0, response_status: 'OK',
      response_result: [{ phone: '380671234567', response_code: 0, message_id: 'ts-1', response_status: 'OK' }],
    }), { status: 200 });
  }) as unknown as typeof fetch;

  app = Fastify();
  registerSms(app, {
    pool: pool as never,
    masterKey: KEY,
    fetchImpl,
    requireAuth: (req) =>
      (req as { headers: { authorization?: string } }).headers.authorization === 'Bearer good'
        ? { tenantId: TENANT, userId: USER } : null,
  });
  return { app, log, queries, calls };
}

const send = (a: FastifyInstance, text: unknown, auth = 'Bearer good') =>
  a.inject({ method: 'POST', url: `/conversations/${CONV}/sms`, headers: { authorization: auth }, payload: { text } as object });

describe('отправка SMS из диалога', () => {
  it('сначала след в ленте, потом TurboSMS, потом отметка «отправлено»', async () => {
    const { app: a, log, calls, queries } = start();
    const res = await send(a, 'Ваше замовлення готове');
    expect(res.statusCode).toBe(200);
    expect(res.json()).toMatchObject({ id: ROW, status: 'sent', parts: 1 });
    expect(log).toEqual(['insert', 'turbosms', 'update:sent']);

    const ins = queries.find((q) => /INSERT INTO messages/.test(q.sql))!;
    // Свой вид записи: запросы «переписки» её не заденут, очередь канала — тоже.
    expect(ins.sql).toContain("'pending', 'sms'");
    expect(ins.params).toEqual([CONV, USER, 'Ваше замовлення готове', '380671234567', 'Shop', 1]);

    expect(calls[0]!.body).toEqual({
      recipients: ['380671234567'], sms: { sender: 'Shop', text: 'Ваше замовлення готове' }, sequence_id: ROW,
    });
    const upd = queries.find((q) => /UPDATE messages SET status = 'sent'/.test(q.sql))!;
    expect(upd.params).toEqual([ROW, 'tsms:ts-1']);
  });

  it('диалог берётся только из тех каналов, что видны человеку', async () => {
    const { app: a, queries } = start();
    await send(a, 'x');
    const sel = queries.find((q) => /SELECT ct\.phone_e164/.test(q.sql))!;
    expect(sel.sql).toContain('user_channels');
    expect(sel.params).toEqual([CONV, USER]);
  });

  it('отказ TurboSMS остаётся в ленте с причиной, и SMS не считается ушедшим', async () => {
    const { app: a, log, queries } = start({ reply: { response_code: 203, response_status: 'REQUIRED_BALANCE', response_result: null } });
    const res = await send(a, 'x');
    // Отказ по существу — не сбой сервера.
    expect(res.statusCode).toBe(422);
    expect(res.json()).toMatchObject({ error: 'sms_failed', id: ROW });
    expect(String(res.json().detail)).toContain('недостатньо коштів');
    expect(log).toEqual(['insert', 'turbosms', 'update:failed']);
    // Пополнить счёт может не тот, кто отправлял: причина видна и в настройках.
    expect(queries.some((q) => /UPDATE sms_settings SET last_error/.test(q.sql))).toBe(true);
  });

  it('без входа, без текста и с длинным текстом до TurboSMS дело не доходит', async () => {
    const { app: a, log } = start();
    expect((await send(a, 'x', 'Bearer bad')).statusCode).toBe(401);
    expect((await send(a, '   ')).json()).toEqual({ error: 'empty_text' });
    expect((await send(a, 'я'.repeat(662))).json()).toEqual({ error: 'text_too_long', limit: 661 });
    expect(log).toEqual([]);
  });

  it('не подключено, нет телефона, чужой диалог — отказ без записи и без отправки', async () => {
    const off = start({ connected: false });
    expect((await send(off.app, 'x')).json()).toEqual({ error: 'not_connected' });
    expect(off.log).toEqual([]);
    await off.app.close();

    const nophone = start({ phone: null });
    const r1 = await send(nophone.app, 'x');
    expect(r1.statusCode).toBe(400);
    expect(r1.json()).toEqual({ error: 'no_phone' });
    expect(nophone.log).toEqual([]);
    await nophone.app.close();

    const foreign = start({ found: false });
    expect((await send(foreign.app, 'x')).statusCode).toBe(404);
    expect(foreign.log).toEqual([]);
  });
});

describe('потолок отправки', () => {
  it('тридцать первое SMS за минуту не уходит и следа не оставляет', async () => {
    const { app: a, log } = start();
    for (let i = 0; i < 30; i++) expect((await send(a, 'x')).statusCode).toBe(200);
    const res = await send(a, 'x');
    expect(res.statusCode).toBe(429);
    expect(res.json()).toEqual({ error: 'too_many' });
    expect(log.filter((l) => l === 'turbosms')).toHaveLength(30);
    expect(log.filter((l) => l === 'insert')).toHaveLength(30);
  });
});

describe('подключение TurboSMS', () => {
  it('токен не возвращается ни в одном ответе', async () => {
    const { app: a } = start();
    const view = await a.inject({ method: 'GET', url: '/settings/sms', headers: { authorization: 'Bearer good' } });
    expect(view.json()).toEqual({ connected: true, provider: 'turbosms', sender: 'Shop', keyHint: '…abcd', lastError: null });
    expect(view.body).not.toContain(TOKEN);
  });

  it('новый токен проверяется до сохранения; чужой не записывается', async () => {
    const { app: a, queries } = start({ connected: false, reply: { response_code: 301, response_status: 'INVALID_TOKEN', response_result: null } });
    const res = await a.inject({ method: 'PUT', url: '/settings/sms', headers: { authorization: 'Bearer good' }, payload: { token: 'nope', sender: 'Shop' } });
    expect(res.statusCode).toBe(400);
    expect(res.json().error).toBe('check_failed');
    expect(queries.some((q) => /INSERT INTO sms_settings/.test(q.sql))).toBe(false);
  });

  it('сохранённый токен лежит зашифрованным', async () => {
    const { app: a, queries } = start({ connected: false, reply: { response_code: 0, response_status: 'OK', response_result: { balance: 10 } } });
    const res = await a.inject({ method: 'PUT', url: '/settings/sms', headers: { authorization: 'Bearer good' }, payload: { token: TOKEN, sender: 'Shop' } });
    expect(res.statusCode).toBe(200);
    const ins = queries.find((q) => /INSERT INTO sms_settings/.test(q.sql))!;
    expect(Buffer.isBuffer(ins.params[1])).toBe(true);
    expect((ins.params[1] as Buffer).toString('latin1')).not.toContain(TOKEN);
    expect(ins.params.slice(2)).toEqual(['…abcd', 'Shop']);
  });

  it('имя отправителя с пробелами по краям, кириллицей или пустое не принимается', async () => {
    const { app: a } = start();
    for (const sender of ['', 'Я', 'Магазин', 'a', 'x'.repeat(26), 'bad!name']) {
      const res = await a.inject({ method: 'PUT', url: '/settings/sms', headers: { authorization: 'Bearer good' }, payload: { sender } });
      expect(res.json()).toEqual({ error: 'bad_sender' });
    }
  });
});

/** Правила вокруг, которые не должны тихо исчезнуть. */
describe('SMS в остальном коде', () => {
  const read = (p: string) => readFileSync(new URL(p, import.meta.url), 'utf8');

  it('отправленное SMS — ответ клиенту: в очереди «ждущих» он больше не стоит', () => {
    expect(read('../src/inbox.ts')).toContain("OR (o.kind = 'sms' AND o.status <> 'failed')");
  });

  it('статус доставки спрашивается, когда ленту читают', () => {
    const main = read('../src/main.ts');
    expect(main).toContain("m.kind === 'sms' && (m.status === 'sent' || m.status === 'pending')");
    expect(main).toContain('sms.refresh(auth.tenantId, req.params.id)');
  });

  it('миграция только добавляет, и новый вид записи разрешён', () => {
    const sql = read('../../../infra/postgres/migrations/057-sms.sql');
    expect(sql).toContain("CHECK (kind IN ('message','note','call','sms'))");
    expect(sql).toContain("SELECT apply_tenant_rls('sms_settings');");
    expect(sql).not.toMatch(/DROP TABLE|DROP COLUMN|DELETE FROM|TRUNCATE/);
  });

  it('в кабинете режим SMS не подчиняется окну ответа и не даёт файлов', () => {
    const ui = read('../src/ui.ts');
    expect(ui).toContain('if (!w.open && !smsMode){');
    expect(ui).toContain('var plain = noteMode || smsMode;');
    expect(ui).toContain('if (smsMode) return sendSms(text);');
  });
});
