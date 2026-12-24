import type { FastifyInstance } from 'fastify';
import {
  CRM_SETTINGS_DEFAULT,
  parseSla,
  parseCrmSettings,
  recordEvent,
  systemStatusFor,
  withSystem,
  validateSteps,
  withTenant,
  zohoRecordUrl,
  type Pool,
  type StatusKind,
} from '@omnidesk/core';
import { channelScope } from './scope.js';

/**
 * Рабочее место оператора: список диалогов с фильтрами, карточка контакта,
 * заметки, правила бота.
 *
 * Ключевое отличие от прежней ручки /conversations — фильтры. Оператор
 * не работает со всем потоком: он работает со своим срезом. «Мои открытые»
 * и «ничьи» — два разных экрана, и без них список из трёхсот диалогов
 * бесполезен одинаково при любом дизайне.
 */

interface Auth {
  tenantId: string;
  userId: string;
}

export interface InboxDeps {
  pool: Pool;
  requireAuth: (req: unknown) => Auth | null;
  /**
   * Сообщить провайдеру, что диалог прочитан.
   *
   * Оператор ответил в Rozmovio, а в телефоне владельца чат всё ещё
   * подсвечен непрочитанным: провайдер об этом не знает. Отметку ставит
   * тот, у кого есть доступ к каналу, — очередь исходящих.
   */
  markReadUpstream?: (task: {
    tenantId: string;
    conversationId: string;
  }) => void;
  /**
   * Рассказать вебхукам клиента о том, что диалог изменился.
   *
   * Передача чата, статус и закрытие случаются в кабинете, а не в
   * переписке: воркеру о них узнать неоткуда.
   */
  hook?: (tenantId: string, event: string, data: Record<string, unknown>) => void;
  /** Записать карточку CRM на того, кто взял диалог. */
  crmOwner?: (task: {
    tenantId: string;
    contactId: string;
    conversationId: string;
    ownerEmail: string;
  }) => void;
}

/** Сколько «без ответа» ещё считается ожиданием, а не хвостом. */
const FRESH = `interval '72 hours'`;

/**
 * С какого момента клиент без ответа: первое входящее после нашего
 * последнего ответа.
 *
 * Ответ — это не только сообщение. Состоявшийся разговор по телефону —
 * тоже ответ, кто бы ни позвонил: клиент написал, с ним поговорили, и
 * считать его «ждущим» дальше значит держать в очереди того, кому уже
 * ответили голосом.
 */
const UNANSWERED =
  `(SELECT min(m.sent_at) FROM messages m
     WHERE m.conversation_id = c.id AND m.kind = 'message'
       AND m.direction = 'in'
       AND m.sent_at > coalesce(
         (SELECT max(o.sent_at) FROM messages o
           WHERE o.conversation_id = c.id
             AND ((o.kind = 'message' AND o.direction = 'out')
               OR (o.kind = 'call' AND o.content->>'result' = 'answered')
               -- SMS клиенту — тоже ответ, если оно ушло.
               OR (o.kind = 'sms' AND o.status <> 'failed'))),
         '-infinity'::timestamptz))`;

export function registerInbox(app: FastifyInstance, deps: InboxDeps): void {
  const { pool, requireAuth, markReadUpstream, crmOwner, hook } = deps;
  const auth401 = { error: 'unauthorized' } as const;

  // ── Список диалогов ───────────────────────────────────────────────
  app.get<{
    Querystring: {
      id?: string;
      status?: string;
      statusId?: string;
      assignee?: string;
      channelId?: string;
      tag?: string;
      q?: string;
      limit?: string;
      /** recent — лента по свежести вместо очереди. */
      order?: string;
      /** 1 — только диалоги с непрочитанным. */
      unread?: string;
      /** Диалог, который открыт сейчас: он остаётся в списке и прочитанным. */
      keep?: string;
    };
  }>('/conversations', async (req, reply) => {
    const auth = requireAuth(req);
    if (!auth) return reply.code(401).send(auth401);

    const q = req.query ?? {};
    const where: string[] = [];
    const params: unknown[] = [];
    const push = (value: unknown) => {
      params.push(value);
      return '$' + params.length;
    };

    /*
     * Фильтры принимают список значений через запятую, а не одно
     * значение. Вопрос «что у меня в Telegram и в WhatsApp» — такой же
     * обычный, как «что у меня в Telegram», и заставлять смотреть его
     * в два захода значит заставлять держать первый ответ в голове.
     *
     * Внутри одного фильтра значения складываются через ИЛИ, разные
     * фильтры — через И. Это единственная раскладка, которая читается
     * как человеческая фраза: «мои или ничьи диалоги в этих двух
     * каналах».
     */
    const many = (v?: string) =>
      String(v ?? '')
        .split(',')
        .map((x) => x.trim())
        .filter(Boolean);

    const UUID = /^[0-9a-f-]{36}$/i;

    // Статус. «Закрытые» — отдельная вкладка, потому что закрытых со
    // временем становится на порядок больше, чем активных.
    if (q.status === 'closed') where.push(`c.status = 'resolved'`);
    else if (q.status === 'open') where.push(`c.status <> 'resolved'`);
    else if (q.status && q.status !== 'all') where.push(`c.status = ${push(q.status)}::text`);

    // Ответственный: «мои», «ничьи» и поимённо, в любом сочетании.
    const who = many(q.assignee).filter((v) => v !== 'all');
    if (who.length) {
      const or: string[] = [];
      const ids = who.map((v) => (v === 'me' ? auth.userId : v)).filter((v) => UUID.test(v));
      if (who.includes('none')) or.push(`c.assignee_id IS NULL`);
      if (ids.length) or.push(`c.assignee_id = ANY(${push(ids)}::uuid[])`);
      // Прислали только мусор — показывать всё было бы обманом: человек
      // видел бы список, не соответствующий выбранному фильтру.
      where.push(or.length ? '(' + or.join(' OR ') + ')' : 'false');
    }

    const channels = many(q.channelId).filter((v) => UUID.test(v));
    if (channels.length) where.push(`c.channel_id = ANY(${push(channels)}::uuid[])`);

    /*
     * Только непрочитанные. Открытый диалог становится прочитанным в ту
     * же секунду, и без оговорки он исчезал бы из списка прямо под
     * рукой — человек открыл разговор, а строка пропала. Поэтому тот,
     * что открыт сейчас, остаётся в списке, пока из него не уйдут.
     */
    if (q.unread === '1') {
      where.push(
        q.keep && UUID.test(q.keep)
          ? `(c.unread_count > 0 OR c.id = ${push(q.keep)}::uuid)`
          : `c.unread_count > 0`,
      );
    }

    /*
     * Один диалог по номеру. Нужен, чтобы из отчёта можно было
     * провалиться в конкретную переписку: без этого «двенадцать
     * просрочек» остаются цифрой, которую не с чем сопоставить.
     * Доступ к каналу проверяется ниже как обычно — номер в адресе не
     * открывает чужой диалог.
     */
    if (q.id && UUID.test(q.id)) where.push(`c.id = ${push(q.id)}::uuid`);

    /*
     * Свой статус. Фильтр отдельный от системного намеренно: «Відкриті»
     * и «Чекаємо оплату» — это разные вопросы, и выбор одного не должен
     * отменять другой. Значение none — «без своего статуса»: без него
     * нельзя найти забытые диалоги, которым статус так и не поставили.
     */
    const stats = many(q.statusId);
    if (stats.length) {
      const or: string[] = [];
      const ids = stats.filter((v) => UUID.test(v));
      if (stats.includes('none')) or.push(`c.status_id IS NULL`);
      if (ids.length) or.push(`c.status_id = ANY(${push(ids)}::uuid[])`);
      where.push(or.length ? '(' + or.join(' OR ') + ')' : 'false');
    }

    // Доступ к каналам. Условие идёт последним, но действует раньше
    // всех фильтров: оператор с ограниченным списком не увидит чужой
    // канал ни выбрав его в фильтре, ни поиском по имени.
    where.push(channelScope('c.channel_id', push(auth.userId)));

    // Метки: диалог подходит, если на нём есть хоть одна из выбранных.
    const tags = many(q.tag);
    if (tags.length) where.push(`c.tags && ${push(tags)}::text[]`);

    // Поиск по имени и телефону. ILIKE, а не полнотекстовый индекс:
    // на объёмах одного клиента это дешевле и не требует словарей,
    // а на больших под это уже есть индекс по tenant_id.
    if (q.q && q.q.trim()) {
      const like = push('%' + q.q.trim() + '%');
      where.push(`(ct.display_name ILIKE ${like}::text OR ct.phone_e164 ILIKE ${like}::text)`);
    }

    const limit = Math.min(Math.max(Number(q.limit ?? 60) || 60, 1), 200);

    /*
     * Очередь. В открытых первым стоит тот, кто ждёт дольше всех, а не
     * тот, кто написал последним: по свежести наверху оказывался
     * клиент, которому только что ответили, а тот, кто ждёт сорок
     * минут, уезжал вниз с каждым новым сообщением.
     *
     * В закрытых и в поиске порядок прежний, по свежести: там ищут
     * разговор, а не решают, кому отвечать.
     */
    const queue = q.status === 'open' && !(q.q && q.q.trim()) && q.order !== 'recent';
    /*
     * Три полки очереди. Сверху те, кто ждёт недавно, — дольше всех
     * первым. Под ними разговоры, где ответ за клиентом. В самом низу
     * хвост: без ответа больше трёх дней. Раньше хвост стоял первым —
     * «ждёт 88 дней» честно был самым долгим ожиданием — и вчерашний
     * клиент оказывался под тридцатью строками трёхмесячной давности.
     */
    const QUEUE_ORDER =
      `(CASE WHEN x.unanswered_since IS NULL THEN 1
             WHEN x.unanswered_since > now() - ${FRESH} THEN 0 ELSE 2 END),
       (CASE WHEN x.unanswered_since > now() - ${FRESH} THEN x.unanswered_since END) ASC NULLS LAST`;

    const rows = await withTenant(pool, auth.tenantId, async (db) => {
      const { rows } = await db.query(
        `SELECT x.*,
                -- Ждёт — это недавно. Разговор, где клиент написал и ему
                -- не ответили три дня назад и раньше, уже не очередь, а
                -- хвост: либо на «дякую» отвечать было нечего, либо его
                -- упустили, и минутный таймер там ничего не решает.
                CASE WHEN x.unanswered_since > now() - ${FRESH}
                     THEN x.unanswered_since END AS waiting_since
           FROM (
         SELECT c.id, c.status, c.status_id, c.last_message_at, c.unread_count, c.tags,
                cs.name AS status_name, cs.color AS status_color, cs.kind AS status_kind,
                c.window_expires_at, c.window_type, c.assignee_id, c.bot_enabled,
                c.human_replied_at,
                ct.id AS contact_id, ct.display_name, ct.phone_e164,
                (ct.avatar_url IS NOT NULL) AS has_avatar,
                ch.id AS channel_id, ch.type AS channel_type,
                ch.display_name AS channel_name,
                u.full_name AS assignee_name, u.email AS assignee_email,
                -- В строке списка стоят только слова: заметка команды
                -- и отметка о звонке выглядели бы репликой клиента.
                -- Они стоят последними в ленте, но разговора не двигают.
                (SELECT m.content->>'text' FROM messages m
                  WHERE m.conversation_id = c.id AND m.kind = 'message'
                  ORDER BY m.sent_at DESC LIMIT 1) AS preview,
                -- Кто сказал последним: по нему список пишет «Ви:» перед
                -- превью и ставит «відповіли» вместо времени.
                (SELECT m.direction FROM messages m
                  WHERE m.conversation_id = c.id AND m.kind = 'message'
                  ORDER BY m.sent_at DESC LIMIT 1) AS last_direction,
                -- С какого момента клиент без ответа: первое его
                -- сообщение после нашего последнего. Пусто — последнее
                -- слово за нами или разговор закрыт. Считается по тому,
                -- кто сказал последним, а не по «непрочитано»: открыть
                -- диалог и не ответить — это всё ещё «без ответа».
                CASE WHEN c.status = 'resolved' THEN NULL ELSE ${UNANSWERED} END AS unanswered_since
           FROM conversations c
           JOIN contacts ct ON ct.id = c.contact_id
           JOIN channels ch ON ch.id = c.channel_id
           LEFT JOIN users u ON u.id = c.assignee_id
           LEFT JOIN conversation_statuses cs ON cs.id = c.status_id
          ${where.length ? 'WHERE ' + where.join(' AND ') : ''}
         ) x
          ORDER BY ${queue ? QUEUE_ORDER + ', ' : ''}x.last_message_at DESC NULLS LAST
          LIMIT ${limit}`,
        params,
      );
      return rows;
    });

    return { conversations: rows };
  });

  // ── Счётчики для вкладок ──────────────────────────────────────────
  // Отдельной ручкой, а не полем в списке: счётчики нужны и тогда,
  // когда открыт другой срез, а тащить ради них весь список глупо.
  app.get('/conversations/counts', async (req, reply) => {
    const auth = requireAuth(req);
    if (!auth) return reply.code(401).send(auth401);

    const row = await withTenant(pool, auth.tenantId, async (db) => {
      const { rows } = await db.query(
        `SELECT
           count(*) FILTER (WHERE c.status <> 'resolved')                        AS open,
           count(*) FILTER (WHERE c.status <> 'resolved' AND c.assignee_id = $1) AS mine,
           count(*) FILTER (WHERE c.status <> 'resolved' AND c.assignee_id IS NULL) AS unassigned,
           count(*) FILTER (WHERE c.status = 'resolved')                         AS closed,
           coalesce(sum(c.unread_count) FILTER (WHERE c.status <> 'resolved'), 0) AS unread,
           -- Ждут ответа: последнее слово за клиентом, и сказано оно
           -- недавно. Хвост трёхмесячной давности в это число не идёт:
           -- «28 чекають» при трёх живых вопросах — это не сведение.
           count(*) FILTER (WHERE c.status <> 'resolved' AND
             ${UNANSWERED} > now() - ${FRESH})                                    AS waiting
         FROM conversations c
         WHERE ${channelScope('c.channel_id', '$1')}`,
        [auth.userId],
      );
      // Обещанное время первого ответа: по нему список решает, кто уже
      // ждёт дольше обещанного. Ноль — ничего не обещали.
      const { rows: t } = await db.query<{ sla: unknown }>(
        `SELECT sla FROM tenants WHERE id = $1 LIMIT 1`,
        [auth.tenantId],
      );
      return { ...(rows[0] ?? {}), promise_minutes: parseSla(t[0]?.sla).firstReplyMinutes };
    });

    return { counts: row };
  });

  /**
   * Коллеги — для передачи чата.
   *
   * Отдельно от /users, который открыт только администратору. Оператору
   * список людей нужен по работе: передать чат тому, кто разбирается, —
   * его повседневное действие, а не управление командой. Поэтому здесь
   * ровно то, чем подписывают выбор: имя и признак, что человек ещё
   * работает. Ни почты, ни времени последнего входа.
   */
  app.get('/teammates', async (req, reply) => {
    const auth = requireAuth(req);
    if (!auth) return reply.code(401).send(auth401);

    const rows = await withTenant(pool, auth.tenantId, async (db) => {
      const { rows } = await db.query<{ id: string; name: string }>(
        // Наблюдатель отвечать не может, и предлагать передать ему чат
        // значит обещать то, чего не будет.
        `SELECT id, coalesce(nullif(full_name, ''), email) AS name
           FROM users
          WHERE is_active AND role <> 'viewer'
          ORDER BY lower(coalesce(nullif(full_name, ''), email))`,
      );
      return rows;
    });

    return { users: rows };
  });

  /**
   * Метки, которые реально встречаются в диалогах.
   *
   * Отдельной ручкой, а не сбором из открытого списка: список показывает
   * страницу, а фильтр обязан знать про все метки — иначе нужной в нём
   * не окажется ровно тогда, когда она нужна.
   *
   * Считаем и количество: метка, поставленная однажды и забытая, не
   * должна занимать в списке то же место, что и рабочая.
   */
  app.get('/tags', async (req, reply) => {
    const auth = requireAuth(req);
    if (!auth) return reply.code(401).send(auth401);

    const rows = await withTenant(pool, auth.tenantId, async (db) => {
      const { rows } = await db.query<{ tag: string; n: string }>(
        `SELECT tag, count(*) AS n
           FROM conversations c, unnest(c.tags) AS tag
          WHERE ${channelScope('c.channel_id', '$1')}
          GROUP BY tag
          ORDER BY count(*) DESC, tag
          LIMIT 200`,
        [auth.userId],
      );
      return rows;
    });

    return { tags: rows.map((r) => ({ tag: r.tag, count: Number(r.n) })) };
  });

  // ── Изменение диалога: статус, ответственный, теги, бот ───────────
  app.patch<{
    Params: { id: string };
    Body: {
      status?: string;
      statusId?: string | null;
      assigneeId?: string | null;
      addTag?: string;
      removeTag?: string;
      botEnabled?: boolean;
      read?: boolean;
    };
  }>('/conversations/:id', async (req, reply) => {
    const auth = requireAuth(req);
    if (!auth) return reply.code(401).send(auth401);

    const b = req.body ?? {};
    if (b.status && !['open', 'pending', 'snoozed', 'resolved'].includes(b.status)) {
      return reply.code(400).send({ error: 'bad_status' });
    }

    const statusId = b.statusId === undefined ? undefined : b.statusId || null;

    // Настройки связки с CRM читаются, только когда меняется
    // ответственный: в остальных случаях они ни на что не влияют.
    const settings =
      b.assigneeId === undefined
        ? CRM_SETTINGS_DEFAULT
        : await withSystem(pool, 'настройки CRM', async (db) => {
            const { rows } = await db.query<{ crm: unknown }>(
              `SELECT crm FROM tenants WHERE id = $1 LIMIT 1`,
              [auth.tenantId],
            );
            return parseCrmSettings(rows[0]?.crm);
          });

    const updated = await withTenant(pool, auth.tenantId, async (db) => {
      const sets: string[] = [];
      const params: unknown[] = [req.params.id];
      const push = (v: unknown) => {
        params.push(v);
        return '$' + params.length;
      };

      /*
       * Род своего статуса читаем из справочника, а не берём с клиента:
       * присланный род означал бы, что закрытость диалога решает форма,
       * а не настройка, и один запрос мог бы положить закрытый статус в
       * открытую вкладку.
       */
      let custom: { kind: StatusKind } | undefined;
      if (statusId) {
        const { rows } = await db.query<{ kind: StatusKind }>(
          `SELECT kind FROM conversation_statuses WHERE id = $1::uuid LIMIT 1`,
          [statusId],
        );
        custom = rows[0];
      }

      if (b.status) {
        sets.push(`status = ${push(b.status)}::text`);
        // resolved_at ставим и снимаем вместе со статусом: иначе
        // переоткрытый диалог остаётся с датой закрытия и ломает отчёты.
        sets.push(b.status === 'resolved' ? `resolved_at = now()` : `resolved_at = NULL`);
        /*
         * Закрыли или открыли руками — свой статус снимаем. Он говорил
         * про прошлое состояние («Чекаємо оплату» на закрытом диалоге
         * читается как незакрытое дело), и оставить его значит показать
         * человеку два противоречащих слова в одной строке.
         */
        if (!statusId) sets.push(`status_id = NULL`);
      }

      /*
       * Свой статус. Системный ставится следом, из рода статуса, и
       * поэтому его нельзя прислать вместе со своим: иначе окажется, что
       * диалог с закрытым статусом лежит в открытых, и виноват будет
       * порядок полей в запросе.
       */
      if (statusId !== undefined) {
        if (statusId === null) {
          sets.push(`status_id = NULL`);
        } else {
          if (!custom) return 'bad_status_id' as const;
          sets.push(`status_id = ${push(statusId)}::uuid`);
          const sys = systemStatusFor(custom.kind);
          sets.push(`status = ${push(sys)}::text`);
          sets.push(
            sys === 'resolved' ? `resolved_at = coalesce(resolved_at, now())` : `resolved_at = NULL`,
          );
        }
      }
      if (b.assigneeId !== undefined) {
        sets.push(`assignee_id = ${push(b.assigneeId)}::uuid`);
      }
      if (b.addTag) sets.push(`tags = ARRAY(SELECT DISTINCT unnest(tags || ${push(b.addTag)}::text))`);
      if (b.removeTag) sets.push(`tags = array_remove(tags, ${push(b.removeTag)}::text)`);
      if (b.botEnabled !== undefined) sets.push(`bot_enabled = ${push(b.botEnabled)}::boolean`);
      if (b.read === true) sets.push(`unread_count = 0`);
      if (b.read === false) sets.push(`unread_count = GREATEST(unread_count, 1)`);

      if (!sets.length) return 'nothing' as const;

      // Изменять диалог можно только в своём канале: иначе оператор,
      // который его не видит, всё равно мог бы закрыть его по ссылке.
      const uid = push(auth.userId);
      const { rows: done } = await db.query<{
        channel_id: string;
        status: string;
        contact_id: string;
      }>(
        `UPDATE conversations c SET ${sets.join(', ')}
          WHERE c.id = $1 AND ${channelScope('c.channel_id', uid)}
          RETURNING c.channel_id, c.status, c.contact_id`,
        params,
      );
      const row = done[0];
      if (!row) return false;

      /*
       * События для отчётов — в той же транзакции, что и сама правка:
       * «закрыл, но в отчёт не попало» и «в отчёте закрыл, а диалог
       * открыт» одинаково плохи, и различать их потом нечем.
       *
       * Ключа повтора здесь нет намеренно: передать чат дважды — это
       * два разных события, а не повтор одного.
       */
      if (b.assigneeId !== undefined) {
        await recordEvent(db, auth.tenantId, {
          type: 'assign',
          conversationId: req.params.id,
          channelId: row.channel_id,
          userId: auth.userId,
          payload: { to: b.assigneeId ?? null, self: b.assigneeId === auth.userId },
        });

        /*
         * Ответственный в CRM — по почте нового ответственного, а не
         * того, кто передал: карточка должна попасть к тому, кто теперь
         * ведёт разговор. Снятие ответственного в CRM не трогаем:
         * «ничей» в чате — рабочее состояние, а «ничей» в CRM — потеря.
         */
        if (b.assigneeId && settings.ownerByEmail) {
          const { rows: who } = await db.query<{ email: string }>(
            `SELECT email FROM users WHERE id = $1::uuid LIMIT 1`,
            [b.assigneeId],
          );
          const email = who[0]?.email;
          if (email) {
            crmOwner?.({
              tenantId: auth.tenantId,
              contactId: row.contact_id,
              conversationId: req.params.id,
              ownerEmail: email,
            });
          }
        }
      }
      if (b.status || statusId !== undefined) {
        await recordEvent(db, auth.tenantId, {
          type: 'status',
          conversationId: req.params.id,
          channelId: row.channel_id,
          userId: auth.userId,
          payload: {
            status: row.status,
            statusId: statusId ?? null,
            resolved: row.status === 'resolved',
          },
        });
      }
      return { status: row.status, contactId: row.contact_id };
    });

    if (updated === 'bad_status_id') return reply.code(400).send({ error: 'bad_status_id' });
    if (!updated) return reply.code(404).send({ error: 'not_found' });

    /*
     * Наружу — после того, как правка записана, и никогда вместо неё.
     * Диалог передан потому, что оператор так решил; готовность чужого
     * сервера об этом услышать на это не влияет.
     */
    if (hook && typeof updated === 'object') {
      const about = { conversationId: req.params.id, contactId: updated.contactId };
      if (b.assigneeId !== undefined) {
        hook(auth.tenantId, 'conversation.assigned', { ...about, assigneeId: b.assigneeId ?? null });
      }
      if (b.status || statusId !== undefined) {
        hook(auth.tenantId, 'conversation.status', {
          ...about,
          status: updated.status,
          statusId: statusId ?? null,
        });
        // Закрытие — отдельное событие: на него подписываются те, кому
        // не нужен каждый переезд по воронке.
        if (updated.status === 'resolved') hook(auth.tenantId, 'conversation.closed', about);
      }
    }

    // Прочитано у нас — значит прочитано и там. Иначе владелец видит в
    // своём телефоне непрочитанный чат, на который уже ответили.
    if (b.read === true) {
      markReadUpstream?.({ tenantId: auth.tenantId, conversationId: req.params.id });
    }

    return { ok: true };
  });

  // ── Карточка контакта ─────────────────────────────────────────────
  app.get<{ Params: { id: string } }>('/conversations/:id/card', async (req, reply) => {
    const auth = requireAuth(req);
    if (!auth) return reply.code(401).send(auth401);

    const card = await withTenant(pool, auth.tenantId, async (db) => {
      const { rows: conv } = await db.query<{ contact_id: string }>(
        `SELECT contact_id FROM conversations c
          WHERE c.id = $1 AND ${channelScope('c.channel_id', '$2')}`,
        [req.params.id, auth.userId],
      );
      if (!conv[0]) return null;
      const contactId = conv[0].contact_id;

      const { rows: contact } = await db.query(
        `SELECT id, display_name, phone_e164, email, avatar_url, attributes,
                crm_kind, crm_module, crm_record_id, created_at
           FROM contacts WHERE id = $1`,
        [contactId],
      );
      const { rows: identities } = await db.query(
        `SELECT channel_type, external_id, raw_profile
           FROM contact_identities WHERE contact_id = $1`,
        [contactId],
      );
      const { rows: notes } = await db.query(
        `SELECT n.id, n.body, n.created_at, u.full_name AS author_name
           FROM contact_notes n
           LEFT JOIN users u ON u.id = n.author_id
          WHERE n.contact_id = $1
          ORDER BY n.created_at DESC LIMIT 50`,
        [contactId],
      );
      const { rows: stats } = await db.query(
        `SELECT count(*) AS messages,
                min(sent_at) AS first_at,
                max(sent_at) AS last_at
           FROM messages WHERE conversation_id = $1`,
        [req.params.id],
      );

      // Ссылка на карточку в CRM: собирается здесь, а не в браузере,
      // потому что адрес зависит от зоны Zoho, а её знает только сервер.
      const { rows: inst } = await db.query<{ api_domain: string }>(
        `SELECT api_domain FROM zoho_installations
          WHERE status = 'active' ORDER BY created_at DESC LIMIT 1`,
      );
      const c = contact[0] as
        | { crm_kind?: string; crm_module?: string; crm_record_id?: string }
        | undefined;

      /*
       * Карточка в Битриксе. Адрес портала лежит в подключении: у
       * коробки он свой, и собрать его из имени компании нельзя.
       */
      // Чья карточка, решает запись о клиенте, а не то, какая CRM
      // подключена: при подключённой Zoho номер карточки Битрикса иначе
      // превращался бы в ссылку на чужую запись в Zoho.
      let crmUrl =
        c?.crm_kind === 'bitrix24' || c?.crm_kind === 'pipedrive'
          ? null
          : zohoRecordUrl(inst[0]?.api_domain, c?.crm_module, c?.crm_record_id);
      if (!crmUrl && c?.crm_kind === 'bitrix24' && c?.crm_record_id) {
        const { rows: bx } = await db.query<{ title: string }>(
          `SELECT title FROM crm_connections WHERE kind = 'bitrix24' LIMIT 1`,
        );
        const host = bx[0]?.title ?? '';
        const mod =
          c.crm_module === 'lead' ? 'lead' : c.crm_module === 'company' ? 'company' : 'contact';
        if (host) crmUrl = `https://${host}/crm/${mod}/details/${c.crm_record_id}/`;
      }

      return {
        contact: contact[0] ?? null,
        identities,
        notes,
        stats: stats[0] ?? null,
        crmUrl,
        crmKind: c?.crm_kind ?? null,
      };
    });

    if (!card) return reply.code(404).send({ error: 'not_found' });
    return card;
  });

  // ── Правка контакта ───────────────────────────────────────────────
  app.patch<{
    Params: { id: string };
    Body: { displayName?: string; phone?: string; email?: string; attributes?: unknown };
  }>('/contacts/:id', async (req, reply) => {
    const auth = requireAuth(req);
    if (!auth) return reply.code(401).send(auth401);

    const b = req.body ?? {};
    const ok = await withTenant(pool, auth.tenantId, async (db) => {
      const { rowCount } = await db.query(
        `UPDATE contacts
            SET display_name = COALESCE($2, display_name),
                phone_e164   = COALESCE($3, phone_e164),
                email        = COALESCE($4, email),
                attributes   = COALESCE($5::jsonb, attributes)
          WHERE id = $1`,
        [
          req.params.id,
          b.displayName ?? null,
          b.phone ?? null,
          b.email ?? null,
          b.attributes ? JSON.stringify(b.attributes) : null,
        ],
      );
      return (rowCount ?? 0) > 0;
    });

    if (!ok) return reply.code(404).send({ error: 'not_found' });

    hook?.(auth.tenantId, 'contact.updated', {
      contactId: req.params.id,
      // Только то, что правили: пустое поле в событии означает «не
      // трогали», а не «стёрли».
      ...(b.displayName === undefined ? {} : { name: b.displayName }),
      ...(b.phone === undefined ? {} : { phone: b.phone }),
      ...(b.email === undefined ? {} : { email: b.email }),
    });
    return { ok: true };
  });

  // ── Заметки ───────────────────────────────────────────────────────
  app.post<{ Params: { id: string }; Body: { body?: string } }>(
    '/contacts/:id/notes',
    async (req, reply) => {
      const auth = requireAuth(req);
      if (!auth) return reply.code(401).send(auth401);

      const body = (req.body?.body ?? '').trim();
      if (!body) return reply.code(400).send({ error: 'empty' });

      const id = await withTenant(pool, auth.tenantId, async (db) => {
        const { rows } = await db.query<{ id: string }>(
          `INSERT INTO contact_notes (tenant_id, contact_id, author_id, body)
           VALUES ($1, $2, $3, $4) RETURNING id`,
          [auth.tenantId, req.params.id, auth.userId, body],
        );
        return rows[0]?.id ?? null;
      });

      if (!id) return reply.code(404).send({ error: 'not_found' });
      return reply.code(201).send({ id });
    },
  );

  app.delete<{ Params: { id: string } }>('/notes/:id', async (req, reply) => {
    const auth = requireAuth(req);
    if (!auth) return reply.code(401).send(auth401);

    const ok = await withTenant(pool, auth.tenantId, async (db) => {
      const { rowCount } = await db.query(`DELETE FROM contact_notes WHERE id = $1`, [
        req.params.id,
      ]);
      return (rowCount ?? 0) > 0;
    });

    if (!ok) return reply.code(404).send({ error: 'not_found' });
    return { ok: true };
  });

  // ── Правила чат-бота ──────────────────────────────────────────────
  // ── Сценарии ──────────────────────────────────────────────────────
  //
  // Правило отвечало одним сообщением. Сценарий — это цепочка шагов,
  // которая умеет ждать паузу и ответ клиента. Старые правила перенесены
  // миграцией, ручки bot-rules ниже остались только для совместимости.

  app.get('/scenarios', async (req, reply) => {
    const auth = requireAuth(req);
    if (!auth) return reply.code(401).send(auth401);

    const rows = await withTenant(pool, auth.tenantId, async (db) => {
      const { rows } = await db.query(
        `SELECT s.id, s.channel_id, s.name, s.trigger_type, s.keywords, s.schedule,
                s.steps, s.is_active, s.priority, s.runs_started, s.runs_finished,
                s.updated_at, ch.display_name AS channel_name,
                (SELECT count(*) FROM scenario_runs r
                  WHERE r.scenario_id = s.id AND r.status IN ('running','waiting')) AS live
           FROM scenarios s
           LEFT JOIN channels ch ON ch.id = s.channel_id
          ORDER BY s.trigger_type ASC, s.priority ASC, s.created_at ASC`,
      );
      return rows;
    });

    return { scenarios: rows };
  });

  const TRIGGERS = ['welcome', 'keyword', 'exact', 'off_hours', 'fallback'];

  /** Разбор тела: одна проверка на создание и на правку. */
  function readScenario(b: Record<string, unknown>): { error: string } | {
    name: string;
    triggerType: string;
    keywords: string[];
    schedule: Record<string, unknown>;
    steps: unknown[];
    channelId: string | null;
    priority: number;
    isActive: boolean;
  } {
    const name = String(b['name'] ?? '').trim();
    if (!name) return { error: 'Название обязательно' };
    if (name.length > 80) return { error: 'Название длиннее 80 символов' };

    const triggerType = String(b['triggerType'] ?? 'keyword');
    if (!TRIGGERS.includes(triggerType)) return { error: 'Неизвестное условие запуска' };

    const keywords = (Array.isArray(b['keywords']) ? b['keywords'] : [])
      .map((k) => String(k).trim().toLowerCase())
      .filter(Boolean)
      .slice(0, 40);
    if ((triggerType === 'keyword' || triggerType === 'exact') && !keywords.length) {
      return { error: 'Для этого условия нужны слова' };
    }

    const parsed = validateSteps(b['steps'] ?? []);
    if ('error' in parsed) return parsed;
    if (!parsed.steps.length) return { error: 'В сценарии нет ни одного шага' };

    const schedule = (b['schedule'] ?? {}) as Record<string, unknown>;

    return {
      name,
      triggerType,
      keywords,
      schedule,
      steps: parsed.steps,
      channelId: (b['channelId'] as string) || null,
      priority: Number(b['priority'] ?? 100) || 100,
      isActive: b['isActive'] === undefined ? true : Boolean(b['isActive']),
    };
  }

  app.post<{ Body: Record<string, unknown> }>('/scenarios', async (req, reply) => {
    const auth = requireAuth(req);
    if (!auth) return reply.code(401).send(auth401);

    const parsed = readScenario(req.body ?? {});
    if ('error' in parsed) return reply.code(400).send({ error: 'bad_scenario', detail: parsed.error });

    const id = await withTenant(pool, auth.tenantId, async (db) => {
      const { rows } = await db.query<{ id: string }>(
        `INSERT INTO scenarios (tenant_id, channel_id, name, trigger_type, keywords,
                                schedule, steps, is_active, priority)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING id`,
        [
          auth.tenantId,
          parsed.channelId,
          parsed.name,
          parsed.triggerType,
          parsed.keywords,
          JSON.stringify(parsed.schedule),
          JSON.stringify(parsed.steps),
          parsed.isActive,
          parsed.priority,
        ],
      );
      return rows[0]!.id;
    });

    return reply.code(201).send({ id });
  });

  app.put<{ Params: { id: string }; Body: Record<string, unknown> }>(
    '/scenarios/:id',
    async (req, reply) => {
      const auth = requireAuth(req);
      if (!auth) return reply.code(401).send(auth401);

      const parsed = readScenario(req.body ?? {});
      if ('error' in parsed) {
        return reply.code(400).send({ error: 'bad_scenario', detail: parsed.error });
      }

      const ok = await withTenant(pool, auth.tenantId, async (db) => {
        const { rowCount } = await db.query(
          `UPDATE scenarios
              SET channel_id = $2, name = $3, trigger_type = $4, keywords = $5,
                  schedule = $6, steps = $7, is_active = $8, priority = $9,
                  updated_at = now()
            WHERE id = $1`,
          [
            req.params.id,
            parsed.channelId,
            parsed.name,
            parsed.triggerType,
            parsed.keywords,
            JSON.stringify(parsed.schedule),
            JSON.stringify(parsed.steps),
            parsed.isActive,
            parsed.priority,
          ],
        );
        return (rowCount ?? 0) > 0;
      });

      if (!ok) return reply.code(404).send({ error: 'not_found' });
      return { ok: true };
    },
  );

  /** Включение и выключение отдельно: это одно нажатие, а не правка целиком. */
  app.patch<{ Params: { id: string }; Body: { isActive?: boolean } }>(
    '/scenarios/:id',
    async (req, reply) => {
      const auth = requireAuth(req);
      if (!auth) return reply.code(401).send(auth401);

      const ok = await withTenant(pool, auth.tenantId, async (db) => {
        const { rowCount } = await db.query(
          `UPDATE scenarios SET is_active = COALESCE($2, is_active), updated_at = now()
            WHERE id = $1`,
          [req.params.id, req.body?.isActive ?? null],
        );
        return (rowCount ?? 0) > 0;
      });

      if (!ok) return reply.code(404).send({ error: 'not_found' });
      return { ok: true };
    },
  );

  app.delete<{ Params: { id: string } }>('/scenarios/:id', async (req, reply) => {
    const auth = requireAuth(req);
    if (!auth) return reply.code(401).send(auth401);

    const ok = await withTenant(pool, auth.tenantId, async (db) => {
      const { rowCount } = await db.query(`DELETE FROM scenarios WHERE id = $1`, [req.params.id]);
      return (rowCount ?? 0) > 0;
    });

    if (!ok) return reply.code(404).send({ error: 'not_found' });
    return { ok: true };
  });

  app.get('/bot-rules', async (req, reply) => {
    const auth = requireAuth(req);
    if (!auth) return reply.code(401).send(auth401);

    const rows = await withTenant(pool, auth.tenantId, async (db) => {
      const { rows } = await db.query(
        `SELECT r.id, r.channel_id, r.name, r.trigger_type, r.keywords,
                r.reply_text, r.priority, r.stop_after, r.is_active, r.hits,
                r.created_at, ch.display_name AS channel_name
           FROM bot_rules r
           LEFT JOIN channels ch ON ch.id = r.channel_id
          ORDER BY r.priority ASC, r.created_at ASC`,
      );
      return rows;
    });

    return { rules: rows };
  });

  app.post<{
    Body: {
      name?: string;
      triggerType?: string;
      keywords?: string[];
      replyText?: string;
      channelId?: string | null;
      priority?: number;
    };
  }>('/bot-rules', async (req, reply) => {
    const auth = requireAuth(req);
    if (!auth) return reply.code(401).send(auth401);

    const b = req.body ?? {};
    const triggerType = b.triggerType ?? 'contains';
    const name = (b.name ?? '').trim();
    const replyText = (b.replyText ?? '').trim();

    if (!name) return reply.code(400).send({ error: 'name_required' });
    if (!replyText) return reply.code(400).send({ error: 'reply_required' });
    if (!['welcome', 'equals', 'contains', 'fallback'].includes(triggerType)) {
      return reply.code(400).send({ error: 'bad_trigger' });
    }

    // Ключевые слова обязательны только там, где по ним и происходит
    // сравнение. У приветствия и «ничего не подошло» условия другие.
    const keywords = (b.keywords ?? [])
      .map((k) => String(k).trim().toLowerCase())
      .filter(Boolean);
    if ((triggerType === 'equals' || triggerType === 'contains') && !keywords.length) {
      return reply.code(400).send({ error: 'keywords_required' });
    }

    const id = await withTenant(pool, auth.tenantId, async (db) => {
      const { rows } = await db.query<{ id: string }>(
        `INSERT INTO bot_rules (tenant_id, channel_id, name, trigger_type,
                                keywords, reply_text, priority)
         VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id`,
        [
          auth.tenantId,
          b.channelId || null,
          name,
          triggerType,
          keywords,
          replyText,
          b.priority ?? 100,
        ],
      );
      return rows[0]!.id;
    });

    return reply.code(201).send({ id });
  });

  app.patch<{ Params: { id: string }; Body: { isActive?: boolean; priority?: number } }>(
    '/bot-rules/:id',
    async (req, reply) => {
      const auth = requireAuth(req);
      if (!auth) return reply.code(401).send(auth401);

      const b = req.body ?? {};
      const ok = await withTenant(pool, auth.tenantId, async (db) => {
        const { rowCount } = await db.query(
          `UPDATE bot_rules
              SET is_active = COALESCE($2, is_active),
                  priority  = COALESCE($3, priority)
            WHERE id = $1`,
          [req.params.id, b.isActive ?? null, b.priority ?? null],
        );
        return (rowCount ?? 0) > 0;
      });

      if (!ok) return reply.code(404).send({ error: 'not_found' });
      return { ok: true };
    },
  );

  app.delete<{ Params: { id: string } }>('/bot-rules/:id', async (req, reply) => {
    const auth = requireAuth(req);
    if (!auth) return reply.code(401).send(auth401);

    const ok = await withTenant(pool, auth.tenantId, async (db) => {
      const { rowCount } = await db.query(`DELETE FROM bot_rules WHERE id = $1`, [req.params.id]);
      return (rowCount ?? 0) > 0;
    });

    if (!ok) return reply.code(404).send({ error: 'not_found' });
    return { ok: true };
  });
}
