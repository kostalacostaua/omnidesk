import { describe, expect, it } from 'vitest';
import {
  TurboSmsError,
  smsFailureText,
  smsParts,
  smsPhone,
  smsState,
  turboSmsBalance,
  turboSmsRoot,
  turboSmsSend,
  turboSmsSenders,
  turboSmsStatus,
} from '../src/turbosms.js';

/**
 * Клиент TurboSMS.
 *
 * Главная ловушка этого API — HTTP 200 на любой ответ: отказ сказан
 * только в теле. Клиент, который смотрит на res.ok, считал бы
 * отправленным SMS, которого не было.
 */

interface Call { url: string; auth: string; body: Record<string, unknown> }

function fake(reply: unknown, status = 200) {
  const calls: Call[] = [];
  const fetchImpl = (async (url: string, init: RequestInit) => {
    calls.push({
      url,
      auth: String((init.headers as Record<string, string>)['authorization']),
      body: JSON.parse(String(init.body)) as Record<string, unknown>,
    });
    return new Response(typeof reply === 'string' ? reply : JSON.stringify(reply), { status });
  }) as unknown as typeof fetch;
  return { calls, o: { token: 'tok-1234', fetchImpl } };
}

describe('отправка SMS', () => {
  it('уходит одному номеру, с нашим идентификатором против повтора', async () => {
    const { calls, o } = fake({
      response_code: 0, response_status: 'OK',
      response_result: [{ phone: '380671234567', response_code: 0, message_id: 'm-1', response_status: 'OK' }],
    });
    const id = await turboSmsSend(o, { to: '380671234567', sender: 'Shop', text: 'Привіт', sequenceId: 'row-1' });
    expect(id).toBe('m-1');
    expect(calls[0]!.url).toBe('https://api.turbosms.ua/message/send.json');
    expect(calls[0]!.auth).toBe('Bearer tok-1234');
    expect(calls[0]!.body).toEqual({
      recipients: ['380671234567'],
      sms: { sender: 'Shop', text: 'Привіт' },
      sequence_id: 'row-1',
    });
  });

  it('«принято» с кодом 800+ — тоже успех', async () => {
    const { o } = fake({
      response_code: 801, response_status: 'SUCCESS_MESSAGE_SENT',
      response_result: [{ phone: 'x', response_code: 0, message_id: 'm-2', response_status: 'OK' }],
    });
    expect(await turboSmsSend(o, { to: '1', sender: 'S', text: 't', sequenceId: 's' })).toBe('m-2');
  });

  it('отказ приходит с HTTP 200 — и всё равно отказ', async () => {
    const { o } = fake({ response_code: 203, response_status: 'REQUIRED_BALANCE', response_result: null });
    await expect(turboSmsSend(o, { to: '1', sender: 'S', text: 't', sequenceId: 's' }))
      .rejects.toMatchObject({ status: 'REQUIRED_BALANCE', code: 203 });
  });

  it('отказ по самому номеру важнее общего «принято частично»', async () => {
    const { o } = fake({
      response_code: 802, response_status: 'SUCCESS_MESSAGE_PARTIAL_ACCEPTED',
      response_result: [{ phone: 'x', response_code: 406, message_id: null, response_status: 'NOT_ALLOWED_RECIPIENT_COUNTRY' }],
    });
    await expect(turboSmsSend(o, { to: '1', sender: 'S', text: 't', sequenceId: 's' }))
      .rejects.toMatchObject({ status: 'NOT_ALLOWED_RECIPIENT_COUNTRY' });
  });

  it('успех без идентификатора сообщения успехом не считается', async () => {
    const { o } = fake({ response_code: 0, response_status: 'OK', response_result: [] });
    await expect(turboSmsSend(o, { to: '1', sender: 'S', text: 't', sequenceId: 's' }))
      .rejects.toBeInstanceOf(TurboSmsError);
  });

  it('не JSON в ответе и обрыв связи — свои отказы, а не падение', async () => {
    const { o } = fake('<html>502</html>', 502);
    await expect(turboSmsBalance(o)).rejects.toMatchObject({ status: 'bad_response' });
    const dead = { token: 't', fetchImpl: (async () => { throw new Error('ECONNRESET'); }) as unknown as typeof fetch };
    await expect(turboSmsBalance(dead)).rejects.toMatchObject({ status: 'network' });
  });
});

describe('остаток, имена, статусы', () => {
  it('остаток — число', async () => {
    const { o, calls } = fake({ response_code: 0, response_status: 'OK', response_result: { balance: 123.45 } });
    expect(await turboSmsBalance(o)).toBe(123.45);
    expect(calls[0]!.url).toContain('/user/balance.json');
  });

  it('чужой токен — отказ, а не нулевой остаток', async () => {
    const { o } = fake({ response_code: 301, response_status: 'INVALID_TOKEN', response_result: null });
    await expect(turboSmsBalance(o)).rejects.toMatchObject({ status: 'INVALID_TOKEN' });
  });

  it('имена отправителей спрашиваются для SMS', async () => {
    const { o, calls } = fake({ response_code: 0, response_status: 'OK', response_result: [
      { id: 1, name: 'SuperShop', status: 'national' }, { id: 2, name: ' ', status: 'revision' },
    ] });
    expect(await turboSmsSenders(o)).toEqual([{ name: 'SuperShop', status: 'national' }]);
    expect(calls[0]!.body).toEqual({ channel: 'sms' });
  });

  it('статусы: незнакомые TurboSMS сообщения пропускаются', async () => {
    const { o, calls } = fake({ response_code: 0, response_status: 'OK', response_result: [
      { message_id: 'a', response_code: 414, response_status: 'NOT_ALLOWED_MESSAGE_ID' },
      { message_id: 'b', response_code: 0, response_status: 'OK', status: 'Delivered' },
      { message_id: 'c', response_code: 0, response_status: 'OK', status: 'Queued' },
    ] });
    expect(await turboSmsStatus(o, ['a', 'b', 'c'])).toEqual([
      { messageId: 'b', status: 'Delivered' }, { messageId: 'c', status: 'Queued' },
    ]);
    expect(calls[0]!.body).toEqual({ messages: ['a', 'b', 'c'] });
    expect(await turboSmsStatus(o, [])).toEqual([]);
  });

  it('наше состояние: дошло, не дошло, ещё в пути', () => {
    expect(smsState('Delivered')).toBe('delivered');
    expect(smsState('Read')).toBe('delivered');
    for (const s of ['Expired', 'Undelivered', 'Rejected', 'Failed', 'Cancelled']) expect(smsState(s)).toBe('failed');
    // «Unknown» — телефон вне сети, сообщение ещё может дойти.
    for (const s of ['Queued', 'Accepted', 'Sent', 'Unknown', '']) expect(smsState(s)).toBe('sent');
  });
});

describe('сколько SMS спишут', () => {
  it('латиница: 160 в одном, дальше по 153', () => {
    expect(smsParts('a'.repeat(160))).toMatchObject({ unicode: false, parts: 1 });
    expect(smsParts('a'.repeat(161))).toMatchObject({ unicode: false, parts: 2 });
    expect(smsParts('a'.repeat(307))).toMatchObject({ parts: 3 });
  });

  it('кириллица: 70 в одном, дальше по 67', () => {
    expect(smsParts('я'.repeat(70))).toMatchObject({ unicode: true, parts: 1 });
    expect(smsParts('я'.repeat(71))).toMatchObject({ unicode: true, parts: 2 });
    expect(smsParts('Ваше замовлення готове')).toMatchObject({ unicode: true, parts: 1, limit: 661 });
  });

  it('одна кириллическая буква переводит весь текст в короткие SMS', () => {
    expect(smsParts('a'.repeat(100) + 'я')).toMatchObject({ unicode: true, parts: 2 });
  });

  it('скобки и евро занимают два места', () => {
    expect(smsParts('[]')).toMatchObject({ unicode: false, chars: 4 });
    expect(smsParts('€')).toMatchObject({ unicode: false, chars: 2 });
  });

  it('пустой текст — ноль, слишком длинный — отказ до отправки', () => {
    expect(smsParts('')).toMatchObject({ parts: 0, tooLong: false });
    expect(smsParts('я'.repeat(662))).toMatchObject({ tooLong: true });
    expect(smsParts('a'.repeat(1521))).toMatchObject({ tooLong: false });
    expect(smsParts('a'.repeat(1522))).toMatchObject({ tooLong: true });
  });
});

describe('номер и адрес', () => {
  it('номер приводится к цифрам с кодом страны', () => {
    expect(smsPhone('+380 (67) 123-45-67')).toBe('380671234567');
    expect(smsPhone('0671234567')).toBe('380671234567');
    expect(smsPhone('48123456789')).toBe('48123456789');
    expect(smsPhone('12345')).toBeNull();
    expect(smsPhone(null)).toBeNull();
    expect(smsPhone('')).toBeNull();
  });

  it('адрес API подменяется только на свою машину', () => {
    expect(turboSmsRoot({})).toBe('https://api.turbosms.ua');
    expect(turboSmsRoot({ TURBOSMS_API_ROOT: 'http://127.0.0.1:4030/' })).toBe('http://127.0.0.1:4030');
    expect(turboSmsRoot({ TURBOSMS_API_ROOT: 'https://evil.example' })).toBe('https://api.turbosms.ua');
    expect(turboSmsRoot({ TURBOSMS_API_ROOT: 'http://127.0.0.1.evil.example' })).toBe('https://api.turbosms.ua');
  });

  it('у каждого известного отказа есть слова, у неизвестного — его код', () => {
    expect(smsFailureText('REQUIRED_BALANCE')).toContain('недостатньо коштів');
    expect(smsFailureText('SOMETHING_NEW')).toContain('SOMETHING_NEW');
  });
});
