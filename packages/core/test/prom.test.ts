import { describe, expect, it } from 'vitest';
import {
  PromError,
  normalizeProm,
  promCheck,
  promDate,
  promHistory,
  promRoot,
  promSend,
  promTime,
} from '../src/prom.js';

/**
 * Клиент чата Prom.ua.
 *
 * Проверяется отбор: в истории чата вперемешку лежат реплики
 * покупателя, наши ответы и служебные сообщения площадки — входящим
 * должно стать только первое.
 */
interface Call { url: string; method: string; auth: string; body: Record<string, unknown> | null }

function fake(answer: (c: Call) => { status?: number; body: unknown }) {
  const calls: Call[] = [];
  const fetchImpl = (async (url: string, init: RequestInit) => {
    const c: Call = {
      url, method: String(init.method),
      auth: String((init.headers as Record<string, string>)['authorization']),
      body: init.body ? (JSON.parse(String(init.body)) as Record<string, unknown>) : null,
    };
    calls.push(c);
    const a = answer(c);
    return new Response(typeof a.body === 'string' ? a.body : JSON.stringify(a.body), { status: a.status ?? 200 });
  }) as unknown as typeof fetch;
  return { calls, o: { fetchImpl } };
}

describe('история чата', () => {
  const rows = [
    { id: 1, room_ident: '5_42_buyer', body: ' Є в наявності? ', date_sent: '2026-12-24T10:00:00', type: 'message', is_sender: false, user_name: 'Ірина', user_phone: '+380 67 111 22 33' },
    { id: 2, room_ident: '5_42_buyer', body: 'Так', date_sent: '2026-12-24T10:01:00', type: 'message', is_sender: true },
    { id: 3, room_ident: '5_42_buyer', body: null, type: 'context', context_item_type: 'order', context_item_id: 77, is_sender: false },
    { id: 4, room_ident: '5_42_buyer', body: 'службове', type: 'system' },
    { id: 5, room_ident: '5_42_buyer', body: null, type: 'attachment', attachments: [{ attachment_name: 'a.pdf' }], is_sender: false },
    { id: 6, room_ident: '5_42_buyer', body: null, type: 'message', is_sender: false },
    { room_ident: '5_42_buyer', body: 'без номера' },
  ];

  it('запрос — по времени в UTC, от старых, с токеном', async () => {
    const { calls, o } = fake(() => ({ body: { status: 'ok', data: { messages: rows } } }));
    const got = await promHistory('tok', new Date('2026-12-24T09:00:00Z'), 100, o);
    const u = new URL(calls[0]!.url);
    expect(u.origin + u.pathname).toBe('https://my.prom.ua/api/v1/chat/messages_history');
    expect(Object.fromEntries(u.searchParams)).toEqual({ date_from: '2026-12-24T09:00:00', sort: 'asc', limit: '100', offset: '100', project: 'all' });
    expect(calls[0]!.auth).toBe('Bearer tok');
    expect(got.count).toBe(7);
  });

  it('остаются реплики, заказ и файл; служебное, пустое и без номера — нет', async () => {
    const { o } = fake(() => ({ body: { status: 'ok', data: { messages: rows } } }));
    const { messages } = await promHistory('tok', new Date(), 0, o);
    expect(messages.map((m) => [m.id, m.text, m.incoming])).toEqual([
      ['pr:1', 'Є в наявності?', true], ['pr:2', 'Так', false],
      ['pr:3', '[Замовлення № 77]', true], ['pr:5', '[файл: a.pdf]', true],
    ]);
  });

  it('в общий вид идёт только входящее; телефон приводится к обычной записи', async () => {
    const { o } = fake(() => ({ body: { status: 'ok', data: { messages: rows } } }));
    const { messages } = await promHistory('tok', new Date(), 0, o);
    const ctx = { tenantId: 't', channelId: 'c' };
    expect(normalizeProm(messages[1]!, ctx)).toBeNull();
    const m = normalizeProm(messages[0]!, ctx)!;
    expect(m).toMatchObject({ channelType: 'prom', peerId: '5_42_buyer', externalId: 'pr:1', peerProfile: { name: 'Ірина', phone: '+380671112233' } });
    expect(m.sentAt.toISOString()).toBe('2026-12-24T10:00:00.000Z');
    expect(normalizeProm(messages[2]!, ctx)!.content).toMatchObject({ text: '[Замовлення № 77]', rozetka: { subject: 'Замовлення № 77' } });
  });
});

describe('отказы, проверка, ответ', () => {
  it('401 — токен, 403 — нет доступа к чату, остальное — отказ словами Prom', async () => {
    const a = fake(() => ({ status: 401, body: { error: 'Not authenticated' } }));
    await expect(promCheck('t', a.o)).rejects.toMatchObject({ reason: 'bad_token' });
    const b = fake(() => ({ status: 403, body: {} }));
    await expect(promCheck('t', b.o)).rejects.toMatchObject({ reason: 'no_access' });
    const c = fake(() => ({ body: { status: 'error', message: 'Chat is disabled' } }));
    await expect(promSend('t', 'r', 'x', c.o)).rejects.toMatchObject({ reason: 'refused', message: 'Chat is disabled' });
    const d = fake(() => ({ body: '<html>' }));
    await expect(promCheck('t', d.o)).rejects.toMatchObject({ reason: 'bad_response' });
    const dead = { fetchImpl: (async () => { throw new Error('x'); }) as unknown as typeof fetch };
    await expect(promCheck('t', dead)).rejects.toBeInstanceOf(PromError);
  });

  it('компания берётся из имени комнаты; без комнат — отпечаток токена, не сам токен', async () => {
    const a = fake(() => ({ body: { status: 'ok', data: { rooms: [{ ident: '10232_5343_buyer' }] } } }));
    expect(await promCheck('tok', a.o)).toEqual({ company: '5343' });
    const b = fake(() => ({ body: { status: 'ok', data: { rooms: [] } } }));
    const got = await promCheck('secret-token-value', b.o);
    expect(got.company).toMatch(/^t[0-9a-f]{16}$/);
    expect(got.company).not.toContain('secret');
  });

  it('ответ уходит в комнату; номер читается из обоих мест ответа', async () => {
    const a = fake(() => ({ body: { status: 'ok', data: { message_id: 321 } } }));
    expect(await promSend('tok', '5_42_buyer', 'Привіт', a.o)).toBe('pr:321');
    expect(a.calls[0]).toMatchObject({ method: 'POST', body: { room_ident: '5_42_buyer', body: 'Привіт' } });
    const b = fake(() => ({ body: { status: 'ok', message_id: 322 } }));
    expect(await promSend('tok', 'r', 'x', b.o)).toBe('pr:322');
    const c = fake(() => ({ body: { status: 'ok' } }));
    await expect(promSend('tok', 'r', 'x', c.o)).rejects.toMatchObject({ reason: 'bad_response' });
    const long = fake(() => ({ body: { status: 'ok', message_id: 1 } }));
    await promSend('tok', 'r', 'я'.repeat(2500), long.o);
    expect(String(long.calls[0]!.body!['body'])).toHaveLength(2000);
  });

  it('время и адрес', () => {
    expect(promDate(new Date('2026-12-24T09:00:00.123Z'))).toBe('2026-12-24T09:00:00');
    expect(promTime('2026-12-24T10:00:00').toISOString()).toBe('2026-12-24T10:00:00.000Z');
    expect(promTime('2026-12-24T12:00:00+02:00').toISOString()).toBe('2026-12-24T10:00:00.000Z');
    expect(promRoot({})).toBe('https://my.prom.ua/api/v1');
    expect(promRoot({ PROM_API_ROOT: 'http://localhost:4060' })).toBe('http://localhost:4060');
    expect(promRoot({ PROM_API_ROOT: 'https://evil.example' })).toBe('https://my.prom.ua/api/v1');
  });
});
