import { afterEach, describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import Fastify, { type FastifyInstance } from 'fastify';
import { encryptJson } from '@omnidesk/core';
import { registerNovaPoshta } from '../src/novaposhta.js';

/**
 * Нова пошта: маршруты с подставной базой и подставной Новой почтой.
 *
 * Сквозной путь (ключ → посылки по телефону → накладная) проверяется
 * на стенде в браузере. Здесь — то, что нельзя сломать незаметно:
 * ключ не покидает сервер, форма проверяется до обращения к Новой
 * почте, чужой диалог не открывает чужие посылки.
 */
const TENANT = '11111111-1111-4111-8111-111111111111';
const USER = '22222222-2222-4222-8222-222222222222';
const CONV = '33333333-3333-4333-8333-333333333333';
const ACC = '55555555-5555-4555-8555-555555555555';
const REF = '66666666-6666-4666-8666-666666666666';
const KEY = randomBytes(32);
const API_KEY = 'abcdef0123456789abcdef0123456789';

let app: FastifyInstance | null = null;
afterEach(async () => { await app?.close(); app = null; });

function start(o: { found?: boolean; ready?: boolean } = {}) {
  const queries: Array<{ sql: string; params: unknown[] }> = [];
  const sender = o.ready === false ? { senderRef: REF } : { senderRef: REF, contactRef: REF, phone: '380671112233', cityRef: REF, warehouseRef: REF, cityName: 'Львів', warehouseName: '№1' };
  const account = { id: ACC, title: 'Склад', key_enc: encryptJson(KEY, TENANT, { key: API_KEY }), key_hint: '…6789', sender, last_error: null };
  const pool = {
    async connect() {
      return {
        async query(sql: string, params: unknown[] = []) {
          queries.push({ sql, params });
          if (/FROM np_accounts/.test(sql)) return { rows: [account], rowCount: 1 };
          if (/FROM conversations c/.test(sql)) {
            return o.found === false ? { rows: [], rowCount: 0 }
              : { rows: [{ contact_id: REF, phone: '+380931234567', name: 'Роман' }], rowCount: 1 };
          }
          return { rows: [], rowCount: 1 };
        },
        release() { /* нечего */ },
      };
    },
  };
  const calls: string[] = [];
  const fetchImpl = (async (_u: string, init: RequestInit) => {
    const b = JSON.parse(String(init.body)) as { modelName: string; calledMethod: string };
    calls.push(`${b.modelName}.${b.calledMethod}`);
    const data = b.modelName === 'Counterparty' ? [{ Ref: REF, ContactPerson: { data: [{ Ref: REF }] } }]
      : b.calledMethod === 'save' ? [{ IntDocNumber: '20450000000099', CostOnSite: 95 }] : [];
    return new Response(JSON.stringify({ success: true, data, errors: [] }), { status: 200 });
  }) as unknown as typeof fetch;

  app = Fastify();
  registerNovaPoshta(app, {
    pool: pool as never, masterKey: KEY, fetchImpl,
    requireAuth: (req) =>
      (req as { headers: { authorization?: string } }).headers.authorization === 'Bearer good'
        ? { tenantId: TENANT, userId: USER } : null,
  });
  return { app, queries, calls };
}

const good = { firstName: 'Роман', lastName: 'Гнатюк', phone: '+380931234567', cityRef: REF, warehouseRef: REF, weight: 1, seats: 1, declared: 500, description: 'Взуття', payer: 'Recipient', cod: 0 };
const create = (a: FastifyInstance, body: object, auth = 'Bearer good') =>
  a.inject({ method: 'POST', url: `/conversations/${CONV}/parcels`, headers: { authorization: auth }, payload: body });

describe('накладная из диалога', () => {
  it('создаётся и привязывается к клиенту диалога', async () => {
    const { app: a, calls, queries } = start();
    const res = await create(a, good);
    expect(res.statusCode).toBe(200);
    expect(res.json()).toMatchObject({ number: '20450000000099', cost: 95 });
    expect(calls).toEqual(['Counterparty.save', 'InternetDocument.save']);
    const pin = queries.find((q) => /INSERT INTO np_parcels/.test(q.sql))!;
    expect(pin.sql).toContain("'created'");
    expect(pin.params).toEqual([TENANT, REF, '20450000000099', ACC, USER]);
  });

  it('каждое поле проверяется у нас, до Новой почты', async () => {
    const { app: a, calls } = start();
    const cases: Array<[object, string]> = [
      [{ ...good, firstName: ' ' }, 'name'], [{ ...good, phone: '123' }, 'phone'],
      [{ ...good, warehouseRef: 'nope' }, 'place'], [{ ...good, weight: 0 }, 'weight'],
      [{ ...good, seats: 0 }, 'seats'], [{ ...good, declared: 0 }, 'declared'],
      [{ ...good, cod: -5 }, 'cod'], [{ ...good, description: '' }, 'description'],
    ];
    for (const [body, field] of cases) {
      expect((await create(a, body)).json()).toEqual({ error: 'bad_field', field });
    }
    expect(calls).toEqual([]);
  });

  it('без входа, в чужом диалоге и без места отправки накладная не создаётся', async () => {
    const one = start();
    expect((await create(one.app, good, 'Bearer bad')).statusCode).toBe(401);
    expect(one.calls).toEqual([]);
    await one.app.close();

    const foreign = start({ found: false });
    expect((await create(foreign.app, good)).statusCode).toBe(404);
    expect(foreign.calls).toEqual([]);
    await foreign.app.close();

    const half = start({ ready: false });
    expect((await create(half.app, good)).json()).toEqual({ error: 'sender_not_ready' });
    expect(half.calls).toEqual([]);
  });

  it('диалог берётся только из каналов, видных человеку', async () => {
    const { app: a, queries } = start();
    await a.inject({ method: 'GET', url: `/conversations/${CONV}/parcels`, headers: { authorization: 'Bearer good' } });
    const sel = queries.find((q) => /FROM conversations c/.test(q.sql))!;
    expect(sel.sql).toContain('user_channels');
    expect(sel.params).toEqual([CONV, USER]);
  });
});

describe('ключи Новой почты', () => {
  it('ключ не возвращается ни в одном ответе', async () => {
    const { app: a } = start();
    const res = await a.inject({ method: 'GET', url: '/settings/novaposhta', headers: { authorization: 'Bearer good' } });
    expect(res.body).not.toContain(API_KEY);
    expect(res.json().accounts[0]).toMatchObject({ id: ACC, title: 'Склад', keyHint: '…6789', canCreate: true });
  });

  it('строка, не похожая на ключ, до Новой почты не доходит', async () => {
    const { app: a, calls } = start();
    for (const apiKey of ['', 'short', 'x'.repeat(80), 'has space here 0123456789abcdef']) {
      const res = await a.inject({ method: 'POST', url: '/settings/novaposhta', headers: { authorization: 'Bearer good' }, payload: { apiKey } });
      expect(res.json()).toEqual({ error: 'bad_key' });
    }
    expect(calls).toEqual([]);
  });
});

describe('Нова пошта в остальном коде', () => {
  const read = (p: string) => readFileSync(new URL(p, import.meta.url), 'utf8');

  it('миграция только добавляет, обе таблицы закрыты правилом компании', () => {
    const sql = read('../../../infra/postgres/migrations/058-novaposhta.sql');
    expect(sql).toContain("SELECT apply_tenant_rls('np_accounts');");
    expect(sql).toContain("SELECT apply_tenant_rls('np_parcels');");
    expect(sql).not.toMatch(/DROP |ALTER TABLE|DELETE FROM|TRUNCATE/);
  });

  it('в кабинете номер накладной кладётся в поле ответа, а не отправляется', () => {
    const ui = read('../src/ui.ts');
    const at = ui.indexOf('function npSay(number){');
    expect(at).toBeGreaterThan(0);
    const body = ui.slice(at, at + 400);
    expect(body).toContain("ta.value = ta.value ? ta.value + ' ' + line : line;");
    expect(body).not.toContain('send(');
  });
});

/** Заказы клиента из CRM в карточке. Живые ответы Zoho и Битрикса здесь не проверяются. */
describe('заказы клиента из CRM', () => {
  const read = (p: string) => readFileSync(new URL(p, import.meta.url), 'utf8');

  it('Zoho: читается модуль из настроек заказа, пустой ответ — пустой список', () => {
    const crm = read('../src/crm.ts');
    const at = crm.indexOf("'/conversations/:id/orders'");
    expect(at).toBeGreaterThan(0);
    const body = crm.slice(at, at + 3200);
    expect(body).toContain("channelScope('c.channel_id', '$2')");
    expect(body).toContain("conv.crm_module !== 'Contacts'");
    expect(body).toContain('if (res.status === 204) return { orders: [], module };');
    expect(body).toContain("deals ? 'Potentials' : 'SalesOrders'");
  });

  it('Битрикс: фильтр по тому, чем клиент заведён в портале', () => {
    const bx = read('../src/bitrix.ts');
    const at = bx.indexOf("'/conversations/:id/bitrix-orders'");
    expect(at).toBeGreaterThan(0);
    const body = bx.slice(at, at + 2600);
    expect(body).toContain("ct.crm_kind = 'bitrix24'");
    expect(body).toContain("conv.crm_module === 'lead' ? 'LEAD_ID'");
    expect(body).toContain("'crm.deal.list'");
  });

  it('список в кабинете привязан к диалогу и обновляется после нового заказа', () => {
    const ui = read('../src/ui.ts');
    expect(ui).toContain("if (current === conv){ ORDL.data = d; ordListPaint() }");
    expect(ui.split('ordListLoad(true);').length - 1).toBeGreaterThanOrEqual(1);
  });
});
