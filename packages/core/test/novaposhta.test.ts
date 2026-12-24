import { describe, expect, it } from 'vitest';
import {
  NP_PAGE,
  NpError,
  npCall,
  npCities,
  npCreate,
  npDate,
  npDocuments,
  npFailureText,
  npGroup,
  npNumber,
  npRoot,
  npSamePhone,
  npTrack,
} from '../src/novaposhta.js';

/**
 * Клиент Новой почты.
 *
 * Как и у TurboSMS, отказ здесь приходит с HTTP 200 — в поле success.
 * Вторая ловушка — поля ответа: в разных методах и в разное время они
 * назывались по-разному, поэтому проверяется, что запасные имена
 * читаются, а телефон получателя находится под любым из них.
 */
type Body = { apiKey: string; modelName: string; calledMethod: string; methodProperties: Record<string, unknown> };

function fake(answer: (b: Body) => unknown) {
  const calls: Body[] = [];
  const fetchImpl = (async (_url: string, init: RequestInit) => {
    const b = JSON.parse(String(init.body)) as Body;
    calls.push(b);
    const a = answer(b);
    return new Response(typeof a === 'string' ? a : JSON.stringify(a), { status: 200 });
  }) as unknown as typeof fetch;
  return { calls, o: { apiKey: 'k'.repeat(32), fetchImpl } };
}
const ok = (data: unknown) => ({ success: true, data, errors: [] });

describe('запрос и отказы', () => {
  it('метод задаётся в теле, ключ — там же', async () => {
    const { calls, o } = fake(() => ok([{ a: 1 }]));
    expect(await npCall(o, 'Address', 'getWarehouses', { CityRef: 'x' })).toEqual([{ a: 1 }]);
    expect(calls[0]).toEqual({ apiKey: o.apiKey, modelName: 'Address', calledMethod: 'getWarehouses', methodProperties: { CityRef: 'x' } });
  });

  it('отказ приходит с HTTP 200: чужой ключ, лимит и отказ по существу различаются', async () => {
    const bad = fake(() => ({ success: false, data: [], errors: ['User is undefined'] }));
    await expect(npCall(bad.o, 'A', 'b', {})).rejects.toMatchObject({ reason: 'bad_key' });
    const rate = fake(() => ({ success: false, data: [], errors: ['To many requests'] }));
    await expect(npCall(rate.o, 'A', 'b', {})).rejects.toMatchObject({ reason: 'rate' });
    const no = fake(() => ({ success: false, data: [], errors: ['Weight is incorrect'] }));
    await expect(npCall(no.o, 'A', 'b', {})).rejects.toMatchObject({ reason: 'refused', detail: ['Weight is incorrect'] });
    const html = fake(() => '<html>');
    await expect(npCall(html.o, 'A', 'b', {})).rejects.toMatchObject({ reason: 'bad_response' });
    const dead = { apiKey: 'k', fetchImpl: (async () => { throw new Error('x'); }) as unknown as typeof fetch };
    await expect(npCall(dead, 'A', 'b', {})).rejects.toMatchObject({ reason: 'network' });
  });

  it('оператору показываются слова Новой почты, а не код', () => {
    expect(npFailureText(new NpError('refused', ['Перевірте вагу']))).toBe('Нова пошта: Перевірте вагу');
    expect(npFailureText(new NpError('bad_key'))).toContain('ключ API');
    expect(npFailureText(new Error('x'))).toContain('Не вдалося');
  });

  it('адрес API подменяется только на свою машину', () => {
    expect(npRoot({})).toBe('https://api.novaposhta.ua/v2.0/json/');
    expect(npRoot({ NOVAPOSHTA_API_ROOT: 'http://127.0.0.1:4040' })).toBe('http://127.0.0.1:4040');
    expect(npRoot({ NOVAPOSHTA_API_ROOT: 'https://evil.example/' })).toBe('https://api.novaposhta.ua/v2.0/json/');
  });
});

describe('где посылка', () => {
  it('номера идут одним запросом, с телефоном клиента', async () => {
    const { calls, o } = fake(() => ok([
      { Number: '20450000000001', StatusCode: '7', Status: 'Прибув у відділення', CityRecipient: 'Київ', WarehouseRecipient: 'Відділення №12', ScheduledDeliveryDate: '25.12.2026', AnnouncedPrice: 1200, AfterpaymentOnGoodsCost: '1200' },
      { Number: '20450000000777', StatusCode: '3', Status: 'Номер не знайдено' },
    ]));
    const got = await npTrack(o, ['2045 0000 0000 01', '20450000000777', '20450000000001'], '+380 93 123-45-67');
    expect(calls[0]!.methodProperties).toEqual({ Documents: [
      { DocumentNumber: '20450000000001', Phone: '380931234567' },
      { DocumentNumber: '20450000000777', Phone: '380931234567' },
    ] });
    expect(got[0]).toMatchObject({ number: '20450000000001', group: 'waiting', missing: false, cityTo: 'Київ', placeTo: 'Відділення №12', eta: '25.12.2026', declared: 1200, cod: 1200 });
    expect(got[1]).toMatchObject({ group: 'problem', missing: true });
    expect(await npTrack(o, [])).toEqual([]);
  });

  it('коды состояния сведены к ответу на вопрос клиента', () => {
    expect(npGroup(1)).toBe('created');
    for (const c of [4, 41, 5, 6, 101]) expect(npGroup(c)).toBe('transit');
    for (const c of ['7', 8]) expect(npGroup(c)).toBe('waiting');
    for (const c of [9, 10, 11, 106]) expect(npGroup(c)).toBe('received');
    for (const c of [2, 3, 102, 103, 105, 111]) expect(npGroup(c)).toBe('problem');
    expect(npGroup('')).toBe('unknown');
    expect(npGroup(999)).toBe('unknown');
  });
});

describe('отправки компании', () => {
  it('читаются постранично; телефон получателя находится под любым именем поля', async () => {
    const full = Array.from({ length: NP_PAGE }, (_, i) => ({ IntDocNumber: String(20450000100000 + i), RecipientsPhone: '380500000000' }));
    const { calls, o } = fake((b) => ok(b.methodProperties['Page'] === '1' ? full : [
      { IntDocNumber: '20450000000001', RecipientContactPhone: '+38 (093) 123-45-67', StateName: 'Отримана', CityRecipientDescription: 'Київ', Cost: '1200', BackwardDeliveryMoney: '1200' },
      { IntDocNumber: '20450000000002', PhoneRecipient: '0931234567', SendersPhone: '380670000000' },
      { Ref: 'no-number' },
    ]));
    const got = await npDocuments(o, 60, new Date('2026-12-24T10:00:00Z'));
    expect(got.truncated).toBe(false);
    expect(got.docs).toHaveLength(NP_PAGE + 2);
    expect(calls[0]!.methodProperties).toEqual({ DateTimeFrom: '25.10.2026', DateTimeTo: '24.12.2026', GetFullList: '0', Page: '1', Limit: String(NP_PAGE) });
    const a = got.docs.find((d) => d.number === '20450000000001')!;
    expect(a).toMatchObject({ phones: ['380931234567'], state: 'Отримана', cityTo: 'Київ', declared: 1200, cod: 1200 });
    // Телефон отправителя за телефон получателя не принимается.
    expect(got.docs.find((d) => d.number === '20450000000002')!.phones).toEqual(['0931234567']);
  });

  it('потолок страниц — и честный признак, что список срезан', async () => {
    const full = Array.from({ length: NP_PAGE }, (_, i) => ({ IntDocNumber: String(20450000100000 + i) }));
    const { calls, o } = fake(() => ok(full));
    const got = await npDocuments(o, 60);
    expect(got.truncated).toBe(true);
    expect(calls).toHaveLength(6);
  });

  it('один и тот же номер в разной записи — один номер', () => {
    expect(npSamePhone('+380 (93) 123-45-67', '0931234567')).toBe(true);
    expect(npSamePhone('380931234567', '380931234568')).toBe(false);
    expect(npSamePhone('', '')).toBe(false);
    expect(npSamePhone('1234567', '1234567')).toBe(false);
  });

  it('номер накладной и дата', () => {
    expect(npNumber('2045 0000 0000 01')).toBe('20450000000001');
    expect(npNumber('123')).toBeNull();
    expect(npNumber(undefined)).toBeNull();
    // Поздний вечер по UTC — в Киеве уже следующий день.
    expect(npDate(new Date('2026-12-24T23:30:00Z'))).toBe('25.12.2026');
  });
});

describe('создание накладной', () => {
  const from = { senderRef: 'S', contactRef: 'SC', phone: '380671112233', cityRef: 'C1', warehouseRef: 'W1' };
  const w = { firstName: 'Роман', lastName: 'Гнатюк', phone: '+380931234567', cityRef: 'C2', warehouseRef: 'W2', weight: 0.5, seats: 2, declared: 1500.4, description: 'Взуття', payer: 'Recipient' as const, cod: 0 };

  it('сначала получатель, потом накладная со ссылками на него', async () => {
    const { calls, o } = fake((b) => b.modelName === 'Counterparty'
      ? ok([{ Ref: 'R', ContactPerson: { data: [{ Ref: 'RC' }] } }])
      : ok([{ Ref: 'D', IntDocNumber: '20450000000099', CostOnSite: '95', EstimatedDeliveryDate: '26.12.2026' }]));
    const made = await npCreate(o, from, w, new Date('2026-12-24T10:00:00Z'));
    expect(made).toEqual({ ref: 'D', number: '20450000000099', cost: 95, eta: '26.12.2026' });
    expect(calls.map((c) => `${c.modelName}.${c.calledMethod}`)).toEqual(['Counterparty.save', 'InternetDocument.save']);
    expect(calls[1]!.methodProperties).toEqual({
      PayerType: 'Recipient', PaymentMethod: 'Cash', DateTime: '24.12.2026', CargoType: 'Parcel', Weight: '0.5',
      ServiceType: 'WarehouseWarehouse', SeatsAmount: '2', Description: 'Взуття', Cost: '1500',
      CitySender: 'C1', Sender: 'S', SenderAddress: 'W1', ContactSender: 'SC', SendersPhone: '380671112233',
      CityRecipient: 'C2', Recipient: 'R', RecipientAddress: 'W2', ContactRecipient: 'RC', RecipientsPhone: '380931234567',
    });
  });

  it('наложенный платёж добавляется, только когда он есть', async () => {
    const { calls, o } = fake((b) => b.modelName === 'Counterparty'
      ? ok([{ Ref: 'R', ContactPerson: { data: [{ Ref: 'RC' }] } }]) : ok([{ IntDocNumber: '1'.repeat(14) }]));
    await npCreate(o, from, { ...w, cod: 1500 });
    expect(calls[1]!.methodProperties['BackwardDeliveryData']).toEqual([{ PayerType: 'Recipient', CargoType: 'Money', RedeliveryString: '1500' }]);
  });

  it('получатель без ссылок или накладная без номера — не успех', async () => {
    const a = fake(() => ok([{ Ref: 'R' }]));
    await expect(npCreate(a.o, from, w)).rejects.toMatchObject({ reason: 'bad_response' });
    expect(a.calls).toHaveLength(1);
    const b = fake((x) => x.modelName === 'Counterparty' ? ok([{ Ref: 'R', ContactPerson: { data: [{ Ref: 'RC' }] } }]) : ok([{}]));
    await expect(npCreate(b.o, from, w)).rejects.toMatchObject({ reason: 'bad_response' });
  });

  it('город ищется от двух букв; в накладную идёт ссылка на город доставки', async () => {
    const { calls, o } = fake(() => ok([{ TotalCount: 1, Addresses: [{ Present: 'м. Львів', DeliveryCity: 'CITY', Ref: 'SETTLEMENT', Warehouses: '120' }] }]));
    expect(await npCities(o, 'л')).toEqual([]);
    expect(calls).toHaveLength(0);
    expect(await npCities(o, 'Льв')).toEqual([{ ref: 'CITY', name: 'м. Львів', warehouses: 120 }]);
  });
});
