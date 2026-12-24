/**
 * Нова пошта, API 2.0.
 *
 * Ключ приносит клиент: накладные создаются от его имени и за его
 * счёт. Ключей у компании может быть несколько — по одному на
 * отправителя (ФОП, склад); у нас каждый лежит отдельной строкой.
 *
 * Особенности API, из-за которых код выглядит так, а не проще:
 * — Адрес один на всё: метод задаётся в теле (modelName, calledMethod).
 * — HTTP-ответ всегда 200. Удалось или нет — в поле success, причина —
 *   в массиве errors словами.
 * — Значения параметров — строки, включая номера страниц: часть методов
 *   число не принимает.
 * — Состав полей в ответах менялся со временем и между методами,
 *   поэтому поля читаются с запасными именами, а телефон получателя
 *   ищется по всем полям, похожим на телефон получателя.
 */

export interface NpOptions {
  apiKey: string;
  /** Корень API. Меняется только для стенда. */
  root?: string;
  fetchImpl?: typeof fetch;
}

export class NpError extends Error {
  constructor(
    /** bad_key, rate, network, bad_response, refused. */
    public readonly reason: string,
    /** Что сказала Нова пошта — её словами, для показа оператору. */
    public readonly detail: string[] = [],
  ) {
    super(detail[0] ?? reason);
    this.name = 'NpError';
  }
}

const ROOT = 'https://api.novaposhta.ua/v2.0/json/';

/** Корень API из окружения: подменить можно только на свою машину. */
export function npRoot(env: Record<string, string | undefined>): string {
  const raw = (env['NOVAPOSHTA_API_ROOT'] ?? '').trim();
  return /^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?\/?$/.test(raw) ? raw : ROOT;
}

type Row = Record<string, unknown>;

const str = (v: unknown): string => (typeof v === 'string' ? v.trim() : typeof v === 'number' ? String(v) : '');
const num = (v: unknown): number => {
  const n = Number(String(v ?? '').replace(',', '.'));
  return Number.isFinite(n) ? n : 0;
};
/** Первое непустое из нескольких возможных имён поля. */
const pick = (r: Row, ...keys: string[]): string => {
  for (const k of keys) {
    const v = str(r[k]);
    if (v) return v;
  }
  return '';
};

export async function npCall(
  o: NpOptions,
  modelName: string,
  calledMethod: string,
  methodProperties: Row,
  timeoutMs = 25_000,
): Promise<Row[]> {
  const doFetch = o.fetchImpl ?? fetch;
  let res: Response;
  try {
    res = await doFetch(o.root ?? ROOT, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ apiKey: o.apiKey, modelName, calledMethod, methodProperties }),
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch {
    throw new NpError('network');
  }
  let body: { success?: unknown; data?: unknown; errors?: unknown };
  try {
    body = (await res.json()) as typeof body;
  } catch {
    throw new NpError('bad_response');
  }
  if (!body || typeof body !== 'object') throw new NpError('bad_response');

  if (body.success !== true) {
    const errors = (Array.isArray(body.errors) ? body.errors : [])
      .map((e) => str(e))
      .filter(Boolean)
      .slice(0, 5);
    const all = errors.join(' ').toLowerCase();
    // Так Нова пошта отвечает на пустой, чужой и просроченный ключ.
    if (all.includes('user is undefined') || all.includes('api key') || all.includes('apikey')) {
      throw new NpError('bad_key', errors);
    }
    if (all.includes('many requests')) throw new NpError('rate', errors);
    throw new NpError('refused', errors);
  }
  return Array.isArray(body.data) ? (body.data as Row[]).filter((r) => r && typeof r === 'object') : [];
}

/** Только цифры. */
export const npDigits = (v: unknown): string => String(v ?? '').replace(/\D/g, '');

/**
 * Один ли это номер телефона.
 *
 * Сравниваются последние девять цифр: один и тот же украинский номер
 * записывают как 380671234567, 0671234567 и +38 (067) 123-45-67.
 */
export function npSamePhone(a: unknown, b: unknown): boolean {
  const x = npDigits(a).slice(-9);
  const y = npDigits(b).slice(-9);
  return x.length === 9 && x === y;
}

/** Номер накладной: 14 цифр у обычной, бывают и другие длины. */
export function npNumber(raw: unknown): string | null {
  const d = npDigits(raw);
  return d.length >= 11 && d.length <= 20 ? d : null;
}

export type NpGroup = 'created' | 'transit' | 'waiting' | 'received' | 'problem' | 'unknown';

/**
 * Код состояния → где посылка по существу.
 *
 * Оператору нужен ответ на вопрос клиента «где моя посылка», а не
 * один из тридцати кодов: едет, ждёт в отделении, забрали или с ней
 * что-то не так. Точные слова Новой почты показываются рядом.
 */
export function npGroup(code: unknown): NpGroup {
  const c = Number(code);
  if (c === 1) return 'created';
  if ([4, 41, 5, 6, 12, 101, 104, 112].includes(c)) return 'transit';
  if (c === 7 || c === 8) return 'waiting';
  if ([9, 10, 11, 106].includes(c)) return 'received';
  if ([2, 3, 102, 103, 105, 111].includes(c)) return 'problem';
  return 'unknown';
}

export interface NpParcel {
  number: string;
  /** Состояние словами Новой почты. */
  status: string;
  statusCode: string;
  group: NpGroup;
  /** Номер не найден: такой накладной нет или она удалена. */
  missing: boolean;
  cityFrom: string;
  cityTo: string;
  /** Отделение или адрес получателя. */
  placeTo: string;
  /** Когда ждут в отделении. */
  eta: string;
  /** Когда получена. */
  receivedAt: string;
  /** Стоимость доставки. */
  cost: number;
  /** Объявленная стоимость. */
  declared: number;
  /** Наложенный платёж. */
  cod: number;
  recipient: string;
  /** До какого дня хранится бесплатно. */
  storageUntil: string;
}

function parcel(r: Row): NpParcel {
  const statusCode = pick(r, 'StatusCode', 'TrackingStatusCode');
  return {
    number: pick(r, 'Number', 'IntDocNumber'),
    status: pick(r, 'Status', 'TrackingStatusName', 'StateName'),
    statusCode,
    group: npGroup(statusCode),
    missing: Number(statusCode) === 3,
    cityFrom: pick(r, 'CitySender', 'CitySenderDescription'),
    cityTo: pick(r, 'CityRecipient', 'CityRecipientDescription'),
    placeTo: pick(r, 'WarehouseRecipient', 'RecipientAddress', 'RecipientAddressDescription'),
    eta: pick(r, 'ScheduledDeliveryDate'),
    receivedAt: pick(r, 'RecipientDateTime', 'ActualDeliveryDate'),
    cost: num(r['DocumentCost']),
    declared: num(r['AnnouncedPrice']),
    cod: num(r['AfterpaymentOnGoodsCost']) || num(r['RedeliverySum']),
    recipient: pick(r, 'RecipientFullName', 'RecipientFullNameEW'),
    storageUntil: pick(r, 'DatePayedKeeping', 'DateFirstDayStorage'),
  };
}

/**
 * Где посылки. До ста номеров за запрос.
 *
 * Телефон необязателен. С телефоном отправителя или получателя Нова
 * пошта отдаёт больше: кому, сколько наложенного платежа. Без него —
 * только состояние и города.
 */
export async function npTrack(o: NpOptions, numbers: string[], phone?: string | null): Promise<NpParcel[]> {
  const list = [...new Set(numbers.map((n) => npDigits(n)).filter(Boolean))].slice(0, 100);
  if (!list.length) return [];
  const tel = npDigits(phone);
  const rows = await npCall(o, 'TrackingDocument', 'getStatusDocuments', {
    Documents: list.map((n) => ({ DocumentNumber: n, Phone: tel })),
  });
  return rows.map(parcel).filter((p) => p.number);
}

export interface NpDocument {
  number: string;
  ref: string;
  /** Когда создана: как отдала Нова пошта. */
  date: string;
  state: string;
  /** Телефоны получателя — все, что нашлись в записи, одними цифрами. */
  phones: string[];
  recipient: string;
  cityTo: string;
  placeTo: string;
  declared: number;
  cost: number;
  cod: number;
  description: string;
}

function documentRow(r: Row): NpDocument {
  const phones = new Set<string>();
  for (const [k, v] of Object.entries(r)) {
    // RecipientsPhone, RecipientContactPhone, PhoneRecipient — в разных
    // версиях ответа поле называлось по-разному.
    if (/phone/i.test(k) && /recipient/i.test(k)) {
      const d = npDigits(v);
      if (d.length >= 9) phones.add(d);
    }
  }
  return {
    number: pick(r, 'IntDocNumber', 'Number'),
    ref: pick(r, 'Ref'),
    date: pick(r, 'DateTime', 'EWDateCreated', 'CreateTime'),
    state: pick(r, 'StateName', 'TrackingStatusName'),
    phones: [...phones],
    recipient: pick(r, 'RecipientContactPerson', 'RecipientFullName', 'RecipientDescription'),
    cityTo: pick(r, 'CityRecipientDescription', 'CityRecipient'),
    placeTo: pick(r, 'RecipientAddressDescription', 'RecipientAddress'),
    declared: num(r['Cost']),
    cost: num(r['CostOnSite']),
    cod: num(r['AfterpaymentOnGoodsCost']) || num(r['BackwardDeliveryMoney']) || num(r['RedeliverySum']),
    description: pick(r, 'Description', 'CargoDescriptionString'),
  };
}

/** dd.mm.yyyy по киевскому календарю: в таком виде даты ждёт Нова пошта. */
export function npDate(at: Date): string {
  const parts = new Intl.DateTimeFormat('uk-UA', {
    timeZone: 'Europe/Kyiv', day: '2-digit', month: '2-digit', year: 'numeric',
  }).formatToParts(at);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? '';
  return `${get('day')}.${get('month')}.${get('year')}`;
}

export const NP_PAGE = 500;
export const NP_PAGES_MAX = 6;

/**
 * Накладные, созданные этим ключом, за последние дни.
 *
 * Фильтра по телефону получателя у метода нет, поэтому список читается
 * целиком и отбирается у нас. Потолок страниц — чтобы магазин с
 * десятками тысяч отправок не превратил одно открытие карточки в
 * минуту запросов; о срезе сообщаем честно.
 */
export async function npDocuments(
  o: NpOptions,
  days: number,
  now: Date = new Date(),
): Promise<{ docs: NpDocument[]; truncated: boolean }> {
  const from = new Date(now.getTime() - days * 86_400_000);
  const docs: NpDocument[] = [];
  for (let page = 1; page <= NP_PAGES_MAX; page++) {
    const rows = await npCall(o, 'InternetDocument', 'getDocumentList', {
      DateTimeFrom: npDate(from),
      DateTimeTo: npDate(now),
      GetFullList: '0',
      Page: String(page),
      Limit: String(NP_PAGE),
    });
    for (const r of rows) {
      const d = documentRow(r);
      if (d.number) docs.push(d);
    }
    if (rows.length < NP_PAGE) return { docs, truncated: false };
  }
  return { docs, truncated: true };
}

export interface NpRef {
  ref: string;
  name: string;
}

/** Отправители, заведённые в кабинете Новой почты под этим ключом. */
export async function npSenders(o: NpOptions): Promise<NpRef[]> {
  const rows = await npCall(o, 'Counterparty', 'getCounterparties', { CounterpartyProperty: 'Sender', Page: '1' });
  return rows.map((r) => ({ ref: pick(r, 'Ref'), name: pick(r, 'Description', 'FirstName') })).filter((r) => r.ref);
}

export interface NpContact extends NpRef {
  phone: string;
}

/** Контактные лица отправителя: от чьего имени и с какого телефона уходит посылка. */
export async function npContacts(o: NpOptions, counterpartyRef: string): Promise<NpContact[]> {
  const rows = await npCall(o, 'Counterparty', 'getCounterpartyContactPersons', { Ref: counterpartyRef, Page: '1' });
  return rows
    .map((r) => ({ ref: pick(r, 'Ref'), name: pick(r, 'Description'), phone: npDigits(pick(r, 'Phones')) }))
    .filter((r) => r.ref);
}

export interface NpCity extends NpRef {
  /** Сколько отделений в населённом пункте. */
  warehouses: number;
}

/** Поиск населённого пункта по началу названия. */
export async function npCities(o: NpOptions, query: string): Promise<NpCity[]> {
  const q = query.trim();
  if (q.length < 2) return [];
  const rows = await npCall(o, 'Address', 'searchSettlements', { CityName: q, Limit: '15', Page: '1' });
  const list = (rows[0]?.['Addresses'] as Row[] | undefined) ?? [];
  return (Array.isArray(list) ? list : [])
    .map((r) => ({
      // В накладную идёт ссылка на город доставки, а не на сам населённый пункт.
      ref: pick(r, 'DeliveryCity'),
      name: pick(r, 'Present', 'MainDescription'),
      warehouses: num(r['Warehouses']),
    }))
    .filter((c) => c.ref && c.name);
}

/** Отделения и почтоматы города; запрос — номер или кусок адреса. */
export async function npWarehouses(o: NpOptions, cityRef: string, query: string): Promise<NpRef[]> {
  const rows = await npCall(o, 'Address', 'getWarehouses', {
    CityRef: cityRef, FindByString: query.trim(), Limit: '40', Page: '1',
  });
  return rows.map((r) => ({ ref: pick(r, 'Ref'), name: pick(r, 'Description') })).filter((w) => w.ref && w.name);
}

export interface NpSenderPlace {
  /** Отправитель и его контактное лицо. */
  senderRef: string;
  contactRef: string;
  phone: string;
  cityRef: string;
  warehouseRef: string;
}

export interface NpNewWaybill {
  firstName: string;
  lastName: string;
  phone: string;
  cityRef: string;
  warehouseRef: string;
  /** Килограммы. */
  weight: number;
  seats: number;
  /** Объявленная стоимость, гривны. */
  declared: number;
  description: string;
  /** Кто платит за доставку. */
  payer: 'Sender' | 'Recipient';
  /** Наложенный платёж, гривны; 0 — без него. */
  cod: number;
}

export interface NpCreated {
  ref: string;
  number: string;
  /** Стоимость доставки по расчёту Новой почты. */
  cost: number;
  eta: string;
}

/**
 * Создать накладную «отделение — отделение».
 *
 * Два шага, и оба нужны. Получателя нельзя вписать прямо в накладную
 * именем и телефоном: Нова пошта требует, чтобы он был заведён
 * контрагентом. Поэтому сначала сохраняется получатель — частное лицо,
 * потом накладная со ссылками на него.
 */
export async function npCreate(
  o: NpOptions,
  from: NpSenderPlace,
  w: NpNewWaybill,
  now: Date = new Date(),
): Promise<NpCreated> {
  const phone = npDigits(w.phone);
  const saved = await npCall(o, 'Counterparty', 'save', {
    CounterpartyType: 'PrivatePerson',
    CounterpartyProperty: 'Recipient',
    FirstName: w.firstName,
    MiddleName: '',
    LastName: w.lastName,
    Phone: phone,
    Email: '',
    CityRef: w.cityRef,
  });
  const recipient = saved[0] ?? {};
  const recipientRef = pick(recipient, 'Ref');
  const contactData = (recipient['ContactPerson'] as { data?: Row[] } | undefined)?.data;
  const contactRef = pick((Array.isArray(contactData) ? contactData[0] : undefined) ?? {}, 'Ref');
  if (!recipientRef || !contactRef) throw new NpError('bad_response');

  const props: Row = {
    PayerType: w.payer,
    PaymentMethod: 'Cash',
    DateTime: npDate(now),
    CargoType: 'Parcel',
    Weight: String(w.weight),
    ServiceType: 'WarehouseWarehouse',
    SeatsAmount: String(w.seats),
    Description: w.description,
    Cost: String(Math.round(w.declared)),
    CitySender: from.cityRef,
    Sender: from.senderRef,
    SenderAddress: from.warehouseRef,
    ContactSender: from.contactRef,
    SendersPhone: from.phone,
    CityRecipient: w.cityRef,
    Recipient: recipientRef,
    RecipientAddress: w.warehouseRef,
    ContactRecipient: contactRef,
    RecipientsPhone: phone,
  };
  if (w.cod > 0) {
    // Наложенный платёж: деньги возвращаются отправителю, обратную
    // доставку денег оплачивает получатель.
    props['BackwardDeliveryData'] = [
      { PayerType: 'Recipient', CargoType: 'Money', RedeliveryString: String(Math.round(w.cod)) },
    ];
  }
  const rows = await npCall(o, 'InternetDocument', 'save', props, 40_000);
  const doc = rows[0] ?? {};
  const number = pick(doc, 'IntDocNumber');
  if (!number) throw new NpError('bad_response');
  return { ref: pick(doc, 'Ref'), number, cost: num(doc['CostOnSite']), eta: pick(doc, 'EstimatedDeliveryDate') };
}

/** Отказ Новой почты словами для оператора. */
export function npFailureText(err: unknown): string {
  if (!(err instanceof NpError)) return 'Не вдалося звернутися до Нової пошти';
  if (err.reason === 'bad_key') return 'Нова пошта не прийняла ключ API — перевірте його в інтеграціях';
  if (err.reason === 'rate') return 'Нова пошта просить зачекати: забагато запитів. Спробуйте за хвилину';
  if (err.reason === 'network') return 'Не вдалося звʼязатися з Новою поштою';
  if (err.reason === 'bad_response') return 'Нова пошта відповіла незрозуміло. Перевірте в кабінеті Нової пошти, чи накладна створена';
  return err.detail.length ? `Нова пошта: ${err.detail.join('; ')}` : 'Нова пошта відмовила без пояснення';
}
