import type { FastifyInstance } from 'fastify';
import {
  NpError,
  decryptJson,
  encryptJson,
  npCities,
  npContacts,
  npCreate,
  npDigits,
  npDocuments,
  npFailureText,
  npNumber,
  npRoot,
  npSamePhone,
  npSenders,
  npTrack,
  npWarehouses,
  withTenant,
  type NpDocument,
  type NpOptions,
  type NpParcel,
  type Pool,
} from '@omnidesk/core';
import { channelScope } from './scope.js';

/**
 * Нова пошта в карточке клиента.
 *
 * Три вещи, ради которых оператор сейчас уходит из разговора в кабинет
 * Новой почты:
 * — найти посылки клиента. Берутся отправки компании за последние дни
 *   и отбираются по телефону из карточки; ключей может быть несколько,
 *   смотрим во всех;
 * — проверить накладную по номеру — любую, не только свою;
 * — создать накладную, не переписывая имя и телефон руками.
 *
 * Список отправок кэшируется на несколько минут: у метода Новой почты
 * нет фильтра по телефону, список читается целиком, и делать это на
 * каждое открытие карточки значило бы упереться в её ограничение
 * запросов в разгар рабочего дня.
 */

interface NpDeps {
  pool: Pool;
  masterKey: Buffer;
  requireAuth: (req: unknown) => { tenantId: string; userId: string } | null;
  fetchImpl?: typeof fetch;
}

interface SenderInfo {
  senderRef?: string;
  senderName?: string;
  contactRef?: string;
  contactName?: string;
  phone?: string;
  cityRef?: string;
  cityName?: string;
  warehouseRef?: string;
  warehouseName?: string;
}

interface AccountRow {
  id: string;
  title: string;
  key_enc: Buffer;
  key_hint: string;
  sender: SenderInfo;
  last_error: string | null;
}

const auth401 = { error: 'unauthorized' };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** За сколько дней смотрим отправки, когда ищем посылки клиента. */
const LOOKBACK_DAYS = 60;
/** Сколько живёт прочитанный список отправок одного ключа. */
const DOCS_TTL_MS = 5 * 60_000;
const ACCOUNTS_MAX = 10;

function hint(key: string): string {
  const tail = key.trim().slice(-4);
  return tail ? `…${tail}` : '';
}

/** Готов ли отправитель: без города и отделения накладную не создать. */
function senderReady(s: SenderInfo): boolean {
  return Boolean(s.senderRef && s.contactRef && s.phone && s.cityRef && s.warehouseRef);
}

function publicAccount(a: AccountRow) {
  const s = a.sender ?? {};
  return {
    id: a.id,
    title: a.title,
    keyHint: a.key_hint,
    sender: {
      name: s.senderName ?? '',
      contact: s.contactName ?? '',
      phone: s.phone ?? '',
      city: s.cityName ?? '',
      warehouse: s.warehouseName ?? '',
    },
    canCreate: senderReady(s),
    lastError: a.last_error,
  };
}

/** Посылка в том виде, в каком её получает кабинет. */
interface ParcelView {
  number: string;
  /** created — создана у нас, manual — привязана руками, found — найдена по телефону. */
  source: 'created' | 'manual' | 'found';
  account: string;
  date: string;
  status: string;
  group: string;
  missing: boolean;
  cityTo: string;
  placeTo: string;
  eta: string;
  receivedAt: string;
  declared: number;
  cost: number;
  cod: number;
  recipient: string;
  description: string;
}

export function registerNovaPoshta(app: FastifyInstance, deps: NpDeps): void {
  const { pool, masterKey, requireAuth } = deps;
  const root = npRoot(process.env);

  async function accounts(tenantId: string): Promise<AccountRow[]> {
    return withTenant(pool, tenantId, async (db) => {
      const { rows } = await db.query<AccountRow>(
        `SELECT id, title, key_enc, key_hint, sender, last_error
           FROM np_accounts WHERE tenant_id = $1 ORDER BY created_at, id`,
        [tenantId],
      );
      return rows;
    });
  }

  function client(tenantId: string, a: AccountRow): NpOptions | null {
    try {
      const { key } = decryptJson<{ key: string }>(masterKey, tenantId, a.key_enc);
      return key ? { apiKey: key, root, ...(deps.fetchImpl ? { fetchImpl: deps.fetchImpl } : {}) } : null;
    } catch {
      return null;
    }
  }

  async function remember(tenantId: string, id: string, error: string | null): Promise<void> {
    await withTenant(pool, tenantId, async (db) => {
      await db.query(`UPDATE np_accounts SET last_error = $3 WHERE tenant_id = $1 AND id = $2`, [tenantId, id, error]);
    });
  }

  /** Ответ на отказ Новой почты: её слова — оператору, 502 — только если не достучались. */
  function refuse(reply: { code: (n: number) => { send: (b: unknown) => unknown } }, err: unknown) {
    const ours = !(err instanceof NpError) || err.reason === 'network' || err.reason === 'bad_response';
    return reply.code(ours ? 502 : 422).send({ error: 'np_failed', detail: npFailureText(err) });
  }

  // ── Ключи ──────────────────────────────────────────────────────

  app.get('/settings/novaposhta', async (req, reply) => {
    const a = requireAuth(req);
    if (!a) return reply.code(401).send(auth401);
    return { accounts: (await accounts(a.tenantId)).map(publicAccount) };
  });

  app.post<{ Body: { title?: string; apiKey?: string } }>('/settings/novaposhta', async (req, reply) => {
    const a = requireAuth(req);
    if (!a) return reply.code(401).send(auth401);

    const apiKey = String(req.body?.apiKey ?? '').trim();
    if (!/^[0-9a-zA-Z]{20,64}$/.test(apiKey)) return reply.code(400).send({ error: 'bad_key' });
    const existing = await accounts(a.tenantId);
    if (existing.length >= ACCOUNTS_MAX) return reply.code(400).send({ error: 'too_many' });

    /* Ключ проверяется сразу, на том же запросе, который нужен и так:
       кто отправитель. Об опечатке человек узнаёт сейчас, а не когда
       клиент уже спросил, где посылка. */
    const np: NpOptions = { apiKey, root, ...(deps.fetchImpl ? { fetchImpl: deps.fetchImpl } : {}) };
    const sender: SenderInfo = {};
    try {
      const first = (await npSenders(np))[0];
      if (first) {
        sender.senderRef = first.ref;
        sender.senderName = first.name;
        const person = (await npContacts(np, first.ref))[0];
        if (person) {
          sender.contactRef = person.ref;
          sender.contactName = person.name;
          sender.phone = person.phone;
        }
      }
    } catch (err) {
      return refuse(reply, err);
    }

    const title = String(req.body?.title ?? '').trim().slice(0, 60) || sender.senderName?.slice(0, 60) || 'Нова пошта';
    const row = await withTenant(pool, a.tenantId, async (db) => {
      const { rows } = await db.query<AccountRow>(
        `INSERT INTO np_accounts (tenant_id, title, key_enc, key_hint, sender)
         VALUES ($1, $2, $3, $4, $5::jsonb)
         RETURNING id, title, key_enc, key_hint, sender, last_error`,
        [a.tenantId, title, encryptJson(masterKey, a.tenantId, { key: apiKey }), hint(apiKey), JSON.stringify(sender)],
      );
      return rows[0]!;
    });
    app.log.info({ tenantId: a.tenantId, accountId: row.id }, 'Ключ Новой почты добавлен');
    return publicAccount(row);
  });

  /** Откуда шлёт этот отправитель: город и отделение. */
  app.patch<{
    Params: { id: string };
    Body: { title?: string; cityRef?: string; cityName?: string; warehouseRef?: string; warehouseName?: string };
  }>('/settings/novaposhta/:id', async (req, reply) => {
    const a = requireAuth(req);
    if (!a) return reply.code(401).send(auth401);
    if (!UUID.test(req.params.id)) return reply.code(404).send({ error: 'not_found' });
    const acc = (await accounts(a.tenantId)).find((x) => x.id === req.params.id);
    if (!acc) return reply.code(404).send({ error: 'not_found' });

    const b = req.body ?? {};
    const sender: SenderInfo = { ...(acc.sender ?? {}) };
    if (b.cityRef !== undefined || b.warehouseRef !== undefined) {
      if (!UUID.test(String(b.cityRef ?? '')) || !UUID.test(String(b.warehouseRef ?? ''))) {
        return reply.code(400).send({ error: 'bad_place' });
      }
      sender.cityRef = String(b.cityRef);
      sender.cityName = String(b.cityName ?? '').slice(0, 200);
      sender.warehouseRef = String(b.warehouseRef);
      sender.warehouseName = String(b.warehouseName ?? '').slice(0, 300);
    }
    const title = b.title === undefined ? acc.title : String(b.title).trim().slice(0, 60) || acc.title;

    await withTenant(pool, a.tenantId, async (db) => {
      await db.query(
        `UPDATE np_accounts SET title = $3, sender = $4::jsonb WHERE tenant_id = $1 AND id = $2`,
        [a.tenantId, acc.id, title, JSON.stringify(sender)],
      );
    });
    return publicAccount({ ...acc, title, sender });
  });

  app.delete<{ Params: { id: string } }>('/settings/novaposhta/:id', async (req, reply) => {
    const a = requireAuth(req);
    if (!a) return reply.code(401).send(auth401);
    if (!UUID.test(req.params.id)) return reply.code(404).send({ error: 'not_found' });
    await withTenant(pool, a.tenantId, async (db) => {
      await db.query(`DELETE FROM np_accounts WHERE tenant_id = $1 AND id = $2`, [a.tenantId, req.params.id]);
    });
    docsCache.delete(req.params.id);
    return { ok: true };
  });

  // ── Справочники для формы ─────────────────────────────────────

  /** Ключ, которым идти в справочники: указанный или первый. */
  async function anyClient(tenantId: string, accountId?: string): Promise<{ acc: AccountRow; np: NpOptions } | null> {
    const list = await accounts(tenantId);
    const acc = (accountId && list.find((x) => x.id === accountId)) || list[0];
    const np = acc && client(tenantId, acc);
    return acc && np ? { acc, np } : null;
  }

  app.get<{ Querystring: { q?: string; account?: string } }>('/np/cities', async (req, reply) => {
    const a = requireAuth(req);
    if (!a) return reply.code(401).send(auth401);
    const c = await anyClient(a.tenantId, req.query.account);
    if (!c) return reply.code(400).send({ error: 'not_connected' });
    try {
      return { cities: await npCities(c.np, String(req.query.q ?? '').slice(0, 60)) };
    } catch (err) {
      return refuse(reply, err);
    }
  });

  app.get<{ Querystring: { city?: string; q?: string; account?: string } }>('/np/warehouses', async (req, reply) => {
    const a = requireAuth(req);
    if (!a) return reply.code(401).send(auth401);
    if (!UUID.test(String(req.query.city ?? ''))) return reply.code(400).send({ error: 'bad_city' });
    const c = await anyClient(a.tenantId, req.query.account);
    if (!c) return reply.code(400).send({ error: 'not_connected' });
    try {
      return { warehouses: await npWarehouses(c.np, String(req.query.city), String(req.query.q ?? '').slice(0, 60)) };
    } catch (err) {
      return refuse(reply, err);
    }
  });

  // ── Посылки клиента ───────────────────────────────────────────

  const docsCache = new Map<string, { at: number; docs: NpDocument[]; truncated: boolean }>();

  async function docsOf(tenantId: string, acc: AccountRow, fresh: boolean) {
    const hit = docsCache.get(acc.id);
    if (hit && !fresh && Date.now() - hit.at < DOCS_TTL_MS) return hit;
    const np = client(tenantId, acc);
    if (!np) throw new NpError('bad_key');
    const got = await npDocuments(np, LOOKBACK_DAYS);
    const entry = { at: Date.now(), ...got };
    docsCache.set(acc.id, entry);
    return entry;
  }

  /** Диалог, его клиент и телефон — с проверкой, что диалог виден человеку. */
  async function contactOf(tenantId: string, userId: string, conversationId: string) {
    if (!UUID.test(conversationId)) return null;
    return withTenant(pool, tenantId, async (db) => {
      const { rows } = await db.query<{ contact_id: string; phone: string | null; name: string | null }>(
        `SELECT ct.id AS contact_id, ct.phone_e164 AS phone, ct.display_name AS name
           FROM conversations c
           JOIN contacts ct ON ct.id = c.contact_id
          WHERE c.id = $1 AND ${channelScope('c.channel_id', '$2')}`,
        [conversationId, userId],
      );
      return rows[0] ?? null;
    });
  }

  function view(
    number: string,
    source: ParcelView['source'],
    account: string,
    doc: NpDocument | undefined,
    live: NpParcel | undefined,
  ): ParcelView {
    return {
      number,
      source,
      account,
      date: doc?.date ?? '',
      status: live?.status || doc?.state || '',
      group: live?.group ?? 'unknown',
      missing: live?.missing ?? false,
      cityTo: live?.cityTo || doc?.cityTo || '',
      placeTo: live?.placeTo || doc?.placeTo || '',
      eta: live?.eta ?? '',
      receivedAt: live?.receivedAt ?? '',
      declared: live?.declared || doc?.declared || 0,
      cost: live?.cost || doc?.cost || 0,
      cod: live?.cod || doc?.cod || 0,
      recipient: live?.recipient || doc?.recipient || '',
      description: doc?.description ?? '',
    };
  }

  app.get<{ Params: { id: string }; Querystring: { fresh?: string } }>(
    '/conversations/:id/parcels',
    async (req, reply) => {
      const a = requireAuth(req);
      if (!a) return reply.code(401).send(auth401);
      const who = await contactOf(a.tenantId, a.userId, req.params.id);
      if (!who) return reply.code(404).send({ error: 'conversation_not_found' });

      const list = await accounts(a.tenantId);
      if (!list.length) return { connected: false, parcels: [], accounts: [] };

      const pinned = await withTenant(pool, a.tenantId, async (db) => {
        const { rows } = await db.query<{ number: string; source: 'created' | 'manual'; account_id: string | null; created_at: Date }>(
          `SELECT number, source, account_id, created_at FROM np_parcels
            WHERE tenant_id = $1 AND contact_id = $2 ORDER BY created_at DESC LIMIT 50`,
          [a.tenantId, who.contact_id],
        );
        return rows;
      });

      /* Отправки компании по телефону клиента — во всех ключах. Отказ
         одного ключа не прячет найденное в остальных: причина
         показывается строкой, а список остаётся. */
      const found: Array<{ doc: NpDocument; acc: AccountRow }> = [];
      const problems: string[] = [];
      let truncated = false;
      if (who.phone) {
        for (const acc of list) {
          try {
            const got = await docsOf(a.tenantId, acc, req.query.fresh === '1');
            truncated = truncated || got.truncated;
            for (const doc of got.docs) {
              if (doc.phones.some((p) => npSamePhone(p, who.phone))) found.push({ doc, acc });
            }
            if (acc.last_error) await remember(a.tenantId, acc.id, null);
          } catch (err) {
            const text = npFailureText(err);
            problems.push(`${acc.title}: ${text}`);
            if (err instanceof NpError && err.reason === 'bad_key') await remember(a.tenantId, acc.id, text);
          }
        }
      }

      const byNumber = new Map<string, { source: ParcelView['source']; account: string; doc?: NpDocument }>();
      for (const p of pinned) {
        byNumber.set(p.number, { source: p.source, account: list.find((x) => x.id === p.account_id)?.title ?? '' });
      }
      for (const f of found) {
        const had = byNumber.get(f.doc.number);
        byNumber.set(f.doc.number, { source: had?.source ?? 'found', account: f.acc.title, doc: f.doc });
      }

      // Живое состояние — одним запросом на все номера.
      let live = new Map<string, NpParcel>();
      const numbers = [...byNumber.keys()].slice(0, 100);
      const np = client(a.tenantId, list[0]!);
      if (numbers.length && np) {
        try {
          live = new Map((await npTrack(np, numbers, who.phone)).map((p) => [p.number, p]));
        } catch (err) {
          // Та же причина уже названа у ключа — второй раз её не пишем.
          const text = npFailureText(err);
          if (!problems.some((p) => p.endsWith(text))) problems.push(text);
        }
      }

      const parcels = numbers
        .map((n) => {
          const e = byNumber.get(n)!;
          return view(n, e.source, e.account, e.doc, live.get(n));
        })
        .sort((x, y) => (x.group === 'received' ? 1 : 0) - (y.group === 'received' ? 1 : 0));

      return {
        connected: true,
        phone: who.phone ?? '',
        parcels,
        truncated,
        days: LOOKBACK_DAYS,
        problems,
        accounts: list.map((x) => ({ id: x.id, title: x.title, canCreate: senderReady(x.sender ?? {}) })),
      };
    },
  );

  /** Проверить накладную по номеру — любую, не только свою. С pin — привязать к клиенту. */
  app.post<{ Params: { id: string }; Body: { number?: string; pin?: boolean } }>(
    '/conversations/:id/parcels/check',
    async (req, reply) => {
      const a = requireAuth(req);
      if (!a) return reply.code(401).send(auth401);
      const number = npNumber(req.body?.number);
      if (!number) return reply.code(400).send({ error: 'bad_number' });
      const who = await contactOf(a.tenantId, a.userId, req.params.id);
      if (!who) return reply.code(404).send({ error: 'conversation_not_found' });
      const c = await anyClient(a.tenantId);
      if (!c) return reply.code(400).send({ error: 'not_connected' });

      let found: NpParcel | undefined;
      try {
        found = (await npTrack(c.np, [number], who.phone))[0];
      } catch (err) {
        return refuse(reply, err);
      }
      if (!found || found.missing) return reply.code(404).send({ error: 'parcel_not_found' });

      if (req.body?.pin) {
        await withTenant(pool, a.tenantId, async (db) => {
          await db.query(
            `INSERT INTO np_parcels (tenant_id, contact_id, number, source, created_by)
             VALUES ($1, $2, $3, 'manual', $4)
             ON CONFLICT (tenant_id, contact_id, number) DO NOTHING`,
            [a.tenantId, who.contact_id, number, a.userId],
          );
        });
      }
      return { parcel: view(number, 'manual', '', undefined, found), pinned: Boolean(req.body?.pin) };
    },
  );

  app.delete<{ Params: { id: string; number: string } }>(
    '/conversations/:id/parcels/:number',
    async (req, reply) => {
      const a = requireAuth(req);
      if (!a) return reply.code(401).send(auth401);
      const number = npNumber(req.params.number);
      const who = await contactOf(a.tenantId, a.userId, req.params.id);
      if (!who || !number) return reply.code(404).send({ error: 'not_found' });
      await withTenant(pool, a.tenantId, async (db) => {
        // Открепляется только связь у нас: сама накладная в Новой почте остаётся.
        await db.query(
          `DELETE FROM np_parcels WHERE tenant_id = $1 AND contact_id = $2 AND number = $3`,
          [a.tenantId, who.contact_id, number],
        );
      });
      return { ok: true };
    },
  );

  // ── Создание накладной ────────────────────────────────────────

  app.post<{
    Params: { id: string };
    Body: {
      account?: string; firstName?: string; lastName?: string; phone?: string;
      cityRef?: string; warehouseRef?: string; weight?: number; seats?: number;
      declared?: number; description?: string; payer?: string; cod?: number;
    };
  }>('/conversations/:id/parcels', async (req, reply) => {
    const a = requireAuth(req);
    if (!a) return reply.code(401).send(auth401);
    const who = await contactOf(a.tenantId, a.userId, req.params.id);
    if (!who) return reply.code(404).send({ error: 'conversation_not_found' });

    const b = req.body ?? {};
    const firstName = String(b.firstName ?? '').trim().slice(0, 40);
    const lastName = String(b.lastName ?? '').trim().slice(0, 40);
    const phone = npDigits(b.phone);
    const description = String(b.description ?? '').trim().slice(0, 100);
    const weight = Number(b.weight);
    const seats = Math.floor(Number(b.seats ?? 1));
    const declared = Number(b.declared);
    const cod = Number(b.cod ?? 0);

    /* Всё, что можно проверить у себя, проверяем до Новой почты: её
       отказ приходит одной строкой на всю форму, а человеку нужно
       знать, какое поле поправить. */
    const bad =
      !firstName || !lastName ? 'name'
      : phone.length < 10 || phone.length > 13 ? 'phone'
      : !UUID.test(String(b.cityRef ?? '')) || !UUID.test(String(b.warehouseRef ?? '')) ? 'place'
      : !(weight >= 0.1 && weight <= 1000) ? 'weight'
      : !(seats >= 1 && seats <= 50) ? 'seats'
      : !(declared >= 1 && declared <= 10_000_000) ? 'declared'
      : !(cod >= 0 && cod <= 10_000_000) ? 'cod'
      : !description ? 'description'
      : '';
    if (bad) return reply.code(400).send({ error: 'bad_field', field: bad });

    const list = await accounts(a.tenantId);
    const acc = (b.account && list.find((x) => x.id === b.account)) || list.find((x) => senderReady(x.sender ?? {}));
    if (!acc) return reply.code(400).send({ error: list.length ? 'sender_not_ready' : 'not_connected' });
    const s = acc.sender ?? {};
    const np = client(a.tenantId, acc);
    if (!senderReady(s) || !np) return reply.code(400).send({ error: 'sender_not_ready' });

    try {
      const made = await npCreate(
        np,
        { senderRef: s.senderRef!, contactRef: s.contactRef!, phone: s.phone!, cityRef: s.cityRef!, warehouseRef: s.warehouseRef! },
        {
          firstName, lastName, phone, cityRef: String(b.cityRef), warehouseRef: String(b.warehouseRef),
          weight, seats, declared, description, payer: b.payer === 'Recipient' ? 'Recipient' : 'Sender', cod,
        },
      );
      await withTenant(pool, a.tenantId, async (db) => {
        await db.query(
          `INSERT INTO np_parcels (tenant_id, contact_id, number, account_id, source, created_by)
           VALUES ($1, $2, $3, $4, 'created', $5)
           ON CONFLICT (tenant_id, contact_id, number) DO NOTHING`,
          [a.tenantId, who.contact_id, made.number, acc.id, a.userId],
        );
      });
      // Новая накладная должна появиться в списке сразу, а не через пять минут.
      docsCache.delete(acc.id);
      app.log.info({ tenantId: a.tenantId, accountId: acc.id, number: made.number }, 'Накладная Новой почты создана');
      return { number: made.number, cost: made.cost, eta: made.eta };
    } catch (err) {
      app.log.warn(
        { tenantId: a.tenantId, accountId: acc.id, reason: err instanceof NpError ? err.reason : 'error' },
        'Накладная Новой почты не создана',
      );
      return refuse(reply, err);
    }
  });
}
