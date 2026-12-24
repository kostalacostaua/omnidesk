import { describe, expect, it } from 'vitest';
import {
  BITRIX_CONNECTOR,
  olConnect,
  olDelivered,
  olEvent,
  olLines,
  olMessage,
  olName,
  olNest,
  olPlain,
  olSend,
  olSetup,
  olTokenHash,
  olTokenMatches,
} from '../src/bitrix-openlines.js';

/**
 * Открытые линии Битрикса.
 *
 * Сеть заменена записью вызовов: проверяется, что именно мы говорим
 * Битриксу и как читаем то, что он присылает формой.
 */
function fake(answers: Record<string, unknown> = {}) {
  const calls: Array<{ method: string; params: Record<string, unknown> }> = [];
  const call = async (method: string, params: Record<string, unknown>) => {
    calls.push({ method, params });
    const a = answers[method];
    if (a instanceof Error) throw a;
    return a ?? true;
  };
  return { calls, call };
}

const CONV = '11111111-2222-4333-8444-555555555555';

describe('подключение', () => {
  it('регистрирует коннектор и подписывается один раз', async () => {
    const a = fake({ 'imconnector.register': { result: true }, 'event.get': [] });
    await olSetup(a.call, 'https://x/h', 'https://x/h/events');
    expect(a.calls.map((c) => c.method)).toEqual(['imconnector.register', 'event.get', 'event.bind']);
    expect(a.calls[0]!.params).toMatchObject({ ID: 'rozmovio', PLACEMENT_HANDLER: 'https://x/h', NEED_SIGNATURE: false });
    expect(String((a.calls[0]!.params['ICON'] as { DATA_IMAGE: string }).DATA_IMAGE)).toMatch(/^data:image\/svg\+xml/);
    expect(a.calls[2]!.params).toEqual({ event: 'OnImConnectorMessageAdd', handler: 'https://x/h/events' });

    const b = fake({ 'event.get': [{ event: 'ONIMCONNECTORMESSAGEADD', handler: 'https://x/h/events' }] });
    await olSetup(b.call, 'https://x/h', 'https://x/h/events');
    expect(b.calls.map((c) => c.method)).toEqual(['imconnector.register', 'event.get']);
  });

  it('отказ регистрации — ошибка словами Битрикса', async () => {
    const a = fake({ 'imconnector.register': { result: false, error: 'CONNECTOR_ANOTHER_APPLICATION', error_description: 'занято' } });
    await expect(olSetup(a.call, 'h', 'e')).rejects.toThrow('занято');
  });

  it('линии читаются из ответа; включение — строкой «1» и с именем', async () => {
    const a = fake({ 'imopenlines.config.list.get': [{ ID: '3', LINE_NAME: ' Продажі ', ACTIVE: 'Y' }, { ID: '9', LINE_NAME: '', ACTIVE: 'N' }, { ID: 'x' }] });
    expect(await olLines(a.call)).toEqual([{ id: 3, name: 'Продажі', active: true }, { id: 9, name: '', active: false }]);
    const b = fake();
    await olConnect(b.call, 3);
    expect(b.calls[0]).toEqual({ method: 'imconnector.activate', params: { CONNECTOR: BITRIX_CONNECTOR, LINE: 3, ACTIVE: '1' } });
    expect(b.calls[1]!.params).toMatchObject({ LINE: 3, DATA: { ID: 'rozmovio_3', NAME: 'Rozmovio' } });
  });
});

describe('сообщение клиента', () => {
  const base = { conversationId: CONV, messageId: 'wamid.1', text: 'Привіт', files: [], sentAt: new Date('2026-12-24T10:00:00Z'), name: 'Олена Кравець 💎 (VIP)', phone: '+380501112233', channel: 'WhatsApp' };

  it('диалог — и пользователь, и чат; имя без знаков, телефон без проверки', () => {
    expect(olMessage(base)).toEqual({
      user: { id: CONV, name: 'Олена Кравець VIP', phone: '+380501112233', skip_phone_validate: 'Y' },
      message: { id: 'wamid.1', date: 1798106400, text: 'Привіт' },
      chat: { id: CONV, name: 'Олена Кравець 💎 (VIP) · WhatsApp' },
    });
    expect(olName('Жан-Поль д\'Арк_007 очень длинное имя')).toBe('Жан-Поль д\'Арк очень длин');
  });

  it('файл без текста и совсем пустое не уходят пустыми', () => {
    expect((olMessage({ ...base, text: '', files: ['image'] })['message'] as { text: string }).text).toBe('[файл: image]');
    expect((olMessage({ ...base, text: '', name: '', phone: null })['message'] as { text: string }).text).toBe('[повідомлення без тексту]');
    expect((olMessage({ ...base, name: '', phone: null })['chat'] as { name: string }).name).toBe('Клієнт · WhatsApp');
  });

  it('отказ по сообщению — ошибка', async () => {
    const ok = fake({ 'imconnector.send.messages': { SUCCESS: true, DATA: { RESULT: [{ SUCCESS: true }] } } });
    await olSend(ok.call, 3, base);
    expect(ok.calls[0]!.params).toMatchObject({ CONNECTOR: 'rozmovio', LINE: 3 });
    const bad = fake({ 'imconnector.send.messages': { SUCCESS: true, DATA: { RESULT: [{ SUCCESS: false, ERRORS: ['NOT_ACTIVE_LINE'] }] } } });
    await expect(olSend(bad.call, 3, base)).rejects.toThrow(/не прийняв/);
  });

  it('«доставлено» ссылается на сообщение Битрикса и наше', async () => {
    const a = fake();
    await olDelivered(a.call, { im: 86497, chat: 1807, line: 3 }, 'm-1', CONV);
    expect(a.calls[0]!.params).toMatchObject({
      CONNECTOR: 'rozmovio', LINE: 3,
      MESSAGES: [{ im: { chat_id: 1807, message_id: 86497 }, message: { id: ['m-1'] }, chat: { id: CONV } }],
    });
  });
});

describe('ответ оператора', () => {
  const form = {
    event: 'ONIMCONNECTORMESSAGEADD',
    'data[CONNECTOR]': 'rozmovio',
    'data[LINE]': '3',
    'data[MESSAGES][0][im][chat_id]': '1807',
    'data[MESSAGES][0][im][message_id]': '86497',
    'data[MESSAGES][0][message][user_id]': '27',
    'data[MESSAGES][0][message][text]': '[b]Олег Коваль:[/b] [br]Добрий день![br]Так, [b]є[/b] в наявності',
    'data[MESSAGES][0][chat][id]': CONV,
    'data[MESSAGES][1][im][message_id]': '86498',
    'data[MESSAGES][1][message][text]': 'чужий чат',
    'data[MESSAGES][1][chat][id]': 'channel-123',
    'auth[application_token]': 'apptoken123',
    'auth[member_id]': 'abcdef1234567890',
  };

  it('форма с вложенными ключами читается так же, как JSON', () => {
    const ev = olEvent(form);
    expect(ev).toMatchObject({ event: 'ONIMCONNECTORMESSAGEADD', connector: 'rozmovio', line: 3, appToken: 'apptoken123', memberId: 'abcdef1234567890' });
    expect(ev.replies).toEqual([{ conversationId: CONV, im: 86497, chat: 1807, operatorId: 27, text: 'Добрий день!\nТак, є в наявності' }]);
    const json = olEvent({ event: 'OnImConnectorMessageAdd', data: { CONNECTOR: 'rozmovio', LINE: 3, MESSAGES: [{ im: { chat_id: 1, message_id: 2 }, message: { text: 'ок', files: [{ name: 'a.pdf', link: 'https://p.example/a' }, { link: 'javascript:1' }] }, chat: { id: CONV } }] }, auth: { application_token: 't', member_id: 'm' } });
    expect(json.replies[0]).toMatchObject({ im: 2, text: 'ок\na.pdf: https://p.example/a' });
  });

  it('чужие ключи формы не дотягиваются до прототипа', () => {
    const out = olNest({ '__proto__[polluted]': '1', 'a[constructor][x]': '1', 'a[b]': '2' });
    expect(({} as Record<string, unknown>)['polluted']).toBeUndefined();
    expect(JSON.stringify(out)).toBe('{"a":{"b":"2"}}');
  });

  it('разметка Битрикса снимается, текст клиента остаётся', () => {
    expect(olPlain('Дивіться [url=https://x.ua/p]тут[/url] і [url]https://y.ua[/url][br][i]дякую[/i] &amp; &quot;до звʼязку&quot;')).toBe('Дивіться тут (https://x.ua/p) і https://y.ua\nдякую & "до звʼязку"');
    expect(olPlain('[b]Важливо:[/b] це слова оператора')).toBe('Важливо: це слова оператора');
    expect(olPlain('ціна [100] грн')).toBe('ціна [100] грн');
  });

  it('ключ приложения сверяется по отпечатку', () => {
    const h = olTokenHash('apptoken123');
    expect(h).toMatch(/^[0-9a-f]{64}$/);
    expect(olTokenMatches('apptoken123', h)).toBe(true);
    expect(olTokenMatches('other', h)).toBe(false);
    expect(olTokenMatches('', h)).toBe(false);
    expect(olTokenMatches('apptoken123', null)).toBe(false);
  });
});
