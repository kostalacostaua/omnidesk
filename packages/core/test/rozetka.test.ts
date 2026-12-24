import { describe, expect, it } from 'vitest';
import {
  RozetkaError,
  normalizeRozetka,
  rozetkaChats,
  rozetkaLogin,
  rozetkaRoot,
  rozetkaSend,
  rozetkaTime,
} from '../src/rozetka.js';

/**
 * Клиент Rozetka.
 *
 * Три вещи, на которых держится канал: вход паролем (и то, что пароль
 * никуда, кроме Rozetka, не уходит), различение «токен устарел» и
 * «логин неверный» — на первое входим заново, на второе нет, — и
 * отбор сообщений покупателя из чата, где вперемешку лежат наши
 * ответы и заблокированное модерацией.
 */
interface Call { url: string; method: string; auth: string | undefined; body: Record<string, unknown> | null }

function fake(answer: (c: Call) => unknown) {
  const calls: Call[] = [];
  const fetchImpl = (async (url: string, init: RequestInit) => {
    const c: Call = {
      url, method: String(init.method),
      auth: (init.headers as Record<string, string>)['authorization'],
      body: init.body ? (JSON.parse(String(init.body)) as Record<string, unknown>) : null,
    };
    calls.push(c);
    return new Response(JSON.stringify(answer(c)), { status: 200 });
  }) as unknown as typeof fetch;
  return { calls, o: { fetchImpl } };
}
const ok = (content: unknown) => ({ success: true, content });
const no = (code: number, message: string) => ({ success: false, errors: { code, message } });

describe('вход', () => {
  it('пароль уходит в base64, токен и магазин возвращаются', async () => {
    const { calls, o } = fake(() => ok({ access_token: 'T', market: { id: 1086, title: 'Маркет' } }));
    const s = await rozetkaLogin({ username: 'm1', password: 'пароль-1' }, o);
    expect(s).toEqual({ token: 'T', market: 'Маркет', marketId: '1086' });
    expect(calls[0]!.url).toBe('https://api-seller.rozetka.com.ua/sites');
    expect(calls[0]!.auth).toBeUndefined();
    expect(calls[0]!.body).toEqual({ username: 'm1', password: Buffer.from('пароль-1', 'utf8').toString('base64') });
  });

  it('неверный логин и устаревший токен — разные отказы', async () => {
    const bad = fake(() => no(1004, 'incorrect_username_password'));
    await expect(rozetkaLogin({ username: 'm', password: 'x' }, bad.o)).rejects.toMatchObject({ reason: 'bad_login' });
    for (const code of [1018, 1020, 5401, 6001]) {
      const old = fake(() => no(code, 'x'));
      await expect(rozetkaChats('tok', 'orders', 1, old.o)).rejects.toMatchObject({ reason: 'token' });
    }
    const other = fake(() => no(1010, 'access_denied'));
    await expect(rozetkaChats('tok', 'orders', 1, other.o)).rejects.toMatchObject({ reason: 'refused', code: 1010 });
    const dead = { fetchImpl: (async () => { throw new Error('x'); }) as unknown as typeof fetch };
    await expect(rozetkaChats('tok', 'orders', 1, dead)).rejects.toBeInstanceOf(RozetkaError);
  });

  it('адрес API подменяется только на свою машину', () => {
    expect(rozetkaRoot({})).toBe('https://api-seller.rozetka.com.ua');
    expect(rozetkaRoot({ ROZETKA_API_ROOT: 'http://127.0.0.1:4050/' })).toBe('http://127.0.0.1:4050');
    expect(rozetkaRoot({ ROZETKA_API_ROOT: 'https://evil.example' })).toBe('https://api-seller.rozetka.com.ua');
  });
});

describe('чаты', () => {
  const chat = {
    id: 205506, updated: '2026-12-24 20:00:00', subject: 'Замовлення № 1', user: { id: 7, contact_fio: ' Дмитро ' },
    user_id: 7, order_id: 1, type: 0,
    messages: [
      { chat_id: 205506, body: 'Коли відправите?', created: '2026-12-24 19:50:00', sender: 3, seller_id: null, files: [], status: 0 },
      { id: 55, chat_id: 205506, body: 'Сьогодні', created: '2026-12-24 19:55:00', sender: 2, seller_id: 39, status: 0 },
      { chat_id: 205506, body: 'спам', created: '2026-12-24 19:56:00', sender: 3, status: 2 },
      { chat_id: 205506, body: '', created: '2026-12-24 19:57:00', sender: 3, files: [{ name: 'a.png' }], status: 0 },
      { chat_id: 205506, body: '  ', created: '2026-12-24 19:58:00', sender: 3, files: [], status: 0 },
    ],
  };

  it('запрос — нужный вид чатов, со всеми сообщениями, от свежих', async () => {
    const { calls, o } = fake(() => ok({ chats: [chat], _meta: { pageCount: 3 } }));
    const got = await rozetkaChats('tok', 'items', 2, o);
    const u = new URL(calls[0]!.url);
    expect(u.pathname).toBe('/messages/search');
    expect(Object.fromEntries(u.searchParams)).toEqual({ msgType: 'items', expand: 'messages,user_fio', sort: '-updated', page: '2' });
    expect(calls[0]!.auth).toBe('Bearer tok');
    expect(got.pages).toBe(3);
    expect(got.chats).toEqual([{ id: '205506', updated: '2026-12-24 20:00:00' }]);
  });

  it('из чата берутся сообщения покупателя; наши, заблокированные и пустые — нет', async () => {
    const { o } = fake(() => ok({ chats: [chat] }));
    const { messages } = await rozetkaChats('tok', 'orders', 1, o);
    expect(messages.map((m) => [m.text, m.incoming, m.files])).toEqual([
      ['Коли відправите?', true, []], ['Сьогодні', false, []], ['', true, ['a.png']],
    ]);
    expect(messages[1]!.id).toBe('rz:55');
    // Без номера — отпечаток, одинаковый при каждом опросе.
    const again = (await rozetkaChats('tok', 'orders', 1, o)).messages;
    expect(messages[0]!.id).toMatch(/^rz:h[0-9a-f]{20}$/);
    expect(again[0]!.id).toBe(messages[0]!.id);
    expect(messages[0]).toMatchObject({ chatId: '205506', userId: '7', userName: 'Дмитро', subject: 'Замовлення № 1', orderId: '1' });
  });

  it('в общий вид идёт только входящее; разговор — с покупателем, чат — в содержимом', async () => {
    const { o } = fake(() => ok({ chats: [chat] }));
    const { messages } = await rozetkaChats('tok', 'orders', 1, o);
    const ctx = { tenantId: 't', channelId: 'c' };
    expect(normalizeRozetka(messages[1]!, ctx)).toBeNull();
    const m = normalizeRozetka(messages[0]!, ctx)!;
    expect(m).toMatchObject({ channelType: 'rozetka', peerId: '7', direction: 'in', senderType: 'customer', peerProfile: { name: 'Дмитро' } });
    expect(m.content).toMatchObject({ text: 'Коли відправите?', rozetka: { chatId: '205506', subject: 'Замовлення № 1', orderId: '1', chatType: 0 } });
    expect(normalizeRozetka(messages[2]!, ctx)!.content.text).toBe('[файл: a.png]');
  });

  it('время Rozetka — киевское: зимой +2, летом +3', () => {
    expect(rozetkaTime('2026-12-24 20:00:00').toISOString()).toBe('2026-12-24T18:00:00.000Z');
    expect(rozetkaTime('2026-07-01 12:00:00').toISOString()).toBe('2026-07-01T09:00:00.000Z');
    const fallback = new Date(0);
    expect(rozetkaTime('мусор', fallback)).toBe(fallback);
  });
});

describe('ответ', () => {
  it('уходит в названный чат названному покупателю', async () => {
    const { calls, o } = fake(() => ok({ id: 9100, status: 0 }));
    expect(await rozetkaSend('tok', { chatId: '205506', receiverId: '7', text: 'Їде' }, o)).toBe('rz:9100');
    expect(calls[0]).toMatchObject({ method: 'POST', auth: 'Bearer tok', body: { chat_id: 205506, receiver_id: 7, body: 'Їде', sendEmailUser: 1 } });
    expect(new URL(calls[0]!.url).pathname).toBe('/messages/create');
  });

  it('заблокированное модерацией отправленным не считается', async () => {
    const { o } = fake(() => ok({ id: 1, status: 2 }));
    await expect(rozetkaSend('tok', { chatId: '1', receiverId: '2', text: 'x' }, o)).rejects.toMatchObject({ reason: 'refused' });
  });
});
