import { createHash } from 'node:crypto';
import { Queue, UnrecoverableError, Worker } from 'bullmq';
import { createCrmSync } from './crm.js';
import { createNotifier } from './notify.js';
import { Redis } from 'ioredis';
import {
  QUEUE_INBOUND,
  QUEUE_MEDIA,
  QUEUE_OUTBOUND,
  QUEUE_MTPROTO_OUT,
  QUEUE_CRM_SYNC,
  QUEUE_SCENARIO,
  computeResponseWindow,
  unreadMove,
  createPool,
  messageEventKey,
  recordEvent,
  defaultJobOptions,
  jobKey,
  createStorage,
  decryptJson,
  mediaKey,
  avatarKey,
  parseMasterKey,
  normalizeTelegram,
  normalizeTelegramReaction,
  type ReactionEvent,
  normalizeWhatsApp,
  normalizeMessaging,
  normalizeMessagingReactions,
  splitMessagingPayload,
  splitCommentPayload,
  EMAIL_CHANNEL,
  normalizeEmail,
  addressDomain,
  parseAddress,
  replySubject,
  threadHeaders,
  fromHeader,
  resendReceivedEmail,
  resendReceivedAttachment,
  resendSend,
  ResendError,
  normalizeComments,
  isCommentChannel,
  type CommentEntry,
  graphGet,
  graphPost,
  fetchSocialPost,
  needsHumanAgentTag,
  MetaApiError,
  type MetaChannelCredentials,
  type MessagingEntry,
  withSystem,
  withTenant,
  answerMatches,
  pickScenario,
  parseRouting,
  pickAssignee,
  CUSTOM_CHANNEL,
  signCustom,
  type CustomOutgoing,
  VIBER_CHANNEL,
  ViberError,
  PROM_CHANNEL,
  PROM_PAGE,
  PromError,
  normalizeProm,
  promHistory,
  promRoot,
  promSend,
  promTime,
  type PromCreds,
  type PromMessage,
  ROZETKA_CHANNEL,
  RozetkaError,
  normalizeRozetka,
  rozetkaChats,
  rozetkaLogin,
  rozetkaRoot,
  rozetkaSend,
  rozetkaTime,
  type RozetkaCreds,
  type RozetkaMessage,
  waKind,
  waMediaBody,
  waTemplateBody,
  waTextBody,
  waNumber,
  normalizeViber,
  viberFetch,
  viberSend,
  WHATSAPP_USER_CHANNEL,
  QUEUE_WA_OUT,
  normalizeGateway,
  type ViberCreds,
  AiError,
  AI_HISTORY_SQL,
  askModel,
  needsHuman,
  type AiProvider,
  type AiTurn,
  type CrmSyncJob,
  type ScenarioJob,
  type ScenarioLike,
  type ScenarioStep,
  type InboundJob,
  type MediaJob,
  type OutboundJob,
  type MetaWebhookPayload,
  type MtprotoInboundPayload,
  type TelegramUpdate,
  type UnifiedMessage,
  mailboxReceived,
  type MailboxCreds,
  QUEUE_WEBHOOK,
  emitHook,
  hookHeaders,
  writeHookDelivery,
  type HookAuth,
  type HookEvent,
  type WebhookJob,
  extractWaCalls,
  ensureCallConversation as ensureCallConversationIn,
  writeCallLog,
  patchWaCall,
  readWaCall,
  waCallResult,
  WA_CALL_ENDED_TTL,
  type WaCallEvent,
  type WaCallState,
} from '@omnidesk/core';
import {
  fetchMail,
  mailAuthFailed,
  smtpSend,
  type FetchedMail,
  type MailboxState,
} from './mailbox.js';

/**
 * Воркер входящих сообщений.
 *
 * Здесь происходит настоящая работа: определение канала и тенанта,
 * нормализация, запись в БД, обновление окна ответа.
 *
 * Всё, что пишется в БД, идёт через withTenant() — контекст RLS выставлен,
 * и даже запрос без явного фильтра не сможет тронуть чужие данные.
 */

const REDIS_URL = process.env.REDIS_URL ?? 'redis://127.0.0.1:6379';
const DATABASE_URL = process.env.DATABASE_URL ?? '';

// family: 0 — поиск и IPv4, и IPv6. Внутренняя сеть Railway отдаёт
// адреса *.railway.internal по IPv6, а ioredis по умолчанию ищет
// только IPv4: без этой опции соединение с Redis просто не устанавливается.
const connection = new Redis(REDIS_URL, { maxRetriesPerRequest: null, family: 0 });
const pool = createPool(DATABASE_URL);
const masterKey = parseMasterKey(process.env['ENCRYPTION_MASTER_KEY']);
const TELEGRAM_API_ROOT = process.env['TELEGRAM_API_ROOT'] ?? 'https://api.telegram.org';
const storage = createStorage();
/** Боту Telegram отдаёт файлы не больше 20 МБ — ограничение платформы. */
const MAX_MEDIA_BYTES = 20 * 1024 * 1024;
/** id нашего приложения Meta: по нему узнаём эхо собственных отправок. */
const META_APP_ID = process.env['META_APP_ID'] ?? '';
/** Meta отдаёт вложения до 25 МБ. */
const MAX_META_MEDIA_BYTES = 25 * 1024 * 1024;

/**
 * Поля, ради которых запись вообще пишется: что именно пошло не так.
 *
 * Они дублируются в текст сообщения, а не только лежат рядом. Причина
 * практическая: просмотрщик логов показывает одно поле msg, а остальное
 * молча отбрасывает. Из-за этого «Отправка не удалась» выглядела как
 * запись без причины — при том, что причина была записана.
 */
const LOUD = ['error', 'reason', 'detail'];

const log = (level: string, msg: string, extra: Record<string, unknown> = {}): void => {
  const loud = LOUD.map((k) => extra[k]).find((v) => typeof v === 'string' && v);
  const text = loud ? `${msg}: ${String(loud).slice(0, 400)}` : msg;
  // Структурированный лог. Содержимое сообщений сюда не попадает никогда.
  console.log(JSON.stringify({ level, msg: text, ts: new Date().toISOString(), ...extra }));
};

/**
 * Оповещения наружу.
 *
 * Живут здесь, а не в api: событие рождается при обработке сообщения, и
 * гонять его лишним кругом через HTTP незачем. Обходы «клиент ждёт
 * ответа» и чистка отметок — тоже отсюда.
 */
const notifier = createNotifier({
  pool,
  connection,
  masterKey,
  log,
  telegramRoot: process.env['TELEGRAM_API_ROOT'] ?? 'https://api.telegram.org',
  appUrl: process.env['APP_URL'] ?? process.env['PUBLIC_URL'] ?? '',
});

interface ChannelRow {
  id: string;
  tenant_id: string;
  type: string;
}

/**
 * Поиск канала по идентификатору у провайдера.
 *
 * Читаем channel_routes, а НЕ channels: когда пришёл вебхук, тенант ещё
 * неизвестен, а channels под RLS — без контекста запрос вернёт ноль строк.
 * В channel_routes нет пользовательских данных, только соответствие
 * «внешний идентификатор → тенант». Подробности — в 02-schema.sql.
 *
 * UNIQUE (channel_type, external_id) гарантирует, что один номер
 * принадлежит ровно одному тенанту.
 */
async function findChannel(
  type: string,
  externalId: string,
): Promise<ChannelRow | null> {
  return withSystem(pool, 'маршрутизация по внешнему id', async (db) => {
    const { rows } = await db.query<ChannelRow>(
      `SELECT channel_id AS id, tenant_id, channel_type AS type
         FROM channel_routes
        WHERE channel_type = $1 AND external_id = $2 AND status = 'active'
        LIMIT 1`,
      [type, externalId],
    );
    return rows[0] ?? null;
  });
}

async function findChannelById(channelId: string): Promise<ChannelRow | null> {
  return withSystem(pool, 'маршрутизация по id канала', async (db) => {
    const { rows } = await db.query<ChannelRow>(
      `SELECT channel_id AS id, tenant_id, channel_type AS type
         FROM channel_routes
        WHERE channel_id = $1 AND status = 'active'
        LIMIT 1`,
      [channelId],
    );
    return rows[0] ?? null;
  });
}

/**
 * Сохранение сообщения.
 *
 * Три вещи, которые здесь важны:
 *   · ON CONFLICT DO NOTHING по (tenant_id, channel_id, external_id) —
 *     последний рубеж защиты от дублей при ретраях Meta;
 *   · окно ответа пересчитывается на каждое входящее;
 *   · всё в одной транзакции с контекстом RLS.
 */
async function persistMessage(
  msg: UnifiedMessage,
): Promise<{
  inserted: boolean;
  messageId: string | null;
  conversationId: string | null;
  /** Контакт, которому принадлежит сообщение. */
  contactId: string | null;
  /** Заполнен, если у контакта ещё нет аватара — его нужно подтянуть. */
  avatarFor: string | null;
  /** Контакт заведён этим сообщением, а не найден по прежним. */
  contactCreated: boolean;
}> {
  const out = await withTenant(pool, msg.tenantId, async (db) => {
    // 1. Контакт — ищем по идентичности в канале, создаём при первом обращении.
    const { rows: identityRows } = await db.query<{ contact_id: string }>(
      `SELECT contact_id FROM contact_identities
        WHERE tenant_id = $1 AND channel_type = $2 AND external_id = $3
        LIMIT 1`,
      [msg.tenantId, msg.channelType, msg.peerId],
    );

    let contactId = identityRows[0]?.contact_id;
    let contactCreated = false;

    // access_hash у пользователя Telegram может смениться, а без
    // актуального значения ответить ему нельзя. Обновляем при каждом
    // сообщении, где он есть.
    if (contactId && msg.peerProfile.accessHash) {
      await db.query(
        `UPDATE contact_identities
            SET raw_profile = raw_profile || $4::jsonb
          WHERE tenant_id = $1 AND channel_type = $2 AND external_id = $3`,
        [msg.tenantId, msg.channelType, msg.peerId, JSON.stringify(msg.peerProfile)],
      );
    }

    if (!contactId) {
      const { rows } = await db.query<{ id: string }>(
        `INSERT INTO contacts (tenant_id, display_name, phone_e164, email)
         VALUES ($1, $2, $3, $4) RETURNING id`,
        [
          msg.tenantId,
          msg.peerProfile.name ?? null,
          msg.peerProfile.phone ?? null,
          msg.peerProfile.email ?? null,
        ],
      );
      contactId = rows[0]!.id;

      // ON CONFLICT на случай гонки двух воркеров на первом сообщении.
      const { rows: linked } = await db.query<{ contact_id: string }>(
        `INSERT INTO contact_identities (tenant_id, contact_id, channel_type, external_id, raw_profile)
         VALUES ($1, $2, $3, $4, $5)
         ON CONFLICT (tenant_id, channel_type, external_id) DO UPDATE
           SET raw_profile = EXCLUDED.raw_profile
         RETURNING contact_id`,
        [msg.tenantId, contactId, msg.channelType, msg.peerId, JSON.stringify(msg.peerProfile)],
      );
      // Если гонку выиграл другой воркер — берём его contact_id, и
      // тогда контакт завёл он: рассказать о новом контакте должен
      // кто-то один.
      contactCreated = linked[0]!.contact_id === contactId;
      contactId = linked[0]!.contact_id;
    }

    // Почта известного контакта: клиент мог прийти сначала в Telegram,
    // а потом написать письмом. Пустое поле заполняем, заполненное не
    // трогаем — там может стоять адрес, который вписал оператор.
    if (contactId && msg.peerProfile.email) {
      await db.query(
        `UPDATE contacts SET email = $2 WHERE id = $1 AND (email IS NULL OR email = '')`,
        [contactId, msg.peerProfile.email],
      );
    }

    /*
     * Имя известного контакта. Имя ставится при создании, и до сих
     * пор другого случая не было: в первом же сообщении оно есть.
     * У номерного WhatsApp бывает иначе — контакт заводит исходящее с
     * телефона, в котором имени собеседника нет вовсе, — и такой чат
     * оставался «Без імені», пока клиент не напишет. Теперь имя
     * приходит с первым входящим. Пустое поле заполняем, заполненное
     * не трогаем: там может стоять то, что вписал оператор.
     */
    if (contactId && msg.peerProfile.name) {
      await db.query(
        `UPDATE contacts SET display_name = $2
          WHERE id = $1 AND (display_name IS NULL OR display_name = '')`,
        [contactId, msg.peerProfile.name],
      );
    }

    // 2. Диалог + окно ответа
    const window = computeResponseWindow(msg.channelType, msg.sentAt);
    const move = unreadMove(msg.direction, msg.senderType);

    const { rows: convRows } = await db.query<{ id: string; created: boolean }>(
      `INSERT INTO conversations
         (tenant_id, channel_id, contact_id, status,
          window_expires_at, window_type, last_message_at, unread_count)
       VALUES ($1, $2, $3, 'open', $4, $5, $6, $7::int)
       ON CONFLICT (tenant_id, channel_id, contact_id) DO UPDATE
         SET window_expires_at = CASE WHEN $7::int = 1 THEN EXCLUDED.window_expires_at
                                      ELSE conversations.window_expires_at END,
             window_type       = EXCLUDED.window_type,
             last_message_at   = EXCLUDED.last_message_at,
             -- Три случая, а не два; какой из них — решает unreadMove,
             -- и там же написано почему.
             unread_count      = CASE WHEN $7::int = 1 THEN conversations.unread_count + 1
                                      WHEN $8::bool  THEN 0
                                      ELSE conversations.unread_count END,
             status            = CASE WHEN $7::int = 1 AND conversations.status = 'resolved'
                                      THEN 'open' ELSE conversations.status END
       -- xmax = 0 у строки, которая только что вставлена: у изменённой
       -- там номер транзакции. Другого способа отличить вставку от
       -- обновления в одном запросе Postgres не даёт.
       RETURNING id, (xmax = 0) AS created`,
      [
        msg.tenantId,
        msg.channelId,
        contactId,
        window.expiresAt,
        window.type,
        msg.sentAt,
        // Исходящее, написанное владельцем прямо с телефона (номерной
        // Telegram), не должно помечать диалог непрочитанным и открывать
        // закрытый: это ответ, а не обращение клиента.
        move === 'add' ? 1 : 0,
        /* Ответ живого человека, написанный мимо кабинета — из самого
           Telegram или WhatsApp с телефона. Доходит до нас эхом; своё,
           отправленное из кабинета, сюда не попадает — оно записано при
           отправке, а эхо отсеивается по внешнему идентификатору. */
        move === 'clear',
      ],
    );
    const conversationId = convRows[0]!.id;
    const conversationCreated = Boolean(convRows[0]!.created);

    // 3. Сообщение
    const { rowCount, rows: msgRows } = await db.query<{ id: string }>(
      `INSERT INTO messages
         (tenant_id, conversation_id, channel_id, external_id, direction,
          sender_type, content, status, raw, sent_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
       -- Предикат WHERE обязателен: messages_dedupe_idx — ЧАСТИЧНЫЙ уникальный
       -- индекс (external_id IS NOT NULL, т.к. у исходящих его ещё нет до
       -- отправки). Без повторения предиката Postgres не находит индекс
       -- и падает с «no unique or exclusion constraint matching».
       ON CONFLICT (tenant_id, channel_id, external_id)
         WHERE external_id IS NOT NULL
         DO NOTHING
       RETURNING id`,
      [
        msg.tenantId,
        conversationId,
        msg.channelId,
        msg.externalId,
        msg.direction,
        msg.senderType,
        JSON.stringify(msg.content),
        msg.status,
        JSON.stringify(msg.raw),
        msg.sentAt,
      ],
    );

    /*
     * События для отчётов. Пишутся здесь, внутри той же транзакции, что
     * и само сообщение: событие о сообщении, которого нет, — это
     * строка, из-за которой отчёт покажет обращение без переписки.
     *
     * Только для входящих и только для действительно вставленных:
     * повторная доставка той же задачи не должна удваивать числа.
     */
    const insertedId = msgRows[0]?.id ?? null;
    if (insertedId && msg.direction === 'in') {
      if (conversationCreated) {
        await recordEvent(db, msg.tenantId, {
          type: 'conversation.new',
          conversationId,
          channelId: msg.channelId,
          at: msg.sentAt ? new Date(msg.sentAt) : null,
          dedupeKey: 'conversation.new:' + conversationId,
        });
      }
      await recordEvent(db, msg.tenantId, {
        type: 'message.in',
        conversationId,
        channelId: msg.channelId,
        at: msg.sentAt ? new Date(msg.sentAt) : null,
        dedupeKey: messageEventKey('message.in', insertedId),
      });
    }

    // Аватара может не быть у совсем нового контакта и у старого,
    // заведённого до появления этой возможности. Проверка одна на оба
    // случая — по факту отсутствия, а не по факту создания.
    const { rows: av } = await db.query<{ avatar_url: string | null }>(
      `SELECT avatar_url FROM contacts WHERE id = $1`,
      [contactId],
    );

    return {
      inserted: (rowCount ?? 0) > 0,
      messageId: msgRows[0]?.id ?? null,
      conversationId,
      contactId,
      avatarFor: av[0]?.avatar_url ? null : contactId,
      contactCreated,
    };
  });

  /*
   * О новом контакте рассказываем здесь, а не в каждом из десяти мест,
   * откуда сюда приходят: канал добавится завтра, а событие должно
   * уйти и из него тоже.
   */
  if (out.contactCreated && out.contactId) {
    await hook(msg.tenantId, 'contact.created', {
      contactId: out.contactId,
      name: msg.peerProfile.name ?? null,
      phone: msg.peerProfile.phone ?? null,
      email: msg.peerProfile.email ?? null,
      username: msg.peerProfile.username ?? null,
      channelType: msg.channelType,
    });
  }

  return out;
}

// ═══════════════════════════════════════════════════════════════════════
// Вложения
// ═══════════════════════════════════════════════════════════════════════

const mediaQueue = new Queue<MediaJob>(QUEUE_MEDIA, { connection, defaultJobOptions });

/** Исходящие номерного Telegram — их отправляет сервис sessions. */
const mtprotoOutQueue = new Queue<OutboundJob>(QUEUE_MTPROTO_OUT, { connection, defaultJobOptions });
const waOutQueue = new Queue<OutboundJob>(QUEUE_WA_OUT, { connection, defaultJobOptions });

/** Очередь исходящих: сюда бот кладёт свои автоответы. */
const outboundQueue = new Queue<OutboundJob>(QUEUE_OUTBOUND, { connection, defaultJobOptions });

/** Продолжение сценариев после паузы и по истечении ожидания ответа. */
const scenarioQueue = new Queue<ScenarioJob>(QUEUE_SCENARIO, { connection, defaultJobOptions });

/** Связка контактов с CRM: поиск карточки и заведение лида. */
const crmQueue = new Queue<CrmSyncJob>(QUEUE_CRM_SYNC, { connection, defaultJobOptions });

/**
 * Входящие. Воркер и сам их разбирает, и сам же кладёт — так приходят
 * сообщения Viber: у партнёра нет вебхука, и спрашивать о новых
 * приходится самим.
 */
const inboundQueue = new Queue<InboundJob>(QUEUE_INBOUND, { connection, defaultJobOptions });

/**
 * Постановка вложений в очередь скачивания.
 *
 * Скачивание вынесено из обработки сообщения намеренно. Файл может весить
 * десяток мегабайт и качаться секундами; держать ради этого транзакцию
 * и место в очереди входящих — значит замедлить приём текста для всех
 * остальных. Текст сообщения появляется у оператора сразу, картинка
 * подтягивается следом.
 */
async function enqueueMedia(
  msg: UnifiedMessage,
  messageId: string,
  provider: 'telegram' | 'meta' | 'resend',
  sourceId?: string,
): Promise<void> {
  const list = msg.content.attachments ?? [];
  for (let i = 0; i < list.length; i++) {
    const att = list[i]!;
    if (!att.externalId) continue;
    await mediaQueue.add(
      'download',
      {
        tenantId: msg.tenantId,
        channelId: msg.channelId,
        messageId,
        attachmentIndex: i,
        provider,
        externalId: att.externalId,
        ...(sourceId ? { sourceId } : {}),
      },
      // jobId по сообщению и индексу: повторная постановка того же
      // вложения не приведёт ко второму скачиванию.
      { jobId: jobKey(messageId, i) },
    );
  }
}

/**
 * Постановка аватара в очередь.
 *
 * jobId привязан к контакту, а не к сообщению: пока задача не выполнена,
 * повторные сообщения от того же человека не наплодят десяток одинаковых
 * скачиваний.
 */
async function enqueueAvatar(
  msg: UnifiedMessage,
  contactId: string,
  provider: 'telegram' | 'meta',
  pictureUrl?: string,
): Promise<void> {
  // У Meta фото отдаётся ссылкой вместе с профилем: без ссылки качать нечего.
  if (provider === 'meta' && !pictureUrl) return;
  await mediaQueue.add(
    'avatar',
    {
      tenantId: msg.tenantId,
      channelId: msg.channelId,
      messageId: '',
      attachmentIndex: 0,
      provider,
      externalId: pictureUrl ?? msg.peerId,
      kind: 'avatar',
      contactId,
      peerId: msg.peerId,
    },
    { jobId: jobKey('avatar', contactId), priority: 10 },
  );
}

async function channelToken(tenantId: string, channelId: string): Promise<string | null> {
  const creds = await withTenant(pool, tenantId, async (db) => {
    const { rows } = await db.query<{ credentials_enc: Buffer }>(
      `SELECT credentials_enc FROM channels WHERE id = $1 LIMIT 1`,
      [channelId],
    );
    return rows[0]?.credentials_enc ?? null;
  });
  if (!creds) return null;
  return decryptJson<{ botToken: string }>(masterKey, tenantId, creds).botToken;
}

/**
 * Скачивание аватара контакта.
 *
 * Telegram отдаёт фото профиля только тех, кто уже писал боту, — что
 * ровно наш случай. Отсутствие фото не ошибка: у половины людей его нет,
 * и тогда в интерфейсе остаются инициалы.
 */
async function handleAvatar(job: MediaJob): Promise<void> {
  if (!job.contactId || !job.peerId) return;
  if (job.provider === 'meta') {
    // Ссылка на фото профиля Meta подписана и живёт несколько дней,
    // поэтому храним копию у себя, а не саму ссылку.
    if (!/^https:[/][/]/.test(job.externalId)) return;
    const res = await fetch(job.externalId, { signal: AbortSignal.timeout(30_000) });
    if (!res.ok) return;
    const bytes = Buffer.from(await res.arrayBuffer());
    const key = avatarKey(job.tenantId, job.contactId);
    await storage.put(key, bytes, res.headers.get('content-type') ?? 'image/jpeg');
    await withTenant(pool, job.tenantId, async (db) => {
      await db.query(`UPDATE contacts SET avatar_url = $2 WHERE id = $1`, [job.contactId, key]);
    });
    return;
  }
  if (job.provider !== 'telegram') return;

  const token = await channelToken(job.tenantId, job.channelId);
  if (!token) throw new UnrecoverableError('Канал удалён или недоступен');

  const res = await fetch(`${TELEGRAM_API_ROOT}/bot${token}/getUserProfilePhotos`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ user_id: Number(job.peerId), limit: 1 }),
    signal: AbortSignal.timeout(20_000),
  });
  const body = (await res.json()) as {
    ok: boolean;
    result?: { total_count: number; photos: Array<Array<{ file_id: string; width: number }>> };
  };

  const sizes = body.result?.photos?.[0];
  if (!body.ok || !sizes || !sizes.length) {
    log('debug', 'У контакта нет фото профиля', { contactId: job.contactId });
    return;
  }

  // Берём размер около 160 пикселей: в списке аватар 34 пикселя, в карточке 42.
  // Самый большой — это 640 и несколько сот килобайт на каждого клиента,
  // что на тысяче контактов превращается в лишние сотни мегабайт.
  const pick =
    sizes.filter((x) => x.width >= 160)[0] ?? sizes[sizes.length - 1]!;

  const infoRes = await fetch(`${TELEGRAM_API_ROOT}/bot${token}/getFile`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ file_id: pick.file_id }),
    signal: AbortSignal.timeout(20_000),
  });
  const info = (await infoRes.json()) as { ok: boolean; result?: { file_path?: string } };
  if (!info.ok || !info.result?.file_path) return;

  const fileRes = await fetch(`${TELEGRAM_API_ROOT}/file/bot${token}/${info.result.file_path}`, {
    signal: AbortSignal.timeout(30_000),
  });
  if (!fileRes.ok) throw new Error(`Скачивание аватара вернуло ${fileRes.status}`);

  const bytes = Buffer.from(await fileRes.arrayBuffer());
  const key = avatarKey(job.tenantId, job.contactId);
  await storage.put(key, bytes, fileRes.headers.get('content-type') ?? 'image/jpeg');

  await withTenant(pool, job.tenantId, async (db) => {
    await db.query(`UPDATE contacts SET avatar_url = $2 WHERE id = $1`, [job.contactId, key]);
  });

  log('info', 'Аватар сохранён', { contactId: job.contactId, size: bytes.length });
}

async function handleMedia(job: MediaJob): Promise<void> {
  if (job.kind === 'avatar') return handleAvatar(job);

  if (job.provider === 'meta' && /^https:[/][/]/.test(job.externalId)) {
    return handleMetaMedia(job);
  }
  if (job.provider === 'resend') return handleEmailMedia(job);
  if (job.provider !== 'telegram') {
    throw new UnrecoverableError(`Скачивание для ${job.provider} ещё не реализовано`);
  }

  const token = await channelToken(job.tenantId, job.channelId);
  if (!token) throw new UnrecoverableError('Канал удалён или недоступен');

  // Шаг 1: узнаём путь к файлу. Он живёт около часа, поэтому качать надо сразу.
  const infoRes = await fetch(`${TELEGRAM_API_ROOT}/bot${token}/getFile`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ file_id: job.externalId }),
    signal: AbortSignal.timeout(20_000),
  });
  const info = (await infoRes.json()) as {
    ok: boolean;
    result?: { file_path?: string; file_size?: number };
    description?: string;
  };

  if (!info.ok || !info.result?.file_path) {
    // «file is too big» — постоянная ошибка: боту Telegram отдаёт
    // максимум 20 МБ, и повторять бессмысленно.
    await markAttachment(job, { error: info.description ?? 'getFile failed' });
    throw new UnrecoverableError(`Telegram отказал в файле: ${info.description}`);
  }

  if ((info.result.file_size ?? 0) > MAX_MEDIA_BYTES) {
    await markAttachment(job, { error: 'too_large', size: info.result.file_size });
    throw new UnrecoverableError('Файл больше 20 МБ — Telegram не отдаёт его боту');
  }

  // Шаг 2: качаем.
  const fileRes = await fetch(
    `${TELEGRAM_API_ROOT}/file/bot${token}/${info.result.file_path}`,
    { signal: AbortSignal.timeout(60_000) },
  );
  if (!fileRes.ok) throw new Error(`Скачивание вернуло ${fileRes.status}`);

  const body = Buffer.from(await fileRes.arrayBuffer());
  if (body.length > MAX_MEDIA_BYTES) {
    await markAttachment(job, { error: 'too_large', size: body.length });
    throw new UnrecoverableError('Файл больше допустимого размера');
  }

  const contentType = fileRes.headers.get('content-type') ?? guessType(info.result.file_path);
  const key = mediaKey(job.tenantId, job.messageId, job.attachmentIndex);
  await storage.put(key, body, contentType);

  // Шаг 3: помечаем вложение скачанным прямо в JSONB сообщения.
  // Отдельная таблица здесь была бы лишней сущностью: вложение не живёт
  // без сообщения и всегда читается вместе с ним.
  await withTenant(pool, job.tenantId, async (db) => {
    await db.query(
      `UPDATE messages
          SET content = jsonb_set(
                content,
                ARRAY['attachments', $2::text],
                COALESCE(content->'attachments'->$3::int, '{}'::jsonb)
                  || jsonb_build_object(
                       'storageKey', $4::text,
                       'mime',       $5::text,
                       'size',       $6::int,
                       'ready',      true)
              )
        WHERE id = $1`,
      [
        job.messageId,
        String(job.attachmentIndex),
        job.attachmentIndex,
        key,
        contentType,
        body.length,
      ],
    );
  });

  log('info', 'Вложение сохранено', {
    messageId: job.messageId,
    index: job.attachmentIndex,
    size: body.length,
    storage: storage.kind,
  });
}

/**
 * Вложение из Messenger / Instagram.
 *
 * Meta присылает прямую ссылку на CDN — токен не нужен, но ссылка живёт
 * ограниченное время. Поэтому качаем сразу и храним копию.
 */
async function handleMetaMedia(job: MediaJob): Promise<void> {
  const res = await fetch(job.externalId, { signal: AbortSignal.timeout(60_000) });
  if (res.status === 403 || res.status === 404 || res.status === 410) {
    await markAttachment(job, { error: 'link_expired', status: res.status });
    throw new UnrecoverableError('Ссылка на вложение истекла');
  }
  if (!res.ok) throw new Error(`Скачивание вернуло ${res.status}`);
  const body = Buffer.from(await res.arrayBuffer());
  if (body.length > MAX_META_MEDIA_BYTES) {
    await markAttachment(job, { error: 'too_large', size: body.length });
    throw new UnrecoverableError('Файл больше допустимого размера');
  }
  const contentType = res.headers.get('content-type') ?? 'application/octet-stream';
  const key = mediaKey(job.tenantId, job.messageId, job.attachmentIndex);
  await storage.put(key, body, contentType);
  await withTenant(pool, job.tenantId, async (db) => {
    await db.query(
      `UPDATE messages
          SET content = jsonb_set(
                content,
                ARRAY['attachments', $2::text],
                (COALESCE(content->'attachments'->$3::int, '{}'::jsonb) - 'externalId')
                  || jsonb_build_object(
                       'storageKey', $4::text,
                       'mime',       $5::text,
                       'size',       $6::int,
                       'ready',      true)
              )
        WHERE id = $1`,
      [job.messageId, String(job.attachmentIndex), job.attachmentIndex, key, contentType, body.length],
    );
  });
  log('info', 'Вложение Meta сохранено', { messageId: job.messageId, size: body.length });
}

/**
 * Вложение письма.
 *
 * Ссылку на файл выдают только вместе с письмом и ненадолго, поэтому
 * шага два: спросить ссылку, сразу скачать. Хранить саму ссылку негде
 * и незачем — к моменту, когда оператор откроет диалог, она протухнет.
 */
async function handleEmailMedia(job: MediaJob): Promise<void> {
  if (!RESEND) throw new UnrecoverableError('Ключ Resend не задан');
  if (!job.sourceId) throw new UnrecoverableError('Неизвестно, из какого письма вложение');

  let link;
  try {
    link = await resendReceivedAttachment(RESEND, job.sourceId, job.externalId);
  } catch (err) {
    if (err instanceof ResendError && (err.status === 404 || err.authFailed)) {
      await markAttachment(job, { error: 'not_available', status: err.status });
      throw new UnrecoverableError(err.message);
    }
    throw err;
  }

  const url = link.download_url;
  if (!url) {
    await markAttachment(job, { error: 'no_download_url' });
    throw new UnrecoverableError('Resend не дал ссылки на вложение');
  }

  const res = await fetch(url, { signal: AbortSignal.timeout(60_000) });
  if (res.status === 403 || res.status === 404 || res.status === 410) {
    await markAttachment(job, { error: 'link_expired', status: res.status });
    throw new UnrecoverableError('Ссылка на вложение истекла');
  }
  if (!res.ok) throw new Error(`Скачивание вернуло ${res.status}`);

  const bytes = Buffer.from(await res.arrayBuffer());
  if (bytes.length > MAX_META_MEDIA_BYTES) {
    await markAttachment(job, { error: 'too_large', size: bytes.length });
    throw new UnrecoverableError('Файл больше допустимого размера');
  }

  const contentType = link.content_type || res.headers.get('content-type') || 'application/octet-stream';
  const key = mediaKey(job.tenantId, job.messageId, job.attachmentIndex);
  await storage.put(key, bytes, contentType);
  await withTenant(pool, job.tenantId, async (db) => {
    await db.query(
      `UPDATE messages
          SET content = jsonb_set(
                content,
                ARRAY['attachments', $2::text],
                (COALESCE(content->'attachments'->$3::int, '{}'::jsonb) - 'externalId')
                  || jsonb_build_object(
                       'storageKey', $4::text,
                       'mime',       $5::text,
                       'size',       $6::int,
                       'ready',      true)
              )
        WHERE id = $1`,
      [job.messageId, String(job.attachmentIndex), job.attachmentIndex, key, contentType, bytes.length],
    );
  });
  log('info', 'Вложение письма сохранено', { messageId: job.messageId, size: bytes.length });
}

/** Отмечает вложение как недоступное, чтобы интерфейс не ждал его вечно. */
async function markAttachment(job: MediaJob, failure: Record<string, unknown>): Promise<void> {
  await withTenant(pool, job.tenantId, async (db) => {
    await db.query(
      `UPDATE messages
          SET content = jsonb_set(
                content,
                ARRAY['attachments', $2::text],
                COALESCE(content->'attachments'->$3::int, '{}'::jsonb)
                  || jsonb_build_object('ready', false, 'failure', $4::jsonb)
              )
        WHERE id = $1`,
      [job.messageId, String(job.attachmentIndex), job.attachmentIndex, JSON.stringify(failure)],
    );
  });
}

function guessType(path: string): string {
  const ext = path.split('.').pop()?.toLowerCase() ?? '';
  const map: Record<string, string> = {
    jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', gif: 'image/gif',
    webp: 'image/webp', mp4: 'video/mp4', mov: 'video/quicktime',
    ogg: 'audio/ogg', oga: 'audio/ogg', mp3: 'audio/mpeg', m4a: 'audio/mp4',
    pdf: 'application/pdf', webm: 'video/webm',
  };
  return map[ext] ?? 'application/octet-stream';
}

const mediaWorker = new Worker<MediaJob>(QUEUE_MEDIA, async (job) => handleMedia(job.data), {
  connection,
  concurrency: Number(process.env['MEDIA_CONCURRENCY'] ?? 3),
});

mediaWorker.on('failed', (job, err) => {
  log('error', 'Не удалось скачать вложение', {
    messageId: job?.data?.messageId,
    index: job?.data?.attachmentIndex,
    error: err.message,
  });
});

mediaWorker.on('ready', () => log('info', 'Воркер вложений запущен'));

/** Извлекает phone_number_id из вебхука WhatsApp — по нему находим канал. */
function extractWhatsAppPhoneNumberId(payload: MetaWebhookPayload): string | null {
  for (const entry of payload.entry ?? []) {
    for (const change of entry.changes ?? []) {
      const id = change.value?.metadata?.phone_number_id;
      if (id) return id;
    }
  }
  return null;
}

async function handleInbound(job: InboundJob): Promise<void> {
  if (job.provider === 'mtproto') return handleMtprotoInbound(job);

  /*
   * Чат на сайте и свой канал. Сообщение приходит уже приведённым к
   * общему виду: в первом случае поле ввода наше собственное, во втором
   * разбор сделал приёмник, проверивший ключ. Остальное — ровно как в
   * любом канале: запись, CRM, бот и оповещения.
   */
  if (job.provider === 'webchat' || job.provider === 'custom') {
    const payload = job.payload as Omit<UnifiedMessage, 'sentAt'> & { sentAt: string };
    const m: UnifiedMessage = { ...payload, sentAt: new Date(payload.sentAt) };

    const { inserted, conversationId, contactId } = await persistMessage(m);
    log('info', inserted ? 'Сообщение сохранено' : 'Дубликат, пропущен', {
      channelId: job.channelId, externalId: m.externalId, channelType: m.channelType,
    });
    if (inserted && contactId) await enqueueCrm(m, contactId, conversationId);
    if (inserted && conversationId) {
      const sent = await onInbound(m, conversationId);
      if (sent) log('info', 'Бот ответил', { conversationId, replies: sent });
    }
    return;
  }

  if (job.provider === 'viber') {
    const channel = await findChannelById(job.channelId);
    if (!channel) {
      log('warn', 'Канал Viber не найден или отключён', { channelId: job.channelId });
      return;
    }

    const m = normalizeViber(job.payload as never, {
      tenantId: channel.tenant_id,
      channelId: channel.id,
    });
    if (!m) return;

    const { inserted, conversationId, contactId } = await persistMessage(m);
    log('info', inserted ? 'Сообщение сохранено' : 'Дубликат, пропущен', {
      channelId: channel.id, externalId: m.externalId, channelType: VIBER_CHANNEL,
    });
    if (inserted && contactId) await enqueueCrm(m, contactId, conversationId);
    if (inserted && conversationId) {
      const sent = await onInbound(m, conversationId);
      if (sent) log('info', 'Бот ответил', { conversationId, replies: sent });
    }
    return;
  }
  // Prom.ua: сообщение забрано опросом истории чата.
  if (job.provider === 'prom') {
    const channel = await findChannelById(job.channelId);
    if (!channel) {
      log('warn', 'Канал Prom не найден или отключён', { channelId: job.channelId });
      return;
    }
    const m = normalizeProm(job.payload as PromMessage, {
      tenantId: channel.tenant_id,
      channelId: channel.id,
    });
    if (!m) return;

    const { inserted, conversationId, contactId } = await persistMessage(m);
    if (inserted) {
      log('info', 'Сообщение сохранено', {
        channelId: channel.id, externalId: m.externalId, channelType: PROM_CHANNEL,
      });
    }
    if (inserted && contactId) await enqueueCrm(m, contactId, conversationId);
    if (inserted && conversationId) {
      const sent = await onInbound(m, conversationId);
      if (sent) log('info', 'Бот ответил', { conversationId, replies: sent });
    }
    return;
  }
  // Rozetka: то же, что и Viber, — сообщение уже забрано опросом.
  if (job.provider === 'rozetka') {
    const channel = await findChannelById(job.channelId);
    if (!channel) {
      log('warn', 'Канал Rozetka не найден или отключён', { channelId: job.channelId });
      return;
    }
    const m = normalizeRozetka(job.payload as RozetkaMessage, {
      tenantId: channel.tenant_id,
      channelId: channel.id,
    });
    if (!m) return;

    const { inserted, conversationId, contactId } = await persistMessage(m);
    if (inserted) {
      log('info', 'Сообщение сохранено', {
        channelId: channel.id, externalId: m.externalId, channelType: ROZETKA_CHANNEL,
      });
    }
    if (inserted && contactId) await enqueueCrm(m, contactId, conversationId);
    if (inserted && conversationId) {
      const sent = await onInbound(m, conversationId);
      if (sent) log('info', 'Бот ответил', { conversationId, replies: sent });
    }
    return;
  }
  /*
   * Шлюз WhatsApp. Разбор чужого формата сделал приёмник — он же
   * выбросил всё, что не сообщение. Здесь остаётся то же, что и в любом
   * канале: привести к общему виду, записать, отдать боту и CRM.
   */
  if (job.provider === 'gateway') {
    const channel = await findChannelById(job.channelId);
    if (!channel) {
      log('warn', 'Канал шлюза не найден или отключён', { channelId: job.channelId });
      return;
    }

    const m = normalizeGateway(job.payload as never, {
      tenantId: channel.tenant_id,
      channelId: channel.id,
    });
    if (!m) return;

    const { inserted, conversationId, contactId } = await persistMessage(m);
    log('info', inserted ? 'Сообщение сохранено' : 'Дубликат, пропущен', {
      channelId: channel.id, externalId: m.externalId, channelType: WHATSAPP_USER_CHANNEL,
    });
    if (inserted && contactId) await enqueueCrm(m, contactId, conversationId);
    /* Бот отвечает только на входящее. Сообщение, отправленное самим
       владельцем с телефона, мы записали ради полноты переписки — но
       отвечать на собственную реплику было бы разговором с зеркалом. */
    if (inserted && conversationId && m.direction === 'in') {
      const sent = await onInbound(m, conversationId);
      if (sent) log('info', 'Бот ответил', { conversationId, replies: sent });
    }
    return;
  }

  if (job.provider === 'telegram') {
    const channel = await findChannelById(job.channelId);
    if (!channel) {
      log('warn', 'Канал не найден или отключён', { channelId: job.channelId });
      return; // не ретраим: канал удалён, это не временная ошибка
    }

    // Реакция приезжает отдельным обновлением и сообщения не создаёт:
    // она меняет уже существующее.
    const reaction = normalizeTelegramReaction(job.payload as TelegramUpdate);
    if (reaction) {
      await applyReaction(channel.tenant_id, channel.id, reaction);
      return;
    }

    const messages = normalizeTelegram(
      { tenantId: channel.tenant_id, channelId: channel.id },
      job.payload as TelegramUpdate,
    );

    for (const m of messages) {
      const { inserted, messageId, conversationId, contactId, avatarFor } = await persistMessage(m);
      log('info', inserted ? 'Сообщение сохранено' : 'Дубликат, пропущен', {
        channelId: channel.id,
        externalId: m.externalId,
      });
      if (inserted && messageId) await enqueueMedia(m, messageId, 'telegram');
      if (inserted && avatarFor) await enqueueAvatar(m, avatarFor, 'telegram');
      if (inserted && contactId && m.direction === 'in') {
        await enqueueCrm(m, contactId, conversationId);
      }
      // Бот запускается только на новых входящих: на дубликате он
      // ответил бы второй раз на то же самое сообщение.
      if (inserted && conversationId && m.direction === 'in') {
        const sent = await onInbound(m, conversationId);
        if (sent) log('info', 'Бот ответил', { conversationId, replies: sent });
      }
    }
    return;
  }

  if (job.provider === 'resend') return handleEmailInbound(job);

  if (job.provider === 'meta') {
    const payload = job.payload as MetaWebhookPayload;
    if (payload.object === 'page' || payload.object === 'instagram') {
      const messaging = splitMessagingPayload(payload);
      // Комментарии приходят в тех же пачках, но другими полями, и
      // канал у них свой. Одна пачка может нести и то, и другое.
      const comments = splitCommentPayload(payload);

      for (const entry of messaging) await handleMessagingEntry(entry);
      for (const entry of comments) await handleCommentEntry(entry);

      /*
       * Пачка, из которой не вышло ничего.
       *
       * Раньше такая уходила в тишину: ни строки в логе, ни следа. А
       * «вебхук пришёл, но ничего не произошло» и «вебхук не приходил
       * вовсе» — это разные неисправности с разными причинами, и
       * различить их было нечем. На отладке подписок это стоило суток.
       *
       * Поэтому здесь остаётся запись с полями, которые Meta прислала:
       * по ним сразу видно, подписка ли не на то поле, пришёл ли
       * пробный вызов из кабинета или канал просто не подключён.
       */
      if (!messaging.length && !comments.length) {
        const fields = new Set<string>();
        let withMessaging = 0;
        for (const entry of payload.entry ?? []) {
          for (const change of entry.changes ?? []) if (change.field) fields.add(change.field);
          if (Array.isArray(entry.messaging) && entry.messaging.length) withMessaging += 1;
        }
        log('debug', 'Вебхук Meta ни во что не превратился', {
          object: payload.object,
          entries: (payload.entry ?? []).length,
          fields: Array.from(fields).join(',') || 'нет',
          withMessaging,
        });
      }
      return;
    }
    const phoneNumberId = extractWhatsAppPhoneNumberId(payload);

    if (!phoneNumberId) {
      log('debug', 'Вебхук Meta без phone_number_id — вероятно, только статусы');
      return;
    }

    const channel = await findChannel('whatsapp', phoneNumberId);
    if (!channel) {
      log('warn', 'Канал WhatsApp не найден', { phoneNumberId });
      return;
    }

    const messages = normalizeWhatsApp(
      { tenantId: channel.tenant_id, channelId: channel.id },
      payload,
    );

    for (const m of messages) {
      const { inserted, messageId, conversationId, contactId, avatarFor } = await persistMessage(m);
      log('info', inserted ? 'Сообщение сохранено' : 'Дубликат, пропущен', {
        channelId: channel.id,
        externalId: m.externalId,
      });
      if (inserted && messageId) await enqueueMedia(m, messageId, 'meta');
      if (inserted && avatarFor) await enqueueAvatar(m, avatarFor, 'meta');
      if (inserted && contactId && m.direction === 'in') {
        await enqueueCrm(m, contactId, conversationId);
      }
      if (inserted && conversationId && m.direction === 'in') {
        const sent = await onInbound(m, conversationId);
        if (sent) log('info', 'Бот ответил', { conversationId, replies: sent });
      }
    }

    // Звонки приходят тем же вебхуком, но своим полем: сообщений в
    // такой пачке нет, и цикл выше для неё пуст.
    for (const ev of extractWaCalls(payload)) {
      try {
        await handleWaCall(channel, ev);
      } catch (err) {
        log('warn', 'Событие звонка WhatsApp не обработано', {
          channelId: channel.id, callId: ev.callId, kind: ev.kind,
          error: err instanceof Error ? err.message : String(err),
        });
      }
    }
  }
}

/**
 * Контакт и диалог для звонка WhatsApp.
 *
 * Клиент может позвонить, ни разу не написав: кнопка звонка стоит у
 * него в профиле компании. Тогда диалога ещё нет, а оператору нужно
 * где-то увидеть, кто звонит, и куда-то записать, что звонок был.
 * Заводим то же, что завело бы первое сообщение, — но без сообщения.
 */
async function ensureCallConversation(
  tenantId: string,
  channelId: string,
  peer: string,
  name: string | undefined,
  at: Date,
): Promise<{ conversationId: string; contactId: string }> {
  return withTenant(pool, tenantId, (db) =>
    ensureCallConversationIn(db, {
      tenantId, channelId, channelType: 'whatsapp', peer, name, phone: '+' + peer, at,
    }),
  );
}

/**
 * Событие звонка WhatsApp.
 *
 * Здесь звонок только учитывается: кто звонит, в каком он состоянии,
 * чем закончился. Принимает и кладёт трубку api — по нажатию
 * оператора; сам голос идёт между браузером и Meta мимо нас.
 */
async function handleWaCall(channel: ChannelRow, ev: WaCallEvent): Promise<void> {
  const tenantId = channel.tenant_id;

  if (ev.kind === 'status') {
    // Гудки, ответ, отказ — только у исходящих. Запись о звонке уже
    // завёл api, когда оператор набрал; здесь её дополняем.
    const patch: WaCallState = {};
    if (ev.status === 'RINGING') patch.remoteRinging = '1';
    if (ev.status === 'ACCEPTED') {
      patch.state = 'active';
      patch.acceptedAt = String(ev.at.getTime());
    }
    if (ev.status === 'REJECTED') patch.rejected = '1';
    await patchWaCall(connection, ev.callId, patch);
    return;
  }

  if (ev.kind === 'connect') {
    if (ev.direction === 'out') {
      // Ответ Meta на наше предложение соединения. Может обогнать
      // запись api — поэтому пишем и то, что знаем сами.
      await patchWaCall(connection, ev.callId, {
        tenantId, channelId: channel.id, direction: 'out', peer: ev.peer,
        ...(ev.sdp ? { answerSdp: ev.sdp } : {}),
      }, { tenantId });
      return;
    }

    if (!ev.peer || !ev.sdp) {
      log('warn', 'Входящий звонок WhatsApp без номера или без SDP', { callId: ev.callId });
      return;
    }
    const { conversationId, contactId } =
      await ensureCallConversation(tenantId, channel.id, ev.peer, ev.peerName, ev.at);

    await patchWaCall(connection, ev.callId, {
      id: ev.callId, tenantId, channelId: channel.id, conversationId, contactId,
      direction: 'in', peer: ev.peer, ...(ev.peerName ? { peerName: ev.peerName } : {}),
      state: 'ringing', offerSdp: ev.sdp, startedAt: String(ev.at.getTime()),
    }, { tenantId });
    log('info', 'Входящий звонок WhatsApp', { channelId: channel.id, callId: ev.callId, conversationId });

    // Вкладка может быть закрыта: звонок — тот случай, когда
    // оповещение на телефон нужнее всего. Идёт тем же путём и с теми
    // же настройками, что новое сообщение.
    try {
      await notifier.notify(
        tenantId,
        'message.new',
        {
          who: ev.peerName ?? '+' + ev.peer,
          text: 'Вхідний дзвінок у WhatsApp',
          channel: 'whatsapp',
          channelId: channel.id,
          conversationId,
          call: 'ring',
          callId: ev.callId,
        },
        `call:${ev.callId}`,
      );
    } catch (err) {
      log('warn', 'Оповещение о звонке не ушло', {
        callId: ev.callId, error: err instanceof Error ? err.message : String(err),
      });
    }
    return;
  }

  // ── terminate ──
  const st = (await readWaCall(connection, ev.callId)) ?? {};
  const direction: 'in' | 'out' = st.direction === 'out' || ev.direction === 'out' ? 'out' : 'in';
  const peer = st.peer || ev.peer;

  let conversationId = st.conversationId ?? '';
  if (!conversationId && peer) {
    // Записи нет: Redis её потерял или звонок начался до выкладки.
    // Отметка в ленте всё равно должна появиться.
    conversationId = (await ensureCallConversation(tenantId, channel.id, peer, ev.peerName, ev.at)).conversationId;
  }

  const seconds = ev.duration ?? 0;
  const result = waCallResult({
    duration: seconds,
    accepted: Boolean(st.acceptedAt) && seconds > 0,
    rejected: st.rejected === '1',
  });

  if (conversationId) {
    await withTenant(pool, tenantId, (db) =>
      writeCallLog(db, {
        conversationId, callId: ev.callId, direction, result, seconds,
        userId: st.userId ?? null, at: ev.at,
      }),
    );
  }

  await patchWaCall(connection, ev.callId, {
    state: 'ended', endedAt: String(ev.at.getTime()), result,
    ...(seconds > 0 ? { seconds: String(seconds) } : {}),
    ...(ev.error ? { error: ev.error } : {}),
  }, { ttl: WA_CALL_ENDED_TTL });

  /* Карточка вызова на телефонах не должна висеть после конца звонка.
     Пропущенный остаётся в шторке уже как пропущенный; принятый или
     отклонённый убирается (обычно его ещё раньше убрал api). */
  if (direction === 'in' && conversationId) {
    const missed = result === 'no_answer';
    await notifier.notify(
      tenantId,
      'message.new',
      {
        who: st.peerName ?? (peer ? '+' + peer : null),
        text: missed ? 'Пропущений дзвінок у WhatsApp' : 'Дзвінок завершено',
        channel: 'whatsapp',
        channelId: channel.id,
        conversationId,
        call: missed ? 'missed' : 'end',
        callId: ev.callId,
      },
      `${missed ? 'call-missed' : 'call-end'}:${ev.callId}`,
    ).catch(() => undefined);
  }

  log('info', 'Звонок WhatsApp завершён', {
    channelId: channel.id, callId: ev.callId, direction, result, seconds,
    ...(ev.error ? { error: ev.error } : {}),
  });
}


async function metaCredentials(tenantId: string, channelId: string): Promise<MetaChannelCredentials | null> {
  const creds = await withTenant(pool, tenantId, async (db) => {
    const { rows } = await db.query<{ credentials_enc: Buffer }>(
      `SELECT credentials_enc FROM channels WHERE id = $1 LIMIT 1`,
      [channelId],
    );
    return rows[0]?.credentials_enc ?? null;
  });
  return creds ? decryptJson<MetaChannelCredentials>(masterKey, tenantId, creds) : null;
}

/**
 * Профиль собеседника в Messenger / Instagram.
 *
 * Имя в вебхуке не приходит — только числовой id. Запрашиваем профиль
 * один раз, при первом сообщении нового человека. Ошибку не пробрасываем:
 * без имени диалог всё равно должен появиться, просто с id вместо имени.
 */
async function metaProfile(
  type: 'messenger' | 'instagram',
  peerId: string,
  token: string,
): Promise<{ name?: string; username?: string; picture?: string }> {
  try {
    if (type === 'messenger') {
      const p = await graphGet<{ first_name?: string; last_name?: string; profile_pic?: string }>(
        peerId,
        { fields: 'first_name,last_name,profile_pic', access_token: token },
      );
      const name = [p.first_name, p.last_name].filter(Boolean).join(' ').trim();
      return Object.assign({}, name ? { name } : {}, p.profile_pic ? { picture: p.profile_pic } : {});
    }
    const p = await graphGet<{ name?: string; username?: string; profile_pic?: string }>(peerId, {
      fields: 'name,username,profile_pic',
      access_token: token,
    });
    return Object.assign(
      {},
      p.name || p.username ? { name: p.name || p.username } : {},
      p.username ? { username: p.username } : {},
      p.profile_pic ? { picture: p.profile_pic } : {},
    );
  } catch (err) {
    log('warn', 'Профиль собеседника не получен', { type, peerId, error: (err as Error).message });
    return {};
  }
}

async function identityExists(tenantId: string, type: string, peerId: string): Promise<boolean> {
  return withTenant(pool, tenantId, async (db) => {
    const { rows } = await db.query(
      `SELECT 1 FROM contact_identities WHERE tenant_id = $1 AND channel_type = $2 AND external_id = $3 LIMIT 1`,
      [tenantId, type, peerId],
    );
    return rows.length > 0;
  });
}

async function handleMessagingEntry(entry: MessagingEntry): Promise<void> {
  const channel = await findChannel(entry.channelType, entry.channelExternalId);
  if (!channel) {
    log('warn', 'Канал Meta не найден', { type: entry.channelType, id: entry.channelExternalId });
    return;
  }

  const messages = normalizeMessaging(
    { tenantId: channel.tenant_id, channelId: channel.id },
    entry,
    META_APP_ID,
  );

  const creds = await metaCredentials(channel.tenant_id, channel.id);
  for (const m of messages) {
    // Эхо собственной отправки должно успеть получить external_id,
    // иначе уникальный индекс его не узнает и в ленте будет копия.
    if (m.direction === 'out') await new Promise((r) => setTimeout(r, 3000));

    // Профиль спрашиваем у Meta, если собеседник новый: в вебхуке
    // приходит только числовой id, без имени и фото.
    let profile: { name?: string; username?: string; picture?: string } = {};
    const known = await identityExists(channel.tenant_id, m.channelType, m.peerId);
    if (creds && !known) {
      profile = await metaProfile(entry.channelType, m.peerId, creds.pageToken);
      if (profile.name) m.peerProfile.name = profile.name;
      if (profile.username) m.peerProfile.username = profile.username;
    }

    const { inserted, messageId, conversationId, contactId, avatarFor } = await persistMessage(m);
    log('info', inserted ? 'Сообщение сохранено' : 'Дубликат, пропущен', {
      channelId: channel.id,
      externalId: m.externalId,
    });
    if (inserted && messageId) await enqueueMedia(m, messageId, 'meta');
    if (inserted && contactId && m.direction === 'in') {
      await enqueueCrm(m, contactId, conversationId);
    }

    // Контакт без аватара мог появиться раньше — тогда профиль спрашиваем
    // сейчас. Иначе у давних диалогов аватар не появился бы никогда.
    if (avatarFor && creds) {
      if (!profile.picture && known) profile = await metaProfile(entry.channelType, m.peerId, creds.pageToken);
      if (profile.picture) {
        await enqueueAvatar(m, avatarFor, 'meta', profile.picture);
        log('info', 'Аватар Meta поставлен в очередь', { contactId: avatarFor });
      } else {
        log('warn', 'Meta не отдала фото профиля', { contactId: avatarFor, peerId: m.peerId });
      }
    }
    if (inserted && conversationId && m.direction === 'in') {
      const sent = await onInbound(m, conversationId);
      if (sent) log('info', 'Бот ответил', { conversationId, replies: sent });
    }
  }

  // Реакции после сообщений: в одной пачке реакция может прийти
  // на сообщение, которое записывается строкой выше.
  for (const r of normalizeMessagingReactions(entry)) {
    await applyReaction(channel.tenant_id, channel.id, r);
  }
}

/** Ключ Resend. Пусто — почтовый канал в этом окружении не работает. */
const RESEND = process.env['RESEND_API_KEY']
  ? {
      apiKey: process.env['RESEND_API_KEY'] as string,
      ...(process.env['RESEND_API_ROOT'] ? { root: process.env['RESEND_API_ROOT'] as string } : {}),
    }
  : null;

/**
 * Входящее письмо.
 *
 * В вебхуке приходят только метаданные, поэтому письмо забирается по
 * идентификатору целиком — с телом, заголовками и списком вложений.
 * Канал ищем по домену получателя: адресов у домена сколько угодно
 * (support@, info@, sales@), и заводить канал под каждый значило бы
 * заставлять клиента подключать домен по три раза.
 */
async function handleEmailInbound(job: InboundJob): Promise<void> {
  if (!RESEND) {
    log('warn', 'Пришло письмо, но ключ Resend не задан');
    return;
  }

  const body = job.payload as { data?: { email_id?: string; to?: string[] } };
  const emailId = body?.data?.email_id;
  if (!emailId) return;

  let mail;
  try {
    mail = await resendReceivedEmail(RESEND, emailId);
  } catch (err) {
    if (err instanceof ResendError && (err.status === 404 || err.authFailed)) {
      log('warn', 'Resend не отдал письмо', { emailId, status: err.status });
      throw new UnrecoverableError(err.message);
    }
    throw err;
  }

  // Получателей может быть несколько: наш адрес ищем среди них, а не
  // берём первый попавшийся — письмо могло прийти копией.
  const targets = [...(mail.to ?? []), ...(body.data?.to ?? [])];
  let channel = null;
  for (const t of targets) {
    const domain = addressDomain(parseAddress(t).email);
    if (!domain) continue;
    channel = await findChannel(EMAIL_CHANNEL, domain);
    if (channel) break;
  }
  if (!channel) {
    log('warn', 'Канал почты не найден', { to: targets.join(',') });
    return;
  }

  const m = normalizeEmail({ tenantId: channel.tenant_id, channelId: channel.id }, mail);
  if (!m) {
    log('warn', 'Письмо без отправителя пропущено', { emailId });
    return;
  }

  const { inserted, messageId, conversationId, contactId } = await persistMessage(m);
  log('info', inserted ? 'Письмо сохранено' : 'Дубликат письма, пропущен', {
    channelId: channel.id,
    externalId: m.externalId,
  });
  if (!inserted) return;

  // Вложения качаются по временной ссылке, и ссылку надо ещё получить:
  // в письме лежит только идентификатор. Обе операции — работа очереди
  // вложений, поэтому сюда едет идентификатор письма и вложения.
  if (messageId) await enqueueMedia(m, messageId, 'resend', mail.id);
  if (contactId) await enqueueCrm(m, contactId, conversationId);
  if (conversationId) {
    const sent = await onInbound(m, conversationId);
    if (sent) log('info', 'Бот ответил на письмо', { conversationId, replies: sent });
  }
}

/**
 * Входящий комментарий под постом.
 *
 * От личного сообщения отличается тремя вещами, и все три здесь видны.
 *
 * Профиль у Meta не спрашиваем: имя и ник приходят прямо в вебхуке, а
 * лишний поход в Graph API на каждый комментарий под вирусным постом —
 * это отказ по лимитам ровно в тот момент, когда комментариев много.
 *
 * Бот молчит. Ответ под постом видят все, и автоматический текст,
 * написанный для личной переписки, здесь читается как ответ невпопад на
 * глазах у всей ленты. Оповещение и раздача ответственного при этом
 * работают: человек должен узнать о комментарии так же быстро.
 */
async function handleCommentEntry(entry: CommentEntry): Promise<void> {
  const channel = await findChannel(entry.channelType, entry.channelExternalId);
  if (!channel) {
    // Обычное дело: страница подключена как Messenger, а комментарии
    // не брали. Подписка на ленту общая, поэтому событие приходит.
    log('debug', 'Канал комментариев не подключён', {
      type: entry.channelType,
      id: entry.channelExternalId,
    });
    return;
  }

  const creds = await metaCredentials(channel.tenant_id, channel.id);
  const messages = normalizeComments(
    { tenantId: channel.tenant_id, channelId: channel.id },
    entry,
    [creds?.pageId, creds?.igId, entry.channelExternalId],
  );

  for (const m of messages) {
    const { inserted, messageId, conversationId, contactId } = await persistMessage(m);
    log('info', inserted ? 'Комментарий сохранён' : 'Дубликат комментария, пропущен', {
      channelId: channel.id,
      externalId: m.externalId,
    });
    if (!inserted) continue;
    if (messageId) await enqueueMedia(m, messageId, 'meta');
    if (contactId) await enqueueCrm(m, contactId, conversationId);
    if (conversationId) {
      await assignConversation(m, conversationId);
      await announceNew(m, conversationId);
    }
  }

  // Пост забирается после сохранения и по разу на пост, а не на
  // комментарий: под одной записью их приходит сотня, и сотня запросов
  // в Graph — это отказ по лимитам ровно в тот момент, когда пост
  // выстрелил.
  if (creds?.pageToken) {
    const posts = new Set(
      messages.map((m) => m.content.comment?.postId).filter((p): p is string => !!p),
    );
    for (const postId of posts) {
      await rememberPost(channel, creds.pageToken, entry.channelType, postId);
    }
  }
}

/**
 * Запомнить пост, под которым идёт разговор.
 *
 * Идём в Graph только если текста ещё нет. Это и есть вся защита от
 * лимитов: первый комментарий под постом стоит один запрос, следующие
 * девяносто девять — ни одного.
 *
 * Отказ не роняет приём комментария и не повторяется: комментарий уже
 * сохранён и важнее поста. Пост удалён, маркер потерял права на
 * страницу, у записи закрыт доступ — во всех случаях оператор просто
 * увидит ветку без шапки, как видел до сих пор.
 */
async function rememberPost(
  channel: { id: string; tenant_id: string },
  token: string,
  channelType: string,
  postId: string,
): Promise<void> {
  const known = await withTenant(pool, channel.tenant_id, async (db) => {
    const { rowCount } = await db.query(
      `SELECT 1 FROM social_posts
        WHERE channel_id = $1 AND post_id = $2 LIMIT 1`,
      [channel.id, postId],
    );
    return (rowCount ?? 0) > 0;
  });
  if (known) return;

  let post;
  try {
    post = await fetchSocialPost(
      channelType === 'instagram_comments' ? 'instagram' : 'facebook',
      postId,
      token,
    );
  } catch (err) {
    log('debug', 'Пост не прочитан', {
      channelId: channel.id,
      postId,
      error: err instanceof Error ? err.message : String(err),
    });
    return;
  }

  await withTenant(pool, channel.tenant_id, async (db) => {
    await db.query(
      `INSERT INTO social_posts (tenant_id, channel_id, post_id, text, permalink, picture, posted_at)
            VALUES ($1, $2, $3, $4, $5, $6, $7)
       ON CONFLICT (tenant_id, channel_id, post_id) DO NOTHING`,
      [
        channel.tenant_id,
        channel.id,
        postId,
        post.text ?? null,
        post.permalink ?? null,
        post.picture ?? null,
        post.postedAt ?? null,
      ],
    );
  });
  log('info', 'Пост запомнен', { channelId: channel.id, postId });
}

/**
 * Входящее из номерного Telegram.
 *
 * Сообщение уже нормализовано сервисом sessions, вложения уже лежат
 * в хранилище. Здесь то же, что для остальных каналов: запись,
 * аватар, бот. Канал перепроверяется по маршрутам: пока задача
 * стояла в очереди, его могли отключить.
 */
async function handleMtprotoInbound(job: InboundJob): Promise<void> {
  const channel = await findChannelById(job.channelId);
  if (!channel || channel.tenant_id !== job.tenantId) {
    log('warn', 'Канал не найден или отключён', { channelId: job.channelId });
    return;
  }
  const payload = job.payload as MtprotoInboundPayload;
  const m: UnifiedMessage = {
    ...payload.message,
    tenantId: channel.tenant_id,
    channelId: channel.id,
    channelType: 'telegram_user',
    sentAt: new Date(payload.message.sentAt),
  };
  const { inserted, conversationId, contactId, avatarFor } = await persistMessage(m);
  log('info', inserted ? 'Сообщение сохранено' : 'Дубликат, пропущен', {
    channelId: channel.id,
    externalId: m.externalId,
  });
  if (inserted && contactId && m.direction === 'in') {
    await enqueueCrm(m, contactId, conversationId);
  }

  if (avatarFor && payload.avatarKey) {
    const set = await withTenant(pool, channel.tenant_id, async (db) => {
      const { rowCount } = await db.query(
        `UPDATE contacts SET avatar_url = $2 WHERE id = $1 AND avatar_url IS NULL`,
        [avatarFor, payload.avatarKey],
      );
      return rowCount ?? 0;
    });
    log(set ? 'info' : 'debug', set ? 'Аватар привязан к контакту' : 'Аватар не привязан', {
      contactId: avatarFor,
      key: payload.avatarKey,
    });
  } else if (avatarFor) {
    log('debug', 'Аватар не приехал вместе с сообщением', { contactId: avatarFor });
  }
  if (inserted && conversationId && m.direction === 'in') {
    const sent = await onInbound(m, conversationId);
    if (sent) log('info', 'Бот ответил', { conversationId, replies: sent });
  }
}

/**
 * Запись реакции клиента на сообщение.
 *
 * Telegram присылает полный новый набор реакций пользователя, а не
 * разницу, поэтому здесь нет логики «добавить/убрать» — набор просто
 * заменяется. Пустой массив означает, что реакцию сняли.
 *
 * Если сообщение не нашлось, это не ошибка: реакцию могли поставить
 * на сообщение, отправленное до подключения канала.
 */
async function applyReaction(
  tenantId: string,
  channelId: string,
  event: ReactionEvent,
): Promise<void> {
  const updated = await withTenant(pool, tenantId, async (db) => {
    const { rowCount } = await db.query(
      `UPDATE messages
          SET reactions = $3::jsonb
        WHERE channel_id = $1 AND external_id = $2`,
      [
        channelId,
        event.externalId,
        JSON.stringify(event.emojis.map((emoji) => ({ emoji, by: 'customer' }))),
      ],
    );
    return rowCount ?? 0;
  });

  log(updated ? 'info' : 'debug',
    updated ? 'Реакция записана' : 'Реакция на неизвестное сообщение',
    { externalId: event.externalId, emojis: event.emojis });
}

// ═══════════════════════════════════════════════════════════════════════
// Чат-бот: автоответы по правилам
// ═══════════════════════════════════════════════════════════════════════

/**
 * Почему правила, а не граф сценария.
 *
 * Визуальный конструктор сценариев выглядит внушительнее, но у него есть
 * свойство, которое дорого стоит в поддержке: состояние. Подписчик
 * «застревает» на шаге, и понять, почему он не отвечает, можно только
 * подняв его состояние в базе. Правило же не имеет состояния: пришёл
 * текст — посчитали — ответили. Это покрывает почти все реальные
 * автоответы: приветствие, прайс, часы работы, адрес, «оператор».
 *
 * Три предохранителя, без которых бот превращается в проблему:
 *   · после ответа живого оператора бот в диалоге молчит;
 *   · приветствие уходит ровно один раз за диалог;
 *   · сработавшее правило со stop_after останавливает разбор.
 */

interface BotRule {
  id: string;
  trigger_type: 'welcome' | 'equals' | 'contains' | 'fallback';
  keywords: string[];
  reply_text: string;
  stop_after: boolean;
}

interface ConvState {
  bot_enabled: boolean;
  bot_replied_at: Date | null;
  human_recently: boolean;
  assignee_id: string | null;
  incoming_count: string;
}

/**
 * Пауза бота после ответа оператора.
 *
 * Первая версия молчала до конца диалога: ответил человек — бот выключен
 * навсегда. Это оказалось слишком грубо. Диалог живёт неделями: клиент
 * пишет в понедельник, оператор отвечает, а в пятницу тот же клиент
 * ночью спрашивает про цену — и не получает ничего, хотя правило есть
 * и включено. Со стороны это выглядит просто как «бот не работает».
 *
 * Полчаса — время, за которое разговор либо продолжается, либо
 * заканчивается. Внутри этого окна автоответ действительно перебивал бы
 * живую беседу; за его пределами он снова полезен.
 */
/**
 * Сколько бот молчит после ответа оператора, если компания не задала
 * своё число. Тридцать минут — разговор, в который бот влезать не
 * должен; ноль в настройках означает «не молчать вовсе».
 */
const BOT_PAUSE_DEFAULT_MIN = 30;

function ruleMatches(rule: BotRule, text: string, isFirstMessage: boolean): boolean {
  const t = text.trim().toLowerCase();

  if (rule.trigger_type === 'welcome') return isFirstMessage;
  if (rule.trigger_type === 'fallback') return true;
  if (!t) return false;

  if (rule.trigger_type === 'equals') {
    return rule.keywords.some((k) => k === t);
  }
  return rule.keywords.some((k) => k.length > 0 && t.includes(k));
}

/**
 * Подбор и отправка автоответа на входящее сообщение.
 *
 * Возвращает число отправленных ответов — для лога.
 */
/**
 * Постановка задачи на связку с CRM.
 *
 * Ставится один раз на контакт: ключ задачи — идентификатор контакта,
 * и повторная постановка за то же сообщение ничего не создаст. Внутри
 * задача ещё раз убеждается, что связи нет, — иначе два входящих
 * подряд от нового человека завели бы в CRM два лида.
 */
async function enqueueCrm(
  msg: UnifiedMessage,
  contactId: string,
  conversationId: string | null,
): Promise<void> {
  const text = typeof msg.content.text === 'string' ? msg.content.text : '';
  await crmQueue.add(
    'sync',
    {
      tenantId: msg.tenantId,
      contactId,
      conversationId,
      channelType: msg.channelType,
      ...(text ? { firstText: text.slice(0, 500) } : {}),
    },
    { jobId: jobKey('crm', contactId) },
  );
}

/**
 * Автоматика: выбор сценария и его выполнение.
 *
 * Сценарий — цепочка шагов, а не одно правило. Поэтому здесь две части:
 * решение «запускать ли и что», и сам ход по шагам, который умеет
 * останавливаться на паузе или ожидании ответа и продолжаться через
 * очередь — даже если сервис между этими моментами перезапустили.
 */

interface ConvState {
  bot_enabled: boolean;
  bot_replied_at: Date | null;
  assignee_id: string | null;
  human_recently: boolean;
  incoming_count: string;
}

interface RunRow {
  id: string;
  scenario_id: string;
  step_index: number;
  waiting_for: string | null;
  answers: Record<string, string>;
  channel_id: string;
}

/** Строка сценария из базы в вид, понятный чистой части в core. */
function toScenario(row: {
  id: string;
  channel_id: string | null;
  trigger_type: string;
  keywords: string[];
  schedule: unknown;
  steps: unknown;
  priority: number;
}): ScenarioLike {
  return {
    id: row.id,
    channelId: row.channel_id,
    triggerType: row.trigger_type as ScenarioLike['triggerType'],
    keywords: row.keywords ?? [],
    schedule: (row.schedule ?? {}) as ScenarioLike['schedule'],
    steps: (row.steps ?? []) as ScenarioStep[],
    priority: row.priority,
  };
}

/**
 * Отправка сообщения от имени бота.
 *
 * Пишется в ту же ленту с пометкой «бот»: оператор должен видеть, что
 * клиенту уже ответили, и что именно. Иначе он здоровается второй раз.
 */
async function botSay(
  tenantId: string,
  conversationId: string,
  channelId: string,
  text: string,
  attachments?: Array<Record<string, unknown>>,
): Promise<void> {
  const messageId = await withTenant(pool, tenantId, async (db) => {
    const { rows } = await db.query<{ id: string }>(
      `INSERT INTO messages
         (tenant_id, conversation_id, channel_id, direction, sender_type,
          content, status, sent_at)
       VALUES ($1, $2, $3, 'out', 'bot', $4, 'pending', now())
       RETURNING id`,
      [
        tenantId,
        conversationId,
        channelId,
        JSON.stringify(
          Object.assign(text ? { text } : {}, attachments?.length ? { attachments } : {}),
        ),
      ],
    );
    await db.query(
      `UPDATE conversations SET bot_replied_at = now(), last_message_at = now() WHERE id = $1`,
      [conversationId],
    );
    return rows[0]!.id;
  });

  await outboundQueue.add(
    'send',
    { tenantId, channelId, conversationId, messageId, idempotencyKey: messageId },
    { jobId: messageId },
  );
}

/**
 * Ход по шагам.
 *
 * Возвращает число отправленных сообщений — оно уходит в журнал, чтобы
 * «бот молчит» и «бот отработал, но шагов не было» не выглядели одинаково.
 *
 * Ограничение в сорок шагов за один заход — защита от кольца: развилка,
 * которая прыгает сама на себя, иначе крутилась бы вечно и выжирала
 * соединение с базой.
 */
async function advanceRun(tenantId: string, runId: string): Promise<number> {
  let sent = 0;

  for (let guard = 0; guard < 40; guard++) {
    const run = await withTenant(pool, tenantId, async (db) => {
      const { rows } = await db.query<
        RunRow & { steps: ScenarioStep[]; conversation_id: string; status: string }
      >(
        `SELECT r.id, r.scenario_id, r.step_index, r.waiting_for, r.answers, r.status,
                r.conversation_id, s.steps, c.channel_id
           FROM scenario_runs r
           JOIN scenarios s ON s.id = r.scenario_id
           JOIN conversations c ON c.id = r.conversation_id
          WHERE r.id = $1`,
        [runId],
      );
      return rows[0] ?? null;
    });

    if (!run || run.status === 'done' || run.status === 'stopped') return sent;

    const steps = (run.steps ?? []) as ScenarioStep[];
    const step = steps[run.step_index];

    // Шаги кончились — сценарий отработал.
    if (!step) {
      await withTenant(pool, tenantId, async (db) => {
        await db.query(
          `UPDATE scenario_runs SET status = 'done', waiting_for = NULL, updated_at = now()
            WHERE id = $1`,
          [runId],
        );
        await db.query(
          `UPDATE scenarios SET runs_finished = runs_finished + 1 WHERE id = $1`,
          [run.scenario_id],
        );
      });
      return sent;
    }

    const goNext = async (index: number): Promise<void> => {
      await withTenant(pool, tenantId, async (db) => {
        await db.query(
          `UPDATE scenario_runs
              SET step_index = $2, status = 'running', waiting_for = NULL,
                  wait_until = NULL, updated_at = now()
            WHERE id = $1`,
          [runId, index],
        );
      });
    };

    switch (step.kind) {
      case 'message':
        await botSay(tenantId, run.conversation_id, run.channel_id, step.text, step.attachments);
        sent++;
        await goNext(run.step_index + 1);
        break;

      case 'delay': {
        await withTenant(pool, tenantId, async (db) => {
          await db.query(
            `UPDATE scenario_runs
                SET status = 'waiting', waiting_for = 'time',
                    wait_until = now() + ($2 || ' seconds')::interval,
                    step_index = $3, updated_at = now()
              WHERE id = $1`,
            [runId, String(step.seconds), run.step_index + 1],
          );
        });
        await scenarioQueue.add(
          'continue',
          { tenantId, runId, reason: 'delay' },
          { delay: step.seconds * 1000, jobId: jobKey('scn', runId, String(run.step_index)) },
        );
        return sent;
      }

      case 'ask': {
        await botSay(tenantId, run.conversation_id, run.channel_id, step.text);
        sent++;
        await withTenant(pool, tenantId, async (db) => {
          await db.query(
            `UPDATE scenario_runs
                SET status = 'waiting', waiting_for = 'reply', step_index = $2,
                    wait_until = CASE WHEN $3::int > 0
                                      THEN now() + ($3 || ' minutes')::interval END,
                    updated_at = now()
              WHERE id = $1`,
            [runId, run.step_index + 1, String(step.timeoutMinutes ?? 0)],
          );
        });
        if (step.timeoutMinutes) {
          await scenarioQueue.add(
            'continue',
            { tenantId, runId, reason: 'timeout' },
            {
              delay: step.timeoutMinutes * 60_000,
              jobId: jobKey('scn-to', runId, String(run.step_index)),
            },
          );
        }
        return sent;
      }

      case 'condition': {
        const last = run.answers?.['__last'] ?? '';
        const hit = answerMatches(step.contains, last);
        const next = hit ? step.goto : (step.elseGoto ?? run.step_index + 1);
        // Прыжок назад разрешён — им делают повтор вопроса, — но только
        // в пределах сценария; всё остальное считаем концом.
        await goNext(next >= 0 && next < steps.length ? next : steps.length);
        break;
      }

      case 'tag':
        await withTenant(pool, tenantId, async (db) => {
          await db.query(
            `UPDATE conversations
                SET tags = ARRAY(SELECT DISTINCT unnest(tags || $2::text))
              WHERE id = $1`,
            [run.conversation_id, step.tag],
          );
        });
        await goNext(run.step_index + 1);
        break;

      case 'handoff':
        await withTenant(pool, tenantId, async (db) => {
          // Бот замолкает в этом диалоге: дальше разговор ведёт человек.
          await db.query(
            `UPDATE conversations SET bot_enabled = false, status = 'open' WHERE id = $1`,
            [run.conversation_id],
          );
          await db.query(
            `UPDATE scenario_runs SET status = 'done', waiting_for = NULL, updated_at = now()
              WHERE id = $1`,
            [runId],
          );
        });
        log('info', 'Сценарий передал диалог оператору', {
          conversationId: run.conversation_id,
          note: step.note,
        });
        return sent;

      case 'close':
        await withTenant(pool, tenantId, async (db) => {
          await db.query(`UPDATE conversations SET status = 'resolved' WHERE id = $1`, [
            run.conversation_id,
          ]);
          await db.query(
            `UPDATE scenario_runs SET status = 'done', waiting_for = NULL, updated_at = now()
              WHERE id = $1`,
            [runId],
          );
        });
        return sent;

      default:
        await goNext(run.step_index + 1);
    }
  }

  log('warn', 'Сценарий остановлен: слишком много шагов подряд', { runId });
  await withTenant(pool, tenantId, async (db) => {
    await db.query(`UPDATE scenario_runs SET status = 'stopped' WHERE id = $1`, [runId]);
  });
  return sent;
}

/**
 * Ответ ИИ, когда ни один сценарий не подошёл.
 *
 * Сценарии закрывают известные случаи — приветствие, часы работы,
 * прайс. Всё остальное раньше оставалось без ответа до прихода
 * оператора. Если компания подключила модель и выбрала режим «auto»,
 * отвечает она.
 *
 * Два запрета жёстче любой модели: разговор про деньги, возврат и
 * жалобу, а также прямая просьба позвать человека, оставляются
 * человеку. Ошибка модели в этих местах стоит клиента.
 */
interface AiRow {
  provider: string;
  base_url: string;
  model: string;
  api_key_enc: Buffer | null;
  system_prompt: string;
  mode: string;
  history_size: number;
  max_tokens: number;
  is_active: boolean;
}

/** Пауза бота у этой компании. Настройка живёт в tenants — RLS там нет. */
async function botPauseMinutes(tenantId: string): Promise<number> {
  return withSystem(pool, 'пауза бота', async (db) => {
    const { rows } = await db.query<{ bot_pause_minutes: number }>(
      `SELECT bot_pause_minutes FROM tenants WHERE id = $1`,
      [tenantId],
    );
    const value = rows[0]?.bot_pause_minutes;
    return typeof value === 'number' ? value : BOT_PAUSE_DEFAULT_MIN;
  });
}

async function aiAnswer(
  msg: UnifiedMessage,
  conversationId: string,
  text: string,
): Promise<number> {
  const row = await withTenant(pool, msg.tenantId, async (db) => {
    const { rows } = await db.query<AiRow>(
      `SELECT provider, base_url, model, api_key_enc, system_prompt, mode,
              history_size, max_tokens, is_active
         FROM ai_settings WHERE tenant_id = $1`,
      [msg.tenantId],
    );
    return rows[0] ?? null;
  });

  if (!row || !row.is_active || row.mode !== 'auto' || !row.api_key_enc) return 0;

  if (needsHuman(text)) {
    log('info', 'ИИ промолчал: разговор для человека', { conversationId });
    // Молчание ИИ — это и есть передача человеку. Без оповещения она
    // выглядит как «бот сломался»: клиент ждёт, а в инбокс никто не
    // смотрит, потому что «там же робот отвечает».
    await notifier
      .notify(
        msg.tenantId,
        'ai.handoff',
        {
          who: msg.peerProfile.name ?? null,
          text,
          channel: msg.channelType,
          channelId: msg.channelId,
          conversationId,
        },
        `ai.handoff:${conversationId}:${Math.floor(Date.now() / 3600_000)}`,
      )
      .catch(() => undefined);
    return 0;
  }

  let key = '';
  try {
    key = decryptJson<{ key: string }>(masterKey, msg.tenantId, row.api_key_enc).key;
  } catch {
    log('warn', 'Ключ ИИ не расшифровался', { tenantId: msg.tenantId });
    return 0;
  }

  const turns = await withTenant(pool, msg.tenantId, async (db) => {
    const { rows } = await db.query<{ direction: string; body: string | null }>(
      AI_HISTORY_SQL,
      [conversationId, row.history_size],
    );
    return rows.reverse().map<AiTurn>((m) => ({
      fromClient: m.direction === 'in',
      text: m.body ?? '',
    }));
  });
  if (!turns.length) return 0;

  try {
    const answer = await askModel({
      provider: row.provider as AiProvider,
      baseUrl: row.base_url,
      apiKey: key,
      model: row.model,
      systemPrompt: row.system_prompt,
      maxTokens: row.max_tokens,
    }, turns);
    await botSay(msg.tenantId, conversationId, msg.channelId, answer);
    log('info', 'ИИ ответил клиенту', { conversationId });
    return 1;
  } catch (err) {
    // Молчание лучше отговорки: оператор увидит непрочитанный диалог,
    // а причина ляжет в настройки, где её ищут.
    const message = err instanceof AiError ? err.message : 'Не удалось обратиться к провайдеру';
    log('warn', 'ИИ не ответил', { conversationId, reason: message });
    await withTenant(pool, msg.tenantId, async (db) => {
      await db.query(`UPDATE ai_settings SET last_error = $2 WHERE tenant_id = $1`,
        [msg.tenantId, message]);
    });
    return 0;
  }
}

/**
 * Канал перестал работать.
 *
 * Отдельная функция, потому что мест три: отозванный токен бота,
 * отозванный доступ к странице Meta и негодный ключ партнёра Viber.
 * Оповещение здесь важнее прочих: пока канал лежит, клиенты пишут в
 * пустоту, и узнать об этом больше неоткуда.
 */
async function announceChannelDown(
  tenantId: string,
  channelId: string,
  detail: string,
): Promise<void> {
  try {
    const name = await withTenant(pool, tenantId, async (db) => {
      const { rows } = await db.query<{ display_name: string }>(
        `SELECT display_name FROM channels WHERE id = $1`,
        [channelId],
      );
      return rows[0]?.display_name ?? null;
    });
    await notifier.notify(
      tenantId,
      'channel.down',
      { channel: name, channelId, text: detail },
      // Раз в сутки на канал: чинить его всё равно человеку, и
      // напоминать об этом каждой неудачной отправкой — травля.
      `channel.down:${channelId}:${Math.floor(Date.now() / 86_400_000)}`,
    );
  } catch (err) {
    log('warn', 'Оповещение о канале не поставлено', {
      channelId, error: err instanceof Error ? err.message : String(err),
    });
  }
}

/**
 * Что делаем, когда клиент написал.
 *
 * Два действия: рассказать людям (если это начало разговора) и дать
 * ответить боту. Оба вызываются из четырёх мест — по одному на канал, —
 * и собраны здесь, чтобы пятый канал не появился без оповещений.
 */
/**
 * Открытая линия Битрикса: включена ли она у компании.
 *
 * Спрашивается на каждом входящем, поэтому ответ живёт полминуты:
 * таблица порталов крошечная, но ходить в неё на каждое сообщение
 * каждой компании незачем.
 */
const olCache = new Map<string, { on: boolean; at: number }>();

async function olEnabled(tenantId: string): Promise<boolean> {
  const hit = olCache.get(tenantId);
  if (hit && Date.now() - hit.at < 30_000) return hit.on;
  const on = await withSystem(pool, 'открытая линия Битрикса', async (db) => {
    const { rows } = await db.query(
      `SELECT 1 FROM bitrix_portals WHERE tenant_id = $1 AND ol_on AND ol_line IS NOT NULL LIMIT 1`,
      [tenantId],
    );
    return rows.length > 0;
  });
  if (olCache.size > 5000) olCache.clear();
  olCache.set(tenantId, { on, at: Date.now() });
  return on;
}

/** Сообщение клиента — в чат открытой линии. Ошибка здесь не должна задеть ни бота, ни раздачу. */
async function mirrorOpenLine(msg: UnifiedMessage, conversationId: string): Promise<void> {
  try {
    if (msg.direction !== 'in' || isCommentChannel(msg.channelType)) return;
    if (!(await olEnabled(msg.tenantId))) return;
    const text = typeof msg.content.text === 'string' ? msg.content.text : '';
    const files = (msg.content.attachments ?? []).map((a) => a.type);
    await crmQueue.add(
      'sync',
      {
        tenantId: msg.tenantId,
        contactId: '',
        conversationId,
        channelType: msg.channelType,
        kind: 'openline',
        openline: {
          messageId: msg.externalId,
          text: text.slice(0, 4000),
          files,
          sentAt: msg.sentAt.toISOString(),
        },
      },
      {
        jobId: jobKey('ol', createHash('sha1').update(`${msg.channelId}|${msg.externalId}`).digest('hex')),
      },
    );
  } catch (err) {
    log('warn', 'Сообщение не поставлено в открытую линию', {
      error: err instanceof Error ? err.message : String(err),
    });
  }
}

async function onInbound(msg: UnifiedMessage, conversationId: string): Promise<number> {
  await mirrorOpenLine(msg, conversationId);
  await assignConversation(msg, conversationId);
  await announceNew(msg, conversationId);
  return runBot(msg, conversationId);
}

/**
 * Раздать новый диалог.
 *
 * Пока ответственного нет, диалог ничей: каждый оператор думает, что его
 * возьмёт другой, и дольше всех ждёт клиент. Круг идёт по тем, кому
 * канал виден, — назначить на человека, который канал не видит, значит
 * спрятать от него же его работу.
 *
 * Пустой список доступа означает «канал виден всем»: так устроен ACL, и
 * здесь это правило повторяется, а не изобретается заново.
 */
async function assignConversation(msg: UnifiedMessage, conversationId: string): Promise<void> {
  try {
    const assigned = await withTenant(pool, msg.tenantId, async (db) => {
      const { rows: ch } = await db.query<{ routing: unknown }>(
        `SELECT routing FROM channels WHERE id = $1`,
        [msg.channelId],
      );
      const routing = parseRouting(ch[0]?.routing);
      if (routing.mode === 'none') return null;

      // Уже взятый диалог не перераспределяем: человек мог взять его
      // руками за секунду до нас.
      const { rows: conv } = await db.query<{ assignee_id: string | null }>(
        `SELECT assignee_id FROM conversations WHERE id = $1`,
        [conversationId],
      );
      if (!conv[0] || conv[0].assignee_id) return null;

      const { rows: people } = await db.query<{ id: string }>(
        `SELECT u.id FROM users u
          WHERE u.is_active
            AND u.role <> 'viewer'
            AND (
              NOT EXISTS (SELECT 1 FROM user_channels uc WHERE uc.user_id = u.id)
              OR EXISTS (SELECT 1 FROM user_channels uc
                          WHERE uc.user_id = u.id AND uc.channel_id = $1)
            )
          ORDER BY lower(coalesce(u.full_name, u.email)), u.id`,
        [msg.channelId],
      );
      const candidates = people.map((p) => p.id);

      const next = pickAssignee(routing, candidates);
      if (!next) return null;

      await db.query(`UPDATE conversations SET assignee_id = $2 WHERE id = $1`, [
        conversationId,
        next,
      ]);
      await db.query(
        `UPDATE channels SET routing = routing || jsonb_build_object('lastUserId', $2::text)
          WHERE id = $1`,
        [msg.channelId, next],
      );
      return next;
    });

    if (assigned) {
      log('info', 'Диалог назначен', { conversationId, userId: assigned });
    }
  } catch (err) {
    // Не назначили — диалог остаётся общим. Это хуже, чем назначенный,
    // но несравнимо лучше, чем потерянное сообщение.
    log('warn', 'Не удалось назначить диалог', {
      conversationId, error: err instanceof Error ? err.message : String(err),
    });
  }
}

/**
 * Оповестить о новом диалоге.
 *
 * «Новый» — это первое входящее в диалоге, а не новый контакт: клиент,
 * который вернулся через месяц, начинает разговор заново, и для
 * дежурного это такое же событие.
 */
async function announceNew(msg: UnifiedMessage, conversationId: string): Promise<void> {
  try {
    const first = await withTenant(pool, msg.tenantId, async (db) => {
      const { rows } = await db.query<{ n: string; name: string | null; contact: string | null }>(
        `SELECT (SELECT count(*) FROM messages
                  WHERE conversation_id = $1 AND direction = 'in') AS n,
                (SELECT ct.display_name FROM conversations c
                   JOIN contacts ct ON ct.id = c.contact_id WHERE c.id = $1) AS name,
                (SELECT c.contact_id FROM conversations c WHERE c.id = $1) AS contact`,
        [conversationId],
      );
      return rows[0] ?? null;
    });
    if (!first) return;

    /*
     * Первое сообщение — это новый диалог, остальные — просто
     * сообщения. Раньше уведомление уходило только на первое, и в уже
     * открытом диалоге клиент мог писать хоть десять раз: оператор
     * узнавал об этом через пятнадцать минут, когда срабатывало
     * «клієнт чекає». Для человека, который смотрит на телефон, это
     * выглядело как «уведомления не работают», и справедливо.
     *
     * Ключ повтора — номер входящего в диалоге: он не меняется от
     * повторной доставки той же задачи, и второй раз то же сообщение
     * не прозвонит.
     */
    const count = Number(first.n);
    const firstOne = count === 1;

    await notifier.notify(
      msg.tenantId,
      firstOne ? 'conversation.new' : 'message.new',
      {
        who: first.name ?? msg.peerProfile.name ?? null,
        text: typeof msg.content.text === 'string' ? msg.content.text : null,
        channel: msg.channelType,
        channelId: msg.channelId,
        conversationId,
      },
      firstOne ? `conversation.new:${conversationId}` : `message.new:${conversationId}:${count}`,
    );

    /*
     * То же событие наружу, к коду клиента. Здесь, а не отдельным
     * проходом по базе: данные уже собраны, а второй запрос за тем же
     * самым — это второй запрос на каждое входящее сообщение.
     */
    const who = {
      id: first.contact,
      name: first.name ?? msg.peerProfile.name ?? null,
      phone: msg.peerProfile.phone ?? null,
      username: msg.peerProfile.username ?? null,
      email: msg.peerProfile.email ?? null,
    };
    const about = {
      conversationId,
      contact: who,
      channelId: msg.channelId,
      channelType: msg.channelType,
    };
    if (firstOne) await hook(msg.tenantId, 'conversation.created', about);
    await hook(msg.tenantId, 'message.in', {
      ...about,
      messageId: msg.externalId,
      text: typeof msg.content.text === 'string' ? msg.content.text : null,
      attachments: msg.content.attachments?.length ?? 0,
      at: msg.sentAt.toISOString(),
    });
  } catch (err) {
    // Оповещение никогда не мешает переписке: не ушло — записали в лог
    // и пошли дальше.
    log('warn', 'Оповещение о сообщении не поставлено', {
      conversationId, error: err instanceof Error ? err.message : String(err),
    });
  }
}

/**
 * Реакция на входящее сообщение.
 *
 * Сначала смотрим, не ждёт ли ответа уже запущенный сценарий: клиент
 * пишет в ответ на вопрос бота, и начинать из-за этого второй сценарий
 * было бы разговором двух ботов через голову человека.
 */
async function runBot(msg: UnifiedMessage, conversationId: string): Promise<number> {
  const text = typeof msg.content.text === 'string' ? msg.content.text : '';
  const pauseMinutes = await botPauseMinutes(msg.tenantId);

  const decision = await withTenant(pool, msg.tenantId, async (db) => {
    const { rows: convRows } = await db.query<ConvState>(
      // Пауза берётся из настроек компании, а не из константы: человек
      // проверяет сценарий в том же диалоге, где сам только что
      // отвечал, ничего не происходит — и делает вывод, что сценарии
      // не работают. Теперь это число он видит и может поставить ноль.
      `SELECT c.bot_enabled, c.bot_replied_at, c.assignee_id,
              (c.human_replied_at IS NOT NULL
                 AND $2::int > 0
                 AND c.human_replied_at > now() - ($2::int || ' minutes')::interval)
                AS human_recently,
              (SELECT count(*) FROM messages m
                WHERE m.conversation_id = c.id AND m.direction = 'in') AS incoming_count
         FROM conversations c WHERE c.id = $1`,
      [conversationId, pauseMinutes],
    );
    const conv = convRows[0];
    if (!conv) return { silent: 'диалог не найден' as const };

    // Ручной выключатель в интерфейсе — самый жёсткий: он должен
    // побеждать любую автоматику.
    if (!conv.bot_enabled) return { silent: 'бот выключен для диалога' as const };

    // За диалог взялся конкретный человек — значит он его и ведёт.
    if (conv.assignee_id) return { silent: 'у диалога есть ответственный' as const };

    // Оператор отвечал только что: автоответ вклинился бы в живую беседу.
    if (conv.human_recently) {
      return { silent: 'оператор отвечал менее 30 минут назад' as const };
    }

    // Ждёт ли уже запущенный сценарий ответа на свой вопрос.
    const { rows: live } = await db.query<{ id: string; answers: Record<string, string> }>(
      `SELECT id, answers FROM scenario_runs
        WHERE conversation_id = $1 AND status = 'waiting' AND waiting_for = 'reply'
        LIMIT 1`,
      [conversationId],
    );
    if (live[0]) {
      const answers = Object.assign({}, live[0].answers ?? {}, { __last: text.slice(0, 500) });
      await db.query(
        `UPDATE scenario_runs
            SET answers = $2, status = 'running', waiting_for = NULL,
                wait_until = NULL, updated_at = now()
          WHERE id = $1`,
        [live[0].id, JSON.stringify(answers)],
      );
      return { resume: live[0].id };
    }

    const { rows: list } = await db.query<Parameters<typeof toScenario>[0]>(
      `SELECT id, channel_id, trigger_type, keywords, schedule, steps, priority
         FROM scenarios
        WHERE is_active AND (channel_id IS NULL OR channel_id = $1)`,
      [msg.channelId],
    );
    if (!list.length) return { silent: 'нет включённых сценариев' as const };

    const picked = pickScenario(list.map(toScenario), {
      text,
      channelId: msg.channelId,
      isFirstMessage: Number(conv.incoming_count) <= 1,
      alreadyGreeted: Boolean(conv.bot_replied_at),
      now: new Date(),
    });
    if (!picked) return { silent: 'ни один сценарий не подошёл' as const };

    // Запуск создаём здесь же: частичное условие в индексе не даст
    // второму сценарию стартовать на том же диалоге.
    const { rows: ins } = await db.query<{ id: string }>(
      `INSERT INTO scenario_runs (tenant_id, scenario_id, conversation_id, answers)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT DO NOTHING
       RETURNING id`,
      [msg.tenantId, picked.id, conversationId, JSON.stringify({ __last: text.slice(0, 500) })],
    );
    if (!ins[0]) return { silent: 'на диалоге уже идёт другой сценарий' as const };

    await db.query(`UPDATE scenarios SET runs_started = runs_started + 1 WHERE id = $1`, [
      picked.id,
    ]);
    return { start: ins[0].id, scenarioId: picked.id };
  });

  // Молчание бота логируется с причиной. Без этого «бот не отвечает»
  // неотличимо от «бот сломан», и проверять приходится наугад.
  if ('silent' in decision) {
    log('info', 'Бот промолчал', { conversationId, reason: decision.silent });
    // Сценария на этот случай нет — но может быть подключён ИИ. Другие
    // причины молчания (взял человек, бот выключен) для него тоже
    // причины молчать, поэтому список явный.
    if (decision.silent === 'нет включённых сценариев' ||
        decision.silent === 'ни один сценарий не подошёл') {
      return aiAnswer(msg, conversationId, text);
    }
    return 0;
  }

  const runId = 'resume' in decision ? decision.resume : decision.start;
  if (!runId) return 0;
  return advanceRun(msg.tenantId, runId);
}

/**
 * Продолжение сценария из очереди.
 *
 * Два повода: истекла пауза и вышло время ожидания ответа. Во втором
 * случае продолжаем только если ответа так и не было — иначе сценарий
 * уже ушёл вперёд, и будить его нельзя.
 */
async function continueScenario(job: ScenarioJob): Promise<void> {
  const ok = await withTenant(pool, job.tenantId, async (db) => {
    const { rows } = await db.query<{ status: string; waiting_for: string | null }>(
      `SELECT status, waiting_for FROM scenario_runs WHERE id = $1`,
      [job.runId],
    );
    const run = rows[0];
    if (!run || run.status !== 'waiting') return false;
    if (job.reason === 'timeout' && run.waiting_for !== 'reply') return false;
    if (job.reason === 'delay' && run.waiting_for !== 'time') return false;

    // Диалог могли взять в работу или выключить бота, пока шла пауза.
    const { rows: conv } = await db.query<{ ok: boolean }>(
      `SELECT (c.bot_enabled AND c.assignee_id IS NULL) AS ok
         FROM conversations c
         JOIN scenario_runs r ON r.conversation_id = c.id
        WHERE r.id = $1`,
      [job.runId],
    );
    if (!conv[0]?.ok) {
      await db.query(`UPDATE scenario_runs SET status = 'stopped' WHERE id = $1`, [job.runId]);
      return false;
    }

    await db.query(
      `UPDATE scenario_runs SET status = 'running', waiting_for = NULL, updated_at = now()
        WHERE id = $1`,
      [job.runId],
    );
    return true;
  });

  if (!ok) return;
  const sent = await advanceRun(job.tenantId, job.runId);
  if (sent) log('info', 'Сценарий продолжен', { runId: job.runId, sent, reason: job.reason });
}

// ═══════════════════════════════════════════════════════════════════════
// Исходящие сообщения
// ═══════════════════════════════════════════════════════════════════════

interface OutboundRow {
  status: string;
  text: string | null;
  content: {
    attachments?: OutAttachment[];
    replyToExternalId?: string;
    /** Одобренный шаблон WhatsApp: вне суточного окна разрешён только он. */
    template?: { name: string; language: string; params?: unknown[] };
    /** Ответ в комментариях: под постом или в личные. */
    comment?: { private?: boolean };
  } | null;
  peer_id: string | null;
  channel_type: string;
  credentials_enc: Buffer;
  window_expires_at: Date | null;
}

/** Куда отвечать в комментариях: последний комментарий собеседника в этом диалоге. */
interface CommentTarget {
  commentId: string;
  at: Date;
}

interface OutAttachment {
  type: 'image' | 'video' | 'audio' | 'voice' | 'document' | 'sticker';
  storageKey?: string;
  mime?: string;
  filename?: string;
}

/**
 * Метод Telegram под тип вложения и имя поля с файлом.
 *
 * Разные методы — не прихоть API: от выбора зависит, как файл покажут
 * у клиента. Отправленное через sendDocument голосовое приедет
 * серым файлом, который надо скачивать, вместо кружка с волной.
 */
const TG_MEDIA: Record<string, { method: string; field: string }> = {
  image: { method: 'sendPhoto', field: 'photo' },
  video: { method: 'sendVideo', field: 'video' },
  voice: { method: 'sendVoice', field: 'voice' },
  audio: { method: 'sendAudio', field: 'audio' },
  document: { method: 'sendDocument', field: 'document' },
  sticker: { method: 'sendSticker', field: 'sticker' },
};

/**
 * Постановка и снятие реакции оператора.
 *
 * У реакции нет своего сообщения: она живёт на чужом. Поэтому это
 * отдельный тип задачи, а не сообщение с пустым текстом — иначе
 * в ленте появлялись бы фантомные записи.
 *
 * Telegram принимает МАССИВ реакций и заменяет им прежний набор,
 * а не добавляет к нему. Пустой массив снимает реакцию.
 */
async function handleReaction(job: OutboundJob): Promise<void> {
  const target = job.reaction;
  if (!target) throw new UnrecoverableError('Задача реакции без данных');

  const row = await withTenant(pool, job.tenantId, async (db) => {
    const { rows } = await db.query<{ credentials_enc: Buffer; channel_type: string }>(
      `SELECT credentials_enc, type AS channel_type FROM channels WHERE id = $1`,
      [job.channelId],
    );
    return rows[0] ?? null;
  });

  if (!row) throw new UnrecoverableError('Канал не найден');
  if (row.channel_type === 'telegram_user') {
    await mtprotoOutQueue.add('react', job);
    return;
  }
  if (row.channel_type !== 'telegram_bot') {
    throw new UnrecoverableError(`Реакции для канала ${row.channel_type} не поддерживаются`);
  }

  const parts = target.targetExternalId.split(':');
  const chatId = parts[0];
  const messageId = Number(parts[1]);
  if (!chatId || !Number.isFinite(messageId)) {
    throw new UnrecoverableError('Некорректный идентификатор сообщения');
  }

  const { botToken } = decryptJson<{ botToken: string }>(
    masterKey,
    job.tenantId,
    row.credentials_enc,
  );

  const res = await fetch(`${TELEGRAM_API_ROOT}/bot${botToken}/setMessageReaction`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      chat_id: chatId,
      message_id: messageId,
      reaction: target.emoji ? [{ type: 'emoji', emoji: target.emoji }] : [],
    }),
    signal: AbortSignal.timeout(20_000),
  });

  const body = (await res.json()) as { ok: boolean; description?: string; error_code?: number };

  if (body.ok) {
    // Записываем в сообщение только после подтверждения от Telegram.
    // Иначе оператор видел бы реакцию, которой у клиента нет.
    await withTenant(pool, job.tenantId, async (db) => {
      await db.query(
        `UPDATE messages
            SET reactions = CASE
              WHEN $3::text IS NULL THEN
                COALESCE((SELECT jsonb_agg(e) FROM jsonb_array_elements(reactions) e
                           WHERE e->>'by' <> 'agent'), '[]'::jsonb)
              ELSE
                COALESCE((SELECT jsonb_agg(e) FROM jsonb_array_elements(reactions) e
                           WHERE e->>'by' <> 'agent'), '[]'::jsonb)
                || jsonb_build_array(jsonb_build_object('emoji', $3::text, 'by', 'agent'))
            END
          WHERE channel_id = $1 AND external_id = $2`,
        [job.channelId, target.targetExternalId, target.emoji],
      );
    });
    log('info', 'Реакция отправлена', { target: target.targetExternalId, emoji: target.emoji });
    return;
  }

  // 400 обычно означает, что этот эмодзи не входит в список разрешённых
  // Telegram. Повторять бессмысленно.
  if (body.error_code === 400 || body.error_code === 403) {
    throw new UnrecoverableError(`Telegram отказал в реакции: ${body.description}`);
  }
  throw new Error(`Реакция не поставлена: ${body.description ?? res.status}`);
}

/**
 * Отправка одного сообщения.
 *
 * Три вещи, которые здесь важнее всего остального:
 *
 * · ИДЕМПОТЕНТНОСТЬ. Очередь ретраит задачи — это её работа. Но повторная
 *   отправка означает, что клиент получит сообщение дважды, и это заметит
 *   человек. Поэтому статус проверяется перед каждой отправкой: всё, что
 *   уже не pending, пропускается молча.
 *
 * · РАЗДЕЛЕНИЕ ОШИБОК. «Сеть моргнула» и «пользователь заблокировал бота» —
 *   разные вещи. Первое надо повторить, второе повторять бессмысленно
 *   и вредно: задача будет крутиться в очереди сутками. Постоянные ошибки
 *   помечаются как failed сразу, через UnrecoverableError.
 *
 * · ЛИМИТЫ. Telegram отвечает 429 с полем retry_after. Игнорировать его —
 *   верный способ получить временную блокировку бота.
 */
/**
 * Отметить диалог прочитанным у провайдера.
 *
 * Это не косметика. Оператор ответил из Rozmovio, а в телефоне
 * владельца тот же чат висит непрочитанным — и он открывает его второй
 * раз, чтобы увидеть, что там уже всё отвечено. У каждого провайдера
 * свой способ: Telegram читает историю до сообщения, Meta помечает
 * беседу просмотренной, WhatsApp — конкретное сообщение.
 */
async function handleRead(job: OutboundJob): Promise<void> {
  const row = await withTenant(pool, job.tenantId, async (db) => {
    const { rows } = await db.query<{
      channel_type: string;
      credentials_enc: Buffer;
      peer_id: string | null;
    }>(
      `SELECT ch.type AS channel_type, ch.credentials_enc, ci.external_id AS peer_id
         FROM conversations c
         JOIN channels ch ON ch.id = c.channel_id
         LEFT JOIN contact_identities ci
                ON ci.contact_id = c.contact_id AND ci.channel_type = ch.type
        WHERE c.id = $1 LIMIT 1`,
      [job.conversationId],
    );
    return rows[0] ?? null;
  });
  if (!row || !row.peer_id) return;

  // Номерной Telegram: читать историю умеет только тот, у кого открыта
  // сессия аккаунта. Передаём сервису sessions.
  if (row.channel_type === 'telegram_user') {
    await mtprotoOutQueue.add('read', job, { jobId: jobKey('mtpread', job.messageId) });
    return;
  }

  if (row.channel_type === 'messenger' || row.channel_type === 'instagram') {
    const creds = await metaCredentials(job.tenantId, job.channelId);
    if (!creds) return;
    try {
      await graphPost('me/messages', { access_token: creds.pageToken }, {
        recipient: { id: row.peer_id },
        sender_action: 'mark_seen',
      });
    } catch (err) {
      // Отметка о прочтении — не сообщение клиенту: если Meta отказала,
      // переписка от этого не страдает. Шумим в лог и уходим.
      log('warn', 'Meta не приняла отметку о прочтении', {
        conversationId: job.conversationId,
        error: err instanceof Error ? err.message : String(err),
      });
    }
    return;
  }

  if (row.channel_type === 'whatsapp') {
    const creds = await metaCredentials(job.tenantId, job.channelId);
    const externalId = job.readUpTo?.externalId;
    if (!creds || !externalId) return;
    try {
      await graphPost(`${creds.pageId}/messages`, { access_token: creds.pageToken }, {
        messaging_product: 'whatsapp',
        status: 'read',
        message_id: externalId,
      });
    } catch (err) {
      log('warn', 'WhatsApp не принял отметку о прочтении', {
        conversationId: job.conversationId,
        error: err instanceof Error ? err.message : String(err),
      });
    }
  }
}

async function handleOutbound(job: OutboundJob, worker: Worker): Promise<void> {
  if (job.kind === 'reaction') return handleReaction(job);
  if (job.kind === 'read') return handleRead(job);

  const row = await withTenant(pool, job.tenantId, async (db) => {
    const { rows } = await db.query<OutboundRow>(
      `SELECT m.status,
              m.content->>'text'  AS text,
              m.content           AS content,
              ci.external_id      AS peer_id,
              ch.type             AS channel_type,
              ch.credentials_enc,
              c.window_expires_at
         FROM messages m
         JOIN conversations c ON c.id = m.conversation_id
         JOIN channels ch     ON ch.id = m.channel_id
         LEFT JOIN contact_identities ci
                ON ci.contact_id = c.contact_id AND ci.channel_type = ch.type
        WHERE m.id = $1
        LIMIT 1`,
      [job.messageId],
    );
    return rows[0] ?? null;
  });

  if (!row) {
    throw new UnrecoverableError(`Сообщение ${job.messageId} не найдено`);
  }

  // Уже отправлено — значит это ретрай после успеха. Молча выходим.
  if (row.status !== 'pending') {
    log('info', 'Сообщение уже обработано, отправка пропущена', {
      messageId: job.messageId,
      status: row.status,
    });
    return;
  }

  if (!row.peer_id) {
    await markFailed(job, { reason: 'no_peer_identity' });
    throw new UnrecoverableError('Неизвестен получатель: нет идентификатора контакта в канале');
  }

  if (row.channel_type === 'telegram_user') {
    // Отправить может только процесс, у которого открыта MTProto-сессия
    // этого аккаунта. Передаём задачу ему; jobId тот же, повторная
    // передача не приведёт ко второй отправке.
    await mtprotoOutQueue.add('send', job, { jobId: jobKey('mtp', job.messageId) });
    return;
  }

  if (row.channel_type === EMAIL_CHANNEL) return sendEmail(job, row);

  if (isCommentChannel(row.channel_type)) return sendComment(job, row, worker);

  if (row.channel_type === 'messenger' || row.channel_type === 'instagram') {
    return sendMeta(job, row, row.peer_id, worker);
  }

  if (row.channel_type === VIBER_CHANNEL) return sendViber(job, row, row.peer_id);

  if (row.channel_type === ROZETKA_CHANNEL) return sendRozetka(job, row, row.peer_id);

  if (row.channel_type === PROM_CHANNEL) return sendProm(job, row, row.peer_id);

  if (row.channel_type === WHATSAPP_USER_CHANNEL) {
    // Отправить может только процесс, у которого открыта сессия этого
    // номера. Передаём задачу ему; jobId тот же, повторная передача не
    // приведёт ко второй отправке.
    await waOutQueue.add('send', job, { jobId: jobKey('wa', job.messageId) });
    return;
  }

  if (row.channel_type === 'whatsapp') return sendWhatsApp(job, row, row.peer_id);

  /*
   * Чат на сайте. Отправлять некуда: сообщение уже лежит в базе, и
   * посетитель забирает его при опросе. Задача существует ради одного —
   * перевести сообщение из «отправляется» в «отправлено», иначе
   * оператор смотрит на вечные часики.
   */
  if (row.channel_type === 'webchat') {
    await withTenant(pool, job.tenantId, async (db) => {
      await db.query(
        `UPDATE messages SET status = 'sent', external_id = $2
          WHERE id = $1 AND status = 'pending'`,
        [job.messageId, `wc_out_${job.messageId}`],
      );
    });
    log('info', 'Ответ в чат на сайте записан', { messageId: job.messageId });
    return;
  }

  /*
   * Свой канал. Платформы нет: на той стороне код клиента, и наше дело
   * постучаться к нему по указанному адресу.
   *
   * Тело подписываем секретом канала. Адрес клиент знает и сам, а вот
   * подпись подделать нельзя — иначе любой, кто адрес узнал, слал бы
   * ему сообщения от нашего имени.
   *
   * Отказ считаем временным и даём очереди повторить: чужой сервер
   * может лежать минуту, терять из-за этого ответ оператора незачем.
   * Несуществующий адрес отличается тем, что повторами не чинится, —
   * его помечаем окончательно.
   */
  if (row.channel_type === CUSTOM_CHANNEL) {
    const creds = decryptJson<{ outUrl?: string; secret?: string }>(
      masterKey,
      job.tenantId,
      row.credentials_enc,
    );
    const url = String(creds.outUrl ?? '');
    if (!url) {
      await markFailed(job, { reason: 'no_out_url', channelType: CUSTOM_CHANNEL });
      throw new UnrecoverableError('У своего канала не указан адрес для исходящих');
    }

    const payload: CustomOutgoing = {
      messageId: job.messageId,
      channelId: job.channelId,
      peerId: row.peer_id ?? '',
      text: row.text ?? '',
      attachments: [],
      sentAt: new Date().toISOString(),
    };
    const body = JSON.stringify(payload);

    let res: Response;
    try {
      res = await fetch(url, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-rozmovio-signature': signCustom(String(creds.secret ?? ''), body),
        },
        body,
        signal: AbortSignal.timeout(20_000),
      });
    } catch (err) {
      throw new Error(
        'Свой канал не ответил: ' + (err instanceof Error ? err.message : String(err)),
      );
    }

    if (res.status === 404 || res.status === 410) {
      await markFailed(job, {
        reason: 'out_url_gone',
        channelType: CUSTOM_CHANNEL,
        status: res.status,
      });
      throw new UnrecoverableError('Адрес своего канала не существует: ' + res.status);
    }
    if (!res.ok) throw new Error('Свой канал отказал: ' + res.status);

    await withTenant(pool, job.tenantId, async (db) => {
      await db.query(
        `UPDATE messages SET status = 'sent', external_id = $2
          WHERE id = $1 AND status = 'pending'`,
        [job.messageId, `cu_out_${job.messageId}`],
      );
    });
    log('info', 'Ответ отдан своему каналу', { messageId: job.messageId });
    return;
  }

  if (row.channel_type !== 'telegram_bot') {
    // Осознанный отказ вместо тихой неправильной отправки.
    // telegram_business требует business_connection_id, у Meta свои методы.
    await markFailed(job, { reason: 'channel_not_supported', channelType: row.channel_type });
    throw new UnrecoverableError(`Отправка для канала ${row.channel_type} ещё не реализована`);
  }

  const { botToken } = decryptJson<{ botToken: string }>(
    masterKey,
    job.tenantId,
    row.credentials_enc,
  );

  // Ответ на конкретное сообщение. allow_sending_without_reply обязателен:
  // без него Telegram отказывает целиком, если исходное сообщение удалили,
  // и ответ оператора просто пропадает.
  const replyTo = row.content?.replyToExternalId;
  const replyParams = replyTo
    ? { message_id: Number(replyTo.split(':')[1]), allow_sending_without_reply: true }
    : null;

  const attachment = (row.content?.attachments ?? []).find((a) => a.storageKey);

  let res: Response;

  if (attachment && attachment.storageKey) {
    const file = await storage.get(attachment.storageKey);
    if (!file) {
      await markFailed(job, { reason: 'attachment_missing', key: attachment.storageKey });
      throw new UnrecoverableError('Вложение не найдено в хранилище');
    }

    const spec = TG_MEDIA[attachment.type] ?? TG_MEDIA['document']!;
    const form = new FormData();
    form.append('chat_id', row.peer_id);
    // Подпись к файлу, а не отдельное сообщение: иначе у клиента
    // приходят две записи вместо одной.
    if (row.text) form.append('caption', row.text);
    if (replyParams) form.append('reply_parameters', JSON.stringify(replyParams));
    form.append(
      spec.field,
      new Blob([new Uint8Array(file.body)], { type: attachment.mime || 'application/octet-stream' }),
      attachment.filename || 'file',
    );

    res = await fetch(`${TELEGRAM_API_ROOT}/bot${botToken}/${spec.method}`, {
      method: 'POST',
      body: form,
      // Файл может быть большим и на медленном канале — минута,
      // а не двадцать секунд, как для текста.
      signal: AbortSignal.timeout(60_000),
    });
  } else {
    res = await fetch(`${TELEGRAM_API_ROOT}/bot${botToken}/sendMessage`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(
        Object.assign(
          { chat_id: row.peer_id, text: row.text ?? '' },
          replyParams ? { reply_parameters: replyParams } : {},
        ),
      ),
      signal: AbortSignal.timeout(20_000),
    });
  }

  const body = (await res.json()) as {
    ok: boolean;
    result?: { message_id: number };
    description?: string;
    error_code?: number;
    parameters?: { retry_after?: number };
  };

  if (body.ok && body.result) {
    await withTenant(pool, job.tenantId, async (db) => {
      await db.query(
        `UPDATE messages
            SET status = 'sent', external_id = $2
          WHERE id = $1 AND status = 'pending'`,
        [job.messageId, `${row.peer_id}:${body.result!.message_id}`],
      );
    });
    log('info', 'Сообщение отправлено', { messageId: job.messageId });
    return;
  }

  // 429: у Telegram кончилось терпение. Притормаживаем ВЕСЬ воркер
  // на указанное время — иначе следующая задача получит тот же отказ,
  // и так по кругу до временной блокировки бота.
  if (body.error_code === 429) {
    const waitMs = (body.parameters?.retry_after ?? 5) * 1000;
    log('warn', 'Лимит Telegram, притормаживаю', { messageId: job.messageId, waitMs });
    await worker.rateLimit(waitMs);
    throw Worker.RateLimitError();
  }

  // 401 — токен отозван через BotFather. Это самая обидная ошибка:
  // выглядит как временный сбой, а на деле канал мёртв, пока владелец
  // не подключит бота заново. Помечаем канал, иначе оператор будет
  // писать в пустоту и не понимать, почему клиент молчит.
  if (body.error_code === 401) {
    await withTenant(pool, job.tenantId, async (db) => {
      await db.query(
        `UPDATE channels SET status = 'degraded',
                last_error = '{"reason":"token_revoked"}'::jsonb
          WHERE id = $1`,
        [job.channelId],
      );
    });
    await markFailed(job, { code: 401, reason: 'token_revoked' });
    await announceChannelDown(job.tenantId, job.channelId, 'Токен бота відкликано — підключіть канал заново');
    throw new UnrecoverableError('Токен бота отозван — переподключите канал');
  }

  // 400 и 403 — постоянные: бот заблокирован, чат удалён, текст недопустим.
  // Повторять их бессмысленно.
  if (body.error_code === 400 || body.error_code === 403) {
    await markFailed(job, { code: body.error_code, description: body.description });
    throw new UnrecoverableError(`Telegram отказал: ${body.description}`);
  }

  // Остальное считаем временным — очередь повторит с экспоненциальной паузой.
  throw new Error(`Telegram вернул ошибку: ${body.description ?? 'без описания'}`);
}

/** Тип вложения Send API Meta. */
const META_ATTACHMENT: Record<string, string> = {
  image: 'image',
  video: 'video',
  audio: 'audio',
  voice: 'audio',
  document: 'file',
  sticker: 'image',
};

/**
 * Отправка в Messenger и Instagram Direct.
 *
 * Окно: первые 24 часа после сообщения клиента — обычный ответ.
 * Дальше ещё 6 дней можно ответить только с тегом HUMAN_AGENT, и только
 * живому человеку: автоответы бота с этим тегом Meta считает нарушением.
 *
 * Вложения. Messenger принимает файл прямо в запросе. Instagram — только
 * ссылкой на публичный файл, а у нас хранилище закрытое; поэтому
 * вложения в Instagram пока честно отклоняем.
 */

/**
 * Отправка в Viber.
 *
 * Отвечать можно только в открытую сессию: клиент написал — сутки на
 * ответ. Закрытая сессия у партнёра стоит денег (это уже рассылка, а
 * не разговор), поэтому вне окна мы не отправляем вовсе, а честно
 * помечаем сообщение неудачным — оператор видит причину.
 */
async function sendViber(job: OutboundJob, row: OutboundRow, peerId: string): Promise<void> {
  const creds = decryptJson<ViberCreds>(masterKey, job.tenantId, row.credentials_enc);

  const open = row.window_expires_at ? new Date(row.window_expires_at) > new Date() : false;
  if (!open) {
    await markFailed(job, { reason: 'window_closed', channelType: VIBER_CHANNEL });
    throw new UnrecoverableError('Сессия Viber закрыта: клиент не писал больше суток');
  }

  // Партнёр забирает файл по ссылке, а не принимает его телом. Ссылку
  // на наше хранилище отдавать нельзя: она открыла бы файл клиента
  // всему интернету. Поэтому файлы в Viber пока не уходят — текст
  // уходит, а на вложение оператор получает честный отказ.
  const attachment = (row.content?.attachments ?? []).find((a) => a.storageKey);
  if (attachment && !row.text) {
    await markFailed(job, { reason: 'attachments_not_supported', channelType: VIBER_CHANNEL });
    throw new UnrecoverableError('Вложения в Viber пока не отправляются');
  }

  try {
    const externalId = await viberSend(
      creds,
      { chatId: peerId },
      { ...(row.text ? { text: row.text } : {}) },
    );

    await withTenant(pool, job.tenantId, async (db) => {
      await db.query(
        `UPDATE messages SET status = 'sent', external_id = $2, sent_at = now() WHERE id = $1`,
        [job.messageId, externalId],
      );
    });
    log('info', 'Отправлено в Viber', { messageId: job.messageId, externalId });
  } catch (err) {
    const reason = err instanceof ViberError ? err.code : 'network';
    const detail = err instanceof Error ? err.message : String(err);
    await markFailed(job, { reason, detail });
    // Ключ не подошёл — повтор не поможет, а очередь будет занята.
    if (reason === 'bad_key' || reason === 'empty' || reason === 'no_recipient') {
      throw new UnrecoverableError(detail);
    }
    throw err;
  }
}

/**
 * Отправка в WhatsApp.
 *
 * Три отличия от остальных каналов, и все три — правила WhatsApp, а не
 * наши. Писать первым нельзя. Свободный текст живёт сутки после
 * сообщения клиента, дальше — только одобренный шаблон. Вложение
 * WhatsApp скачивает по ссылке, но публичной, а наше хранилище
 * закрытое: поэтому файл сначала загружается в Meta.
 */
async function sendWhatsApp(job: OutboundJob, row: OutboundRow, peerId: string): Promise<void> {
  const creds = decryptJson<MetaChannelCredentials>(masterKey, job.tenantId, row.credentials_enc);
  const token = { access_token: creds.pageToken };
  const to = waNumber(peerId);
  const replyTo = row.content?.replyToExternalId;

  const open = row.window_expires_at ? row.window_expires_at.getTime() > Date.now() : false;
  const template = row.content?.template;

  // Вне окна свободный текст отклонит сам WhatsApp. Отказываем раньше и
  // понятными словами: иначе оператор видит «не доставлено» без причины.
  if (!open && !template) {
    await markFailed(job, { reason: 'window_closed', channelType: 'whatsapp' });
    throw new UnrecoverableError('Окно 24 часа закрыто: вне его доступны только шаблоны');
  }

  let firstId: string | undefined;

  try {
    if (template) {
      const r = await graphPost<{ messages?: Array<{ id: string }> }>(
        `${creds.pageId}/messages`,
        token,
        waTemplateBody({
          to,
          name: template.name,
          language: template.language,
          params: (template.params ?? []).map((p: unknown) => String(p)),
        }),
      );
      firstId = r.messages?.[0]?.id;
    }

    const attachment = (row.content?.attachments ?? []).find((a) => a.storageKey);
    if (!template && attachment?.storageKey) {
      const file = await storage.get(attachment.storageKey);
      if (!file) {
        await markFailed(job, { reason: 'attachment_missing' });
        throw new UnrecoverableError('Вложение не найдено в хранилище');
      }
      const form = new FormData();
      form.append('messaging_product', 'whatsapp');
      form.append(
        'file',
        new Blob([new Uint8Array(file.body)], {
          type: attachment.mime || 'application/octet-stream',
        }),
        attachment.filename || 'file',
      );
      const up = await graphPost<{ id: string }>(`${creds.pageId}/media`, token, form);

      const r = await graphPost<{ messages?: Array<{ id: string }> }>(
        `${creds.pageId}/messages`,
        token,
        waMediaBody({
          to,
          mediaId: up.id,
          kind: waKind(attachment.type, attachment.mime),
          ...(row.text ? { caption: row.text } : {}),
          ...(attachment.filename ? { filename: attachment.filename } : {}),
          ...(replyTo ? { replyTo } : {}),
        }),
      );
      firstId = firstId ?? r.messages?.[0]?.id;
    } else if (!template && row.text) {
      const r = await graphPost<{ messages?: Array<{ id: string }> }>(
        `${creds.pageId}/messages`,
        token,
        waTextBody({ to, text: row.text, ...(replyTo ? { replyTo } : {}) }),
      );
      firstId = firstId ?? r.messages?.[0]?.id;
    }
  } catch (err) {
    if (!(err instanceof MetaApiError)) throw err;
    if (err.tokenInvalid) {
      await withTenant(pool, job.tenantId, async (db) => {
        await db.query(
          `UPDATE channels SET status = 'degraded',
                  last_error = '{"reason":"token_revoked"}'::jsonb
            WHERE id = $1`,
          [job.channelId],
        );
      });
      await markFailed(job, { reason: 'token_revoked', code: err.body.code });
      await announceChannelDown(job.tenantId, job.channelId, 'Токен WhatsApp відкликано');
      throw new UnrecoverableError('Токен WhatsApp отозван — подключите номер заново');
    }
    if (err.rateLimited) {
      log('warn', 'Лимит WhatsApp, притормаживаю', { messageId: job.messageId });
      throw err;
    }
    /*
     * У токена нет права отправлять.
     *
     * Это не отказ по сообщению, а поломка канала: право выдаётся на
     * аккаунт целиком, и без него не уйдёт ничего. Отличается от
     * отозванного токена одним — токен живой, и входящие продолжают
     * приходить: для них хватает права на управление, а для
     * исходящих нужно отдельное право на отправку. Их отмечают
     * галочками в одном окне, и легко отметить не обе.
     *
     * Раньше такое падало в общую ветку, и человек видел только, как
     * краснеет каждое сообщение подряд. Связать это с забытой
     * галочкой в чужом кабинете невозможно — поэтому гасим канал и
     * называем причину теми же словами, что и при подключении.
     */
    if (err.noPermission) {
      await withTenant(pool, job.tenantId, async (db) => {
        await db.query(
          `UPDATE channels SET status = 'degraded',
                  last_error = '{"reason":"wa_no_send_permission"}'::jsonb
            WHERE id = $1`,
          [job.channelId],
        );
      });
      await markFailed(job, { reason: 'wa_no_send_permission', code: err.body.code });
      await announceChannelDown(
        job.tenantId,
        job.channelId,
        'У маркера WhatsApp немає права надсилати. Згенеруйте його заново ' +
          'і відмітьте обидва права: whatsapp_business_messaging і whatsapp_business_management.',
      );
      throw new UnrecoverableError('У токена WhatsApp нет права отправлять от имени аккаунта');
    }
    await markFailed(job, { reason: 'whatsapp_refused', detail: err.body.message ?? '' });
    throw new UnrecoverableError(`WhatsApp отказал: ${err.body.message ?? 'без описания'}`);
  }

  if (!firstId) {
    await markFailed(job, { reason: 'empty_message' });
    throw new UnrecoverableError('Нечего отправлять: ни текста, ни вложения');
  }

  await withTenant(pool, job.tenantId, async (db) => {
    await db.query(
      `UPDATE messages SET status = 'sent', external_id = $2 WHERE id = $1 AND status = 'pending'`,
      [job.messageId, firstId],
    );
  });
  log('info', 'Отправлено в WhatsApp', { messageId: job.messageId, externalId: firstId });
}

/**
 * Опрос Viber.
 *
 * У партнёра нет вебхука: он отдаёт новые сообщения по запросу. Поэтому
 * воркер сам спрашивает «есть новое?» раз в двадцать секунд. Для чата
 * это незаметно, а нагрузки почти нет: запрос возвращает пусто, пока
 * никто не написал.
 *
 * Опрос живёт здесь, а не в службе опроса Telegram: та отказывается
 * стартовать там, где настроены вебхуки, и в проде просто не работает.
 */
const VIBER_POLL_MS = 20_000;

/* ── Prom.ua ──────────────────────────────────────────────────── */

const promOpts = { root: promRoot(process.env) };

/** Ответ покупателю Prom: в его комнату чата. Вложения пока не отправляются. */
async function sendProm(job: OutboundJob, row: OutboundRow, room: string): Promise<void> {
  const creds = decryptJson<PromCreds>(masterKey, job.tenantId, row.credentials_enc);
  if (!row.text) {
    await markFailed(job, { reason: 'attachments_not_supported', channelType: PROM_CHANNEL });
    throw new UnrecoverableError('Вложения в Prom пока не отправляются');
  }
  try {
    const externalId = await promSend(creds.token, room, row.text, promOpts);
    await withTenant(pool, job.tenantId, async (db) => {
      await db.query(
        `UPDATE messages SET status = 'sent', external_id = $2, sent_at = now() WHERE id = $1`,
        [job.messageId, externalId],
      );
    });
    log('info', 'Отправлено в Prom', { messageId: job.messageId, externalId });
  } catch (err) {
    const reason = err instanceof PromError ? err.reason : 'network';
    const detail = err instanceof Error ? err.message : String(err);
    await markFailed(job, { reason, detail, channelType: PROM_CHANNEL });
    // Токен не подошёл или Prom отказал по существу — повтор не поможет.
    if (reason === 'bad_token' || reason === 'no_access' || reason === 'refused') {
      throw new UnrecoverableError(detail);
    }
    throw err;
  }
}

/**
 * Опрос чата Prom.
 *
 * История чата спрашивается по времени: «всё, что отправлено после
 * отметки», от старых к новым. Отметка — время последнего сообщения,
 * которое мы видели; при запуске она на сутки назад. Дубли отсекает
 * база по номеру сообщения, поэтому отметка берётся с запасом в
 * секунду, а не «строго после».
 */
const PROM_POLL_MS = 45_000;
const promSeen = new Map<string, number>();

async function promTick(): Promise<void> {
  const routes = await withSystem(pool, 'каналы Prom', async (db) => {
    const { rows } = await db.query<{ channel_id: string; tenant_id: string }>(
      `SELECT channel_id, tenant_id FROM channel_routes
        WHERE channel_type = $1 AND status = 'active'`,
      [PROM_CHANNEL],
    );
    return rows;
  });

  for (const route of routes) {
    try {
      const enc = await withTenant(pool, route.tenant_id, async (db) => {
        const { rows } = await db.query<{ credentials_enc: Buffer }>(
          `SELECT credentials_enc FROM channels WHERE id = $1 AND status = 'active' LIMIT 1`,
          [route.channel_id],
        );
        return rows[0]?.credentials_enc ?? null;
      });
      if (!enc) continue;
      const creds = decryptJson<PromCreds>(masterKey, route.tenant_id, enc);

      const since = promSeen.get(route.channel_id) ?? Date.now() - 24 * 3600_000;
      let newest = since;
      for (let page = 0; page < 5; page++) {
        const got = await promHistory(creds.token, new Date(since - 1000), page * PROM_PAGE, promOpts);
        for (const message of got.messages) {
          const at = promTime(message.at, new Date(0)).getTime();
          if (at > newest) newest = at;
          if (!message.incoming) continue;
          await inboundQueue.add('prom', {
            provider: 'prom',
            channelId: route.channel_id,
            tenantId: route.tenant_id,
            payload: message,
            receivedAt: new Date().toISOString(),
          }, { jobId: jobKey('pr', route.channel_id, message.id.replace(/:/g, '-')) });
        }
        if (got.count < PROM_PAGE) break;
      }
      promSeen.set(route.channel_id, newest);

      await withTenant(pool, route.tenant_id, async (db) => {
        await db.query(`UPDATE channels SET last_error = NULL WHERE id = $1 AND last_error IS NOT NULL`, [route.channel_id]);
      });
    } catch (err) {
      const text = err instanceof Error ? err.message : String(err);
      log('warn', 'Опрос Prom не удался', {
        channelId: route.channel_id,
        reason: err instanceof PromError ? err.reason : 'error',
        error: text.slice(0, 300),
      });
      await withTenant(pool, route.tenant_id, async (db) => {
        await db.query(`UPDATE channels SET last_error = $2::jsonb WHERE id = $1`, [
          route.channel_id,
          JSON.stringify({
            reason: err instanceof PromError ? `prom_${err.reason}` : 'prom_error',
            detail: text.slice(0, 300),
          }),
        ]);
      }).catch(() => undefined);
    }
  }
}

/* ── Rozetka ──────────────────────────────────────────────────── */

const rozetkaOpts = { root: rozetkaRoot(process.env) };

/**
 * Токены Rozetka, по каналу.
 *
 * Токен живёт сутки без запросов и продлевается, пока им пользуются,
 * а опрос идёт раз в минуту — так что вход нужен один раз на запуск
 * процесса. В базу токен не пишется: потерять его при перезапуске
 * дешевле, чем хранить ещё один секрет.
 */
const rozetkaTokens = new Map<string, string>();

/** Выполнить запрос с токеном канала; на «токен устарел» — войти заново и повторить один раз. */
async function withRozetka<T>(
  channelId: string,
  creds: RozetkaCreds,
  fn: (token: string) => Promise<T>,
): Promise<T> {
  let token = rozetkaTokens.get(channelId);
  if (!token) {
    token = (await rozetkaLogin(creds, rozetkaOpts)).token;
    rozetkaTokens.set(channelId, token);
  }
  try {
    return await fn(token);
  } catch (err) {
    if (!(err instanceof RozetkaError) || err.reason !== 'token') throw err;
    rozetkaTokens.delete(channelId);
    const fresh = (await rozetkaLogin(creds, rozetkaOpts)).token;
    rozetkaTokens.set(channelId, fresh);
    return fn(fresh);
  }
}

/**
 * Ответ покупателю Rozetka.
 *
 * У покупателя может быть несколько чатов — по одному на заказ, — а
 * разговор у нас один. Ответ уходит в тот чат, из которого пришло его
 * последнее сообщение: именно на него оператор и отвечает.
 */
async function sendRozetka(job: OutboundJob, row: OutboundRow, peerId: string): Promise<void> {
  const creds = decryptJson<RozetkaCreds>(masterKey, job.tenantId, row.credentials_enc);

  if (!row.text) {
    await markFailed(job, { reason: 'attachments_not_supported', channelType: ROZETKA_CHANNEL });
    throw new UnrecoverableError('Вложения в Rozetka пока не отправляются');
  }

  const chatId = await withTenant(pool, job.tenantId, async (db) => {
    const { rows } = await db.query<{ chat_id: string | null }>(
      `SELECT content->'rozetka'->>'chatId' AS chat_id
         FROM messages
        WHERE conversation_id = $1 AND direction = 'in' AND kind = 'message'
          AND content->'rozetka'->>'chatId' IS NOT NULL
        ORDER BY sent_at DESC LIMIT 1`,
      [job.conversationId],
    );
    return rows[0]?.chat_id ?? null;
  });
  if (!chatId) {
    await markFailed(job, { reason: 'no_chat', channelType: ROZETKA_CHANNEL });
    throw new UnrecoverableError('Неизвестен чат Rozetka: покупатель ещё ничего не писал');
  }

  try {
    const externalId = await withRozetka(job.channelId, creds, (token) =>
      rozetkaSend(token, { chatId, receiverId: peerId, text: row.text as string }, rozetkaOpts),
    );
    await withTenant(pool, job.tenantId, async (db) => {
      await db.query(
        `UPDATE messages SET status = 'sent', external_id = $2, sent_at = now() WHERE id = $1`,
        [job.messageId, externalId],
      );
    });
    log('info', 'Отправлено в Rozetka', { messageId: job.messageId, externalId });
  } catch (err) {
    const reason = err instanceof RozetkaError ? err.reason : 'network';
    const detail = err instanceof Error ? err.message : String(err);
    await markFailed(job, { reason, detail, channelType: ROZETKA_CHANNEL });
    // Логин не подошёл или Rozetka отказала по существу — повтор не поможет.
    if (reason === 'bad_login' || reason === 'refused') throw new UnrecoverableError(detail);
    throw err;
  }
}

/**
 * Опрос чатов Rozetka.
 *
 * Раз в минуту, по первой странице каждого вида чатов, от недавно
 * изменённых: двадцать чатов, в которых за минуту что-то случилось, —
 * больше, чем бывает у магазина. Вторую страницу читаем, только если
 * вся первая новее отметки, то есть сообщений пришло больше страницы.
 *
 * Отметка — время последнего изменения, которое мы уже видели. При
 * запуске она на сутки назад: вчерашние неотвеченные вопросы должны
 * появиться, а архив за год — нет. Дубли отсекает база: у каждого
 * сообщения свой внешний идентификатор.
 */
const ROZETKA_POLL_MS = 60_000;
const rozetkaSeen = new Map<string, number>();

async function rozetkaTick(): Promise<void> {
  const routes = await withSystem(pool, 'каналы Rozetka', async (db) => {
    const { rows } = await db.query<{ channel_id: string; tenant_id: string }>(
      `SELECT channel_id, tenant_id FROM channel_routes
        WHERE channel_type = $1 AND status = 'active'`,
      [ROZETKA_CHANNEL],
    );
    return rows;
  });

  for (const route of routes) {
    try {
      const enc = await withTenant(pool, route.tenant_id, async (db) => {
        const { rows } = await db.query<{ credentials_enc: Buffer }>(
          `SELECT credentials_enc FROM channels WHERE id = $1 AND status = 'active' LIMIT 1`,
          [route.channel_id],
        );
        return rows[0]?.credentials_enc ?? null;
      });
      if (!enc) continue;
      const creds = decryptJson<RozetkaCreds>(masterKey, route.tenant_id, enc);

      const since = rozetkaSeen.get(route.channel_id) ?? Date.now() - 24 * 3600_000;
      let newest = since;

      for (const kind of ['orders', 'items'] as const) {
        for (let page = 1; page <= 3; page++) {
          const got = await withRozetka(route.channel_id, creds, (token) =>
            rozetkaChats(token, kind, page, rozetkaOpts),
          );
          let allFresh = got.chats.length > 0;
          for (const chat of got.chats) {
            const at = rozetkaTime(chat.updated, new Date(0)).getTime();
            if (at <= since) allFresh = false;
            if (at > newest) newest = at;
          }
          for (const message of got.messages) {
            if (!message.incoming) continue;
            // Минута запаса: сообщение, пришедшее в ту же секунду, что и отметка, не теряется.
            if (rozetkaTime(message.at, new Date(0)).getTime() < since - 60_000) continue;
            await inboundQueue.add('rozetka', {
              provider: 'rozetka',
              channelId: route.channel_id,
              tenantId: route.tenant_id,
              payload: message,
              receivedAt: new Date().toISOString(),
            // В идентификаторе задачи двоеточие запрещено, а в номере сообщения оно есть.
            }, { jobId: jobKey('rz', route.channel_id, message.id.replace(/:/g, '-')) });
          }
          if (!allFresh || page >= got.pages) break;
        }
      }
      rozetkaSeen.set(route.channel_id, newest);

      await withTenant(pool, route.tenant_id, async (db) => {
        await db.query(`UPDATE channels SET last_error = NULL WHERE id = $1 AND last_error IS NOT NULL`, [route.channel_id]);
      });
    } catch (err) {
      const text = err instanceof Error ? err.message : String(err);
      log('warn', 'Опрос Rozetka не удался', {
        channelId: route.channel_id,
        reason: err instanceof RozetkaError ? err.reason : 'error',
        error: text.slice(0, 300),
      });
      // Причина должна быть видна владельцу канала, а не только в логах.
      await withTenant(pool, route.tenant_id, async (db) => {
        // Столбец — JSON: причина кодом, чтобы кабинет сказал её словами, и текст рядом.
        await db.query(`UPDATE channels SET last_error = $2::jsonb WHERE id = $1`, [
          route.channel_id,
          JSON.stringify({
            reason: err instanceof RozetkaError ? `rozetka_${err.reason}` : 'rozetka_error',
            detail: text.slice(0, 300),
          }),
        ]);
      }).catch(() => undefined);
    }
  }
}

async function viberTick(): Promise<void> {
  const routes = await withSystem(pool, 'каналы Viber', async (db) => {
    const { rows } = await db.query<{ channel_id: string; tenant_id: string }>(
      `SELECT channel_id, tenant_id FROM channel_routes
        WHERE channel_type = $1 AND status = 'active'`,
      [VIBER_CHANNEL],
    );
    return rows;
  });

  for (const route of routes) {
    try {
      const creds = await withTenant(pool, route.tenant_id, async (db) => {
        const { rows } = await db.query<{ credentials_enc: Buffer }>(
          `SELECT credentials_enc FROM channels WHERE id = $1 AND status = 'active' LIMIT 1`,
          [route.channel_id],
        );
        return rows[0]?.credentials_enc ?? null;
      });
      if (!creds) continue;

      const viber = decryptJson<ViberCreds>(masterKey, route.tenant_id, creds);
      const messages = await viberFetch(viber);
      if (!messages.length) continue;

      for (const message of messages) {
        if (!message.incoming) continue;
        // Идентификатор сообщения partner-side — ключ дедупликации:
        // повторная выдача того же сообщения не создаст второе.
        await inboundQueue.add('viber', {
          provider: 'viber',
          channelId: route.channel_id,
          tenantId: route.tenant_id,
          payload: message,
          receivedAt: new Date().toISOString(),
        }, { jobId: jobKey('vb', message.id) });
      }

      log('info', 'Получены сообщения Viber', {
        channelId: route.channel_id, count: messages.length,
      });
    } catch (err) {
      const detail = err instanceof Error ? err.message : String(err);
      const reason = err instanceof ViberError ? err.code : 'network';
      log('warn', 'Опрос Viber не удался', { channelId: route.channel_id, reason, detail });
      // last_error — jsonb, и интерфейс читает из него `reason`: строкой
      // тут записать нельзя, запрос упадёт на разборе JSON.
      // Негодный ключ сам не починится: гасим канал, чтобы не долбить
      // партнёра каждые двадцать секунд, и показываем это в интерфейсе.
      const dead = reason === 'bad_key';
      if (dead) await announceChannelDown(route.tenant_id, route.channel_id, detail);
      await withTenant(pool, route.tenant_id, async (db) => {
        await db.query(
          `UPDATE channels SET last_error = $2::jsonb${dead ? `, status = 'degraded'` : ''}
            WHERE id = $1`,
          [route.channel_id, JSON.stringify({ reason, detail: detail.slice(0, 300) })],
        );
      });
    }
  }
}

/**
 * Ответ письмом.
 *
 * Уходит в ту же цепочку, что и письмо клиента: без заголовков
 * In-Reply-To и References почтовый клиент показывает ответ отдельным
 * письмом, и для человека это выглядит как «нам не ответили, а написали
 * что-то новое».
 *
 * Тема берётся из последнего письма клиента с одним «Re:». Своей темы у
 * оператора нет и не надо: он отвечает в разговоре, а не начинает новую
 * переписку.
 *
 * Отправитель подписан именем компании: в списке писем клиент видит
 * отправителя, и «Ромашка» узнаётся, а support@help.romashka.com
 * читается как рассылка.
 */
async function sendEmail(job: OutboundJob, row: OutboundRow): Promise<void> {
  const creds = decryptJson<{ domain?: string; address: string } & Partial<MailboxCreds>>(
    masterKey,
    job.tenantId,
    row.credentials_enc,
  );

  // Ящик клиента или наш поддомен — видно по самим доступам: у ящика
  // есть сервера, у поддомена только домен.
  const mailbox = creds.imap && creds.smtp ? (creds as MailboxCreds) : null;

  if (!mailbox && !RESEND) {
    await markFailed(job, { reason: 'resend_not_configured' });
    throw new UnrecoverableError('Ключ Resend не задан — письма не уходят');
  }

  const about = await withTenant(pool, job.tenantId, async (db) => {
    // Тема и цепочка — из последнего входящего письма этого разговора.
    const { rows } = await db.query<{
      subject: string | null;
      message_id: string | null;
      refs: string | null;
      channel_name: string | null;
    }>(
      `SELECT last_in.content->'email'->>'subject'    AS subject,
              last_in.content->'email'->>'messageId'  AS message_id,
              last_in.content->'email'->>'references' AS refs,
              ch.display_name                          AS channel_name
         FROM messages me
         JOIN channels ch ON ch.id = me.channel_id
         LEFT JOIN LATERAL (
              SELECT m.content
                FROM messages m
               WHERE m.conversation_id = me.conversation_id AND m.direction = 'in'
               ORDER BY m.sent_at DESC
               LIMIT 1
         ) last_in ON true
        WHERE me.id = $1
        LIMIT 1`,
      [job.messageId],
    );
    return rows[0] ?? null;
  });

  const tenantName = await withSystem(pool, 'имя организации для письма', async (db) => {
    const { rows } = await db.query<{ name: string }>(`SELECT name FROM tenants WHERE id = $1`, [
      job.tenantId,
    ]);
    return rows[0]?.name ?? '';
  });

  // Имя канала по умолчанию — сам адрес; подписываться адресом незачем.
  const label =
    about?.channel_name && !about.channel_name.includes('@') ? about.channel_name : tenantName;

  const files: Array<{ filename: string; content: string; content_type?: string }> = [];
  for (const att of row.content?.attachments ?? []) {
    if (!att.storageKey) continue;
    const file = await storage.get(att.storageKey);
    if (!file) {
      await markFailed(job, { reason: 'attachment_missing' });
      throw new UnrecoverableError('Вложение не найдено в хранилище');
    }
    files.push({
      filename: att.filename || 'file',
      content: Buffer.from(file.body).toString('base64'),
      ...(att.mime ? { content_type: att.mime } : {}),
    });
  }

  const text = row.text ?? '';
  if (!text && !files.length) {
    await markFailed(job, { reason: 'empty_email' });
    throw new UnrecoverableError('Пустое письмо не отправляем');
  }

  /*
   * Ящик клиента. Письмо уходит его же сервером и с его адреса —
   * поэтому и заголовки цепочки те же, и вложения те же, а разница
   * только в том, кто несёт.
   */
  if (mailbox) {
    try {
      const id = await smtpSend(mailbox, {
        from: fromHeader(label, mailbox.address),
        to: row.peer_id ?? '',
        subject: replySubject(about?.subject),
        ...(text ? { text } : {}),
        headers: threadHeaders(about?.message_id, about?.refs),
        ...(files.length
          ? {
              attachments: files.map((f) => ({
                filename: f.filename,
                content: Buffer.from(f.content, 'base64'),
                ...(f.content_type ? { contentType: f.content_type } : {}),
              })),
            }
          : {}),
      });
      await withTenant(pool, job.tenantId, async (db) => {
        await db.query(
          `UPDATE messages SET status = 'sent', external_id = $2 WHERE id = $1 AND status = 'pending'`,
          [job.messageId, id || null],
        );
      });
      log('info', 'Письмо отправлено з ящика', { messageId: job.messageId });
      return;
    } catch (err) {
      // Неверный пароль повтором не лечится: очередь будет долбиться в
      // чужой сервер до блокировки адреса.
      if (mailAuthFailed(err)) {
        await markFailed(job, { reason: 'mailbox_auth' });
        throw new UnrecoverableError(err instanceof Error ? err.message : String(err));
      }
      throw err;
    }
  }

  try {
    const sent = await resendSend(RESEND!, {
      from: fromHeader(label, creds.address),
      to: [row.peer_id ?? ''],
      subject: replySubject(about?.subject),
      ...(text ? { text } : {}),
      headers: threadHeaders(about?.message_id, about?.refs),
      ...(files.length ? { attachments: files } : {}),
    });

    await withTenant(pool, job.tenantId, async (db) => {
      await db.query(
        `UPDATE messages SET status = 'sent', external_id = $2 WHERE id = $1 AND status = 'pending'`,
        [job.messageId, sent.id ?? null],
      );
    });
    log('info', 'Письмо отправлено', { messageId: job.messageId });
  } catch (err) {
    if (!(err instanceof ResendError)) throw err;
    if (err.rateLimited) throw err; // повторим по расписанию очереди
    if (err.authFailed || err.status === 400 || err.status === 422) {
      // Домен не подтверждён, адрес отправителя не тот, получатель в
      // отказном списке — всё это чинится настройкой, а не повтором.
      await markFailed(job, { reason: 'resend_refused', status: err.status, detail: err.detail.slice(0, 300) });
      throw new UnrecoverableError(err.message);
    }
    throw err;
  }
}

/**
 * Ответ в комментариях.
 *
 * Отвечаем всегда на последний комментарий собеседника, а не на первый:
 * человек написал три раза подряд, и ответ под первым из них он
 * увидит последним. Meta всё равно уложит ответ в ту же ветку — глубже
 * одного уровня вложенности там нет.
 *
 * Приватный ответ — другая ручка и другое правило: одно сообщение,
 * семь дней от комментария, и дальше переписка живёт уже в личных.
 * Поэтому отказ по времени объясняется отдельно: «поздно», а не
 * «Meta отказала».
 */
async function sendComment(job: OutboundJob, row: OutboundRow, worker: Worker): Promise<void> {
  const creds = decryptJson<MetaChannelCredentials>(masterKey, job.tenantId, row.credentials_enc);
  const isIg = row.channel_type === 'instagram_comments';
  const privately = row.content?.comment?.private === true;

  const text = (row.text ?? '').trim();
  if (!text) {
    await markFailed(job, { reason: 'comment_needs_text' });
    throw new UnrecoverableError('В комментариях отправляется только текст');
  }

  const target = await withTenant(pool, job.tenantId, async (db) => {
    const { rows } = await db.query<CommentTarget>(
      `SELECT m.external_id AS "commentId", m.sent_at AS at
         FROM messages m
         JOIN messages me ON me.id = $1 AND me.conversation_id = m.conversation_id
        WHERE m.direction = 'in' AND m.external_id IS NOT NULL
        ORDER BY m.sent_at DESC
        LIMIT 1`,
      [job.messageId],
    );
    return rows[0] ?? null;
  });

  if (!target) {
    await markFailed(job, { reason: 'no_comment_to_reply' });
    throw new UnrecoverableError('Нет комментария, на который можно ответить');
  }

  // Семь дней — правило Meta для приватного ответа, и проверяем мы его
  // сами: отказ Graph API в этом месте выглядит как «неверный
  // получатель» и оператору ничего не объясняет.
  const ageDays = (Date.now() - new Date(target.at).getTime()) / 86_400_000;
  if (privately && ageDays > 7) {
    await markFailed(job, { reason: 'private_reply_too_late' });
    throw new UnrecoverableError('Приватный ответ разрешён семь дней с комментария');
  }

  try {
    let outId: string | null = null;

    if (privately) {
      // Личный ответ уходит от имени страницы или аккаунта, а получателя
      // Meta находит сама по комментарию: идентификатора собеседника в
      // личке у нас нет и быть не может, пока он не ответил.
      const r = await graphPost<{ message_id?: string }>(
        (isIg ? creds.igId ?? creds.pageId : creds.pageId) + '/messages',
        { access_token: creds.pageToken },
        { recipient: { comment_id: target.commentId }, message: { text } },
      );
      outId = r.message_id ?? null;
    } else {
      const edge = isIg ? '/replies' : '/comments';
      const r = await graphPost<{ id?: string }>(
        target.commentId + edge,
        { access_token: creds.pageToken },
        { message: text },
      );
      outId = r.id ?? null;
    }

    await withTenant(pool, job.tenantId, async (db) => {
      await db.query(
        `UPDATE messages SET status = 'sent', external_id = $2 WHERE id = $1 AND status = 'pending'`,
        [job.messageId, outId],
      );
    });
    log('info', privately ? 'Приватный ответ отправлен' : 'Ответ под постом отправлен', {
      messageId: job.messageId,
      channel: row.channel_type,
    });
  } catch (err) {
    if (!(err instanceof MetaApiError)) throw err;
    if (err.tokenInvalid) {
      await withTenant(pool, job.tenantId, async (db) => {
        await db.query(
          `UPDATE channels SET status = 'degraded',
                  last_error = '{"reason":"token_revoked"}'::jsonb
            WHERE id = $1`,
          [job.channelId],
        );
      });
      await markFailed(job, { reason: 'token_revoked', code: err.body.code });
      await announceChannelDown(job.tenantId, job.channelId, 'Доступ до сторінки відкликано — підключіть її заново');
      throw new UnrecoverableError('Доступ к странице отозван — подключите её заново');
    }
    if (err.rateLimited) {
      await worker.rateLimit(60_000);
      throw Worker.RateLimitError();
    }
    if (err.permanent) {
      await markFailed(job, {
        code: err.body.code,
        subcode: err.body.error_subcode,
        description: err.body.message,
        ...(privately ? { reason: 'private_reply_refused' } : {}),
      });
      throw new UnrecoverableError(err.message);
    }
    throw err;
  }
}

async function sendMeta(
  job: OutboundJob,
  row: OutboundRow,
  peerId: string,
  worker: Worker,
): Promise<void> {
  const creds = decryptJson<MetaChannelCredentials>(masterKey, job.tenantId, row.credentials_enc);
  const isIg = row.channel_type === 'instagram';
  const base: Record<string, unknown> = { recipient: { id: peerId } };
  if (needsHumanAgentTag(row.window_expires_at)) {
    base['messaging_type'] = 'MESSAGE_TAG';
    base['tag'] = 'HUMAN_AGENT';
  } else {
    base['messaging_type'] = 'RESPONSE';
  }
  const replyTo = row.content?.replyToExternalId;
  if (isIg && replyTo) base['reply_to'] = { mid: replyTo };

  const token = { access_token: creds.pageToken };
  const attachment = (row.content?.attachments ?? []).find((a) => a.storageKey);

  try {
    let firstId: string | null = null;

    if (attachment?.storageKey) {
      if (isIg) {
        await markFailed(job, { reason: 'instagram_attachments_not_supported' });
        throw new UnrecoverableError('Файлы в Instagram пока не отправляются — только текст');
      }
      const file = await storage.get(attachment.storageKey);
      if (!file) {
        await markFailed(job, { reason: 'attachment_missing' });
        throw new UnrecoverableError('Вложение не найдено в хранилище');
      }
      const form = new FormData();
      for (const [k, v] of Object.entries(base)) {
        form.append(k, typeof v === 'string' ? v : JSON.stringify(v));
      }
      form.append(
        'message',
        JSON.stringify({
          attachment: {
            type: META_ATTACHMENT[attachment.type] ?? 'file',
            payload: { is_reusable: false },
          },
        }),
      );
      form.append(
        'filedata',
        new Blob([new Uint8Array(file.body)], { type: attachment.mime || 'application/octet-stream' }),
        attachment.filename || 'file',
      );
      const r = await graphPost<{ message_id: string }>('me/messages', token, form);
      firstId = r.message_id;
    }

    // Подписи к файлу у Messenger нет: текст уходит вторым сообщением.
    if (row.text) {
      const r = await graphPost<{ message_id: string }>('me/messages', token, {
        ...base,
        message: { text: row.text },
      });
      firstId = firstId ?? r.message_id;
    }

    await withTenant(pool, job.tenantId, async (db) => {
      await db.query(
        `UPDATE messages SET status = 'sent', external_id = $2 WHERE id = $1 AND status = 'pending'`,
        [job.messageId, firstId],
      );
    });
    log('info', 'Сообщение отправлено', { messageId: job.messageId, channel: row.channel_type });
  } catch (err) {
    if (!(err instanceof MetaApiError)) throw err;
    if (err.tokenInvalid) {
      await withTenant(pool, job.tenantId, async (db) => {
        await db.query(
          `UPDATE channels SET status = 'degraded',
                  last_error = '{"reason":"token_revoked"}'::jsonb
            WHERE id = $1`,
          [job.channelId],
        );
      });
      await markFailed(job, { reason: 'token_revoked', code: err.body.code });
      await announceChannelDown(job.tenantId, job.channelId, 'Доступ до сторінки відкликано — підключіть її заново');
      throw new UnrecoverableError('Доступ к странице отозван — подключите её заново');
    }
    if (err.rateLimited) {
      log('warn', 'Лимит Meta, притормаживаю', { messageId: job.messageId });
      await worker.rateLimit(60_000);
      throw Worker.RateLimitError();
    }
    if (err.permanent) {
      await markFailed(job, { code: err.body.code, subcode: err.body.error_subcode, description: err.body.message });
      throw new UnrecoverableError(err.message);
    }
    throw err;
  }
}

async function markFailed(job: OutboundJob, failure: Record<string, unknown>): Promise<void> {
  await withTenant(pool, job.tenantId, async (db) => {
    await db.query(
      `UPDATE messages SET status = 'failed', failure = $2 WHERE id = $1`,
      [job.messageId, JSON.stringify(failure)],
    );
  });
}

/**
 * Событие об исходящем — после того, как оно правда ушло.
 *
 * Проверяем статус в базе, а не факт того, что обработчик не упал.
 * У номерных каналов отправка делегируется службе сессий: задача здесь
 * заканчивается успехом в момент, когда сообщение только передано
 * дальше. Сказать в этот момент «відповідь надіслано» значило бы
 * сказать неправду — и сказать её первой, до самой отправки.
 */
async function hookOutbound(job: OutboundJob): Promise<void> {
  try {
    await hookOutboundInner(job);
  } catch (err) {
    // Сообщение уже ушло клиенту. Повторять задачу из-за рассказа о
    // ней значило бы отправить ответ второй раз.
    log('warn', 'Событие об исходящем не поставлено', {
      messageId: job.messageId,
      error: err instanceof Error ? err.message : String(err),
    });
  }
}

async function hookOutboundInner(job: OutboundJob): Promise<void> {
  const row = await withTenant(pool, job.tenantId, async (db) => {
    const { rows } = await db.query<{
      status: string;
      text: string | null;
      external_id: string | null;
      conversation_id: string;
      contact_id: string | null;
      channel_type: string;
    }>(
      /* Текст живёт в content, отдельной колонки text у сообщения нет.
         Запрос с m.text падал на каждом исходящем, и падал тихо: ошибка
         ловилась снаружи и уходила в лог одной строкой, а наружу это
         выглядело как «вебхуки просто не приходят». */
      `SELECT m.status, m.content->>'text' AS text, m.external_id, m.conversation_id,
              c.contact_id, ch.type AS channel_type
         FROM messages m
         JOIN conversations c ON c.id = m.conversation_id
         JOIN channels ch ON ch.id = m.channel_id
        WHERE m.id = $1`,
      [job.messageId],
    );
    return rows[0] ?? null;
  });
  if (!row) return;

  /*
   * Ответ написан оператором в Битриксе: когда он ушёл, Битриксу
   * ставится «доставлено». У номерных каналов сообщение в этот момент
   * только передано службе сессий, поэтому отметка значит «принято к
   * отправке», а неудавшееся остаётся без неё.
   */
  if (job.bitrix && (job.kind ?? 'message') === 'message' && row.status !== 'failed') {
    await crmQueue
      .add(
        'sync',
        {
          tenantId: job.tenantId,
          contactId: row.contact_id ?? '',
          conversationId: row.conversation_id,
          channelType: row.channel_type,
          kind: 'ol_delivered',
          delivered: { ...job.bitrix, messageId: job.messageId },
        },
        { jobId: jobKey('old', job.messageId) },
      )
      .catch(() => undefined);
  }

  const about = {
    conversationId: row.conversation_id,
    contactId: row.contact_id,
    channelId: job.channelId,
    channelType: row.channel_type,
    messageId: job.messageId,
  };

  // Отметка о прочтении — это не ответ клиенту, а то, что оператор
  // открыл диалог. Событие у неё своё.
  if (job.kind === 'read') {
    await hook(job.tenantId, 'message.read', about);
    return;
  }
  if (row.status !== 'sent' && row.status !== 'delivered' && row.status !== 'read') return;
  await hook(job.tenantId, 'message.out', {
    ...about,
    externalId: row.external_id,
    text: row.text,
    at: new Date().toISOString(),
  });
}

const outboundWorker: Worker<OutboundJob> = new Worker<OutboundJob>(
  QUEUE_OUTBOUND,
  async (job) => {
    await handleOutbound(job.data, outboundWorker);
    await hookOutbound(job.data);
  },
  {
    connection,
    concurrency: Number(process.env['OUTBOUND_CONCURRENCY'] ?? 3),
    // Telegram: около 30 сообщений в секунду суммарно. Берём с запасом —
    // упереться в лимит дороже, чем отправить на пару сообщений медленнее.
    limiter: { max: 20, duration: 1000 },
  },
);

outboundWorker.on('failed', (job, err) => {
  log('error', 'Отправка не удалась', {
    messageId: job?.data?.messageId,
    attempt: job?.attemptsMade,
    error: err.message,
  });

  // Попытки исчерпаны — сообщение обязано получить статус failed.
  //
  // Иначе оно навсегда остаётся «отправляется»: оператор видит, что ответ
  // как будто уходит, клиент не получает ничего, и никто не понимает,
  // что произошло. Молчаливое зависание хуже честной ошибки.
  // Отметка о прочтении сообщением не является: помечать ею чужое
  // входящее как «не доставлено» — вранье в ленте.
  const attempts = job?.opts?.attempts ?? 0;
  if (job && job.data.kind !== 'read' && attempts > 0 && (job.attemptsMade ?? 0) >= attempts) {
    void markFailed(job.data, { reason: 'attempts_exhausted', lastError: err.message })
      .then(() =>
        log('warn', 'Сообщение помечено как недоставленное', {
          messageId: job.data.messageId,
        }),
      )
      .catch((e) =>
        log('error', 'Не удалось пометить сообщение недоставленным', {
          messageId: job.data.messageId,
          error: e instanceof Error ? e.message : String(e),
        }),
      );
  }
});

outboundWorker.on('ready', () => log('info', 'Воркер исходящих сообщений запущен'));

const worker = new Worker<InboundJob>(
  QUEUE_INBOUND,
  async (job) => handleInbound(job.data),
  {
    connection,
    // Больше воркеров — больше параллелизма. Начните с 5 и смотрите на лаг.
    concurrency: Number(process.env.WORKER_CONCURRENCY ?? 5),
  },
);

worker.on('failed', (job, err) => {
  log('error', 'Задача завершилась ошибкой', {
    jobId: job?.id,
    attempt: job?.attemptsMade,
    error: err.message,
  });
});

worker.on('ready', () => log('info', 'Воркер входящих сообщений запущен'));

/**
 * Воркер сценариев.
 *
 * Один поток намеренно: задачи короткие, а параллельная обработка двух
 * продолжений одного разговора означала бы два сообщения подряд не в том
 * порядке.
 */
const scenarioWorker = new Worker<ScenarioJob>(
  QUEUE_SCENARIO,
  async (job) => continueScenario(job.data),
  { connection, concurrency: 1 },
);

scenarioWorker.on('failed', (job, err) => {
  log('error', 'Продолжение сценария не выполнено', {
    jobId: job?.id,
    error: err.message,
  });
});

scenarioWorker.on('ready', () => log('info', 'Воркер сценариев запущен'));

/**
 * Опрос Viber запускается сразу и идёт по кругу.
 *
 * setInterval здесь не годится: медленный ответ партнёра наложился бы
 * на следующий тик, и запросы пошли бы внахлёст. Пауза отсчитывается
 * после окончания работы, а не до её начала.
 */
void (async function promLoop(): Promise<void> {
  for (;;) {
    try {
      await promTick();
    } catch (err) {
      log('error', 'Цикл Prom упал', { error: err instanceof Error ? err.message : String(err) });
    }
    await new Promise((resolve) => setTimeout(resolve, PROM_POLL_MS));
  }
})();

void (async function rozetkaLoop(): Promise<void> {
  for (;;) {
    try {
      await rozetkaTick();
    } catch (err) {
      log('error', 'Цикл Rozetka упал', { error: err instanceof Error ? err.message : String(err) });
    }
    await new Promise((resolve) => setTimeout(resolve, ROZETKA_POLL_MS));
  }
})();

void (async function viberLoop(): Promise<void> {
  for (;;) {
    try {
      await viberTick();
    } catch (err) {
      log('error', 'Цикл Viber упал', { error: err instanceof Error ? err.message : String(err) });
    }
    await new Promise((resolve) => setTimeout(resolve, VIBER_POLL_MS));
  }
})();

/* ── Почтовый ящик клиента ──────────────────────────────────────── */

/**
 * Обход подключённых ящиков.
 *
 * Раз в минуту: письмо — не чат, минута задержки в переписке почтой
 * незаметна, а держать постоянное соединение с чужим сервером ради
 * трёх писем в день дорого и ненадёжно.
 *
 * Состояние обхода лежит в самом канале: номер последнего письма и
 * uidValidity ящика. В Redis ему не место — оно должно пережить
 * перезапуск и переезд, иначе вся переписка приедет в ленту заново.
 */
const MAIL_TICK_MS = 60_000;

interface MailboxChannel {
  id: string;
  tenant_id: string;
  display_name: string | null;
  credentials_enc: Buffer;
  meta: { mode?: string; mailbox?: MailboxState } | null;
}

async function mailTick(): Promise<void> {
  const routes = await withSystem(pool, 'каналы почтовых ящиков', async (db) => {
    const { rows } = await db.query<{ channel_id: string; tenant_id: string }>(
      `SELECT channel_id, tenant_id FROM channel_routes
        WHERE channel_type = $1 AND status = 'active'`,
      [EMAIL_CHANNEL],
    );
    return rows;
  });

  for (const route of routes) {
    try {
      const row = await withTenant(pool, route.tenant_id, async (db) => {
        const { rows } = await db.query<MailboxChannel>(
          `SELECT id, tenant_id, display_name, credentials_enc, meta
             FROM channels WHERE id = $1 AND status = 'active' LIMIT 1`,
          [route.channel_id],
        );
        return rows[0] ?? null;
      });
      // Почта на своём поддомене приходит вебхуком: обходить нечего.
      if (!row || row.meta?.mode !== 'mailbox') continue;

      const creds = decryptJson<MailboxCreds>(masterKey, route.tenant_id, row.credentials_enc);
      const got = await fetchMail(creds, row.meta?.mailbox ?? null);

      for (const item of got.mails) {
        await saveMailbox(row, creds, item);
      }

      await withTenant(pool, route.tenant_id, async (db) => {
        await db.query(
          `UPDATE channels
              SET meta = COALESCE(meta, '{}'::jsonb) || jsonb_build_object('mailbox', $2::jsonb),
                  last_error = NULL
            WHERE id = $1`,
          [row.id, JSON.stringify(got.state)],
        );
      });

      if (got.mails.length) {
        log('info', 'Письма из ящика забраны', { channelId: row.id, count: got.mails.length });
      }
    } catch (err) {
      const reason = err instanceof Error ? err.message : String(err);
      log('warn', 'Ящик не отвечает', { channelId: route.channel_id, reason });
      /*
       * Причину пишем в сам канал. Неверный пароль виден человеку на
       * странице каналов, а не в журнале сервера, до которого он не
       * доберётся никогда.
       */
      await withTenant(pool, route.tenant_id, async (db) => {
        await db.query(`UPDATE channels SET last_error = $2 WHERE id = $1`, [
          route.channel_id,
          mailAuthFailed(err)
            ? 'Пошта не пускає: перевірте адресу, пароль і сервери'
            : reason.slice(0, 300),
        ]);
      });
    }
  }
}

/**
 * Одно письмо из ящика — в ленту.
 *
 * Дальше по дороге оно ничем не отличается от письма с поддомена:
 * тот же разбор, та же лента, тот же бот. Разница только в том, что
 * вложения уже у нас на руках, и качать их отдельной очередью нечего.
 */
async function saveMailbox(
  channel: MailboxChannel,
  creds: MailboxCreds,
  item: FetchedMail,
): Promise<void> {
  const received = mailboxReceived(item.mail, item.uid);

  // Своё же письмо: копия отправленного, автоответ самому себе или
  // правило «переслать себе». В ленте это выглядит как разговор с
  // самим собой.
  const from = parseAddress(received.from).email.toLowerCase();
  if (!from || from === creds.address.toLowerCase()) return;

  const m = normalizeEmail({ tenantId: channel.tenant_id, channelId: channel.id }, received);
  if (!m) return;

  const { inserted, messageId, conversationId, contactId } = await persistMessage(m);
  if (!inserted || !messageId) return;

  for (let i = 0; i < item.files.length; i++) {
    const file = item.files[i]!;
    if (file.body.length > MAX_MEDIA_BYTES) continue;
    const key = mediaKey(channel.tenant_id, messageId, i);
    await storage.put(key, file.body, file.contentType);
    await withTenant(pool, channel.tenant_id, async (db) => {
      await db.query(
        `UPDATE messages
            SET content = jsonb_set(
                  content,
                  ARRAY['attachments', $2::text],
                  COALESCE(content->'attachments'->$3::int, '{}'::jsonb)
                    || jsonb_build_object('storageKey', $4::text, 'mime', $5::text,
                                          'size', $6::int, 'ready', true))
          WHERE id = $1`,
        [messageId, String(i), i, key, file.contentType, file.body.length],
      );
    });
  }

  if (contactId) await enqueueCrm(m, contactId, conversationId);
  if (conversationId) {
    const sent = await onInbound(m, conversationId);
    if (sent) log('info', 'Бот ответил на письмо', { conversationId, replies: sent });
  }
}

void (async function mailLoop(): Promise<void> {
  for (;;) {
    try {
      await mailTick();
    } catch (err) {
      log('error', 'Обход почтовых ящиков упал', {
        error: err instanceof Error ? err.message : String(err),
      });
    }
    await new Promise((resolve) => setTimeout(resolve, MAIL_TICK_MS));
  }
})();

/**
 * Обход «клиент ждёт ответа» и чистка отметок.
 *
 * Раз в минуту, потому что порог задаётся в минутах: проверять реже
 * означало бы врать в подписи «через 15 хвилин». Чистка — раз в шесть
 * часов: отметки старше недели уже ничего не защищают.
 */
const WAITING_TICK_MS = 60_000;
const NOTIFY_CLEANUP_MS = 6 * 3600_000;

void (async function waitingLoop(): Promise<void> {
  for (;;) {
    try {
      await notifier.waitingTick();
    } catch (err) {
      log('error', 'Обход ожидающих упал', {
        error: err instanceof Error ? err.message : String(err),
      });
    }
    await new Promise((resolve) => setTimeout(resolve, WAITING_TICK_MS));
  }
})();

/**
 * Обход сроков оплаты.
 *
 * Раз в шесть часов, а не раз в сутки: сутки означают, что письмо
 * уйдёт в тот час, когда однажды перезапустился воркер, — в три ночи,
 * например. Шесть часов дают четыре попытки за день, а отметка об
 * отправке всё равно не даст написать дважды.
 */
const BILLING_TICK_MS = 6 * 3600_000;

void (async function billingLoop(): Promise<void> {
  // Минута форы после запуска: на старте и без того очередь задач,
  // миграции и прогрев соединений.
  await new Promise((resolve) => setTimeout(resolve, 60_000));
  for (;;) {
    try {
      await notifier.billingTick();
    } catch (err) {
      log('error', 'Обход сроков оплаты упал', {
        error: err instanceof Error ? err.message : String(err),
      });
    }
    await new Promise((resolve) => setTimeout(resolve, BILLING_TICK_MS));
  }
})();

void (async function notifyCleanupLoop(): Promise<void> {
  for (;;) {
    await new Promise((resolve) => setTimeout(resolve, NOTIFY_CLEANUP_MS));
    try {
      await notifier.cleanupTick();
    } catch (err) {
      log('warn', 'Чистка отметок оповещений не удалась', {
        error: err instanceof Error ? err.message : String(err),
      });
    }
    try {
      await auditCleanup();
    } catch (err) {
      log('warn', 'Чистка журнала действий не удалась', {
        error: err instanceof Error ? err.message : String(err),
      });
    }
  }
})();

/**
 * Срок хранения журнала действий.
 *
 * Журнал, который растёт вечно, однажды кончается не решением, а
 * местом на диске — и тогда его чистят второпях и целиком. Год
 * назначен не наугад: столько длится обычный годовой договор, и
 * вопрос «кто читал нашу переписку» задают в пределах его срока.
 *
 * Чистим пачками по десять тысяч: один DELETE на годовой хвост держал
 * бы таблицу под замком столько, сколько в ней накопилось, а писать в
 * неё надо всё это время.
 */
const AUDIT_KEEP_DAYS = Number(process.env['AUDIT_KEEP_DAYS'] ?? 365);

async function auditCleanup(): Promise<void> {
  if (!Number.isFinite(AUDIT_KEEP_DAYS) || AUDIT_KEEP_DAYS <= 0) return;

  for (let pass = 0; pass < 50; pass += 1) {
    const gone = await withSystem(pool, 'чистка журнала действий', async (db) => {
      const { rowCount } = await db.query(
        `DELETE FROM audit_log
          WHERE id IN (
            SELECT id FROM audit_log
             WHERE created_at < now() - ($1::int * interval '1 day')
             LIMIT 10000
          )`,
        [Math.floor(AUDIT_KEEP_DAYS)],
      );
      return rowCount ?? 0;
    });
    if (gone < 10000) return;
  }
}

/**
 * Воркер связки с CRM.
 *
 * Работает, только если у организации подключена Zoho; иначе задача
 * молча завершается. Ключи приложения общие для всего сервиса и берутся
 * из переменных — те же, что у api.
 */
const crmSync = createCrmSync({
  pool,
  redis: connection,
  storage,
  masterKey,
  clientId: process.env['ZOHO_CLIENT_ID'] ?? '',
  clientSecret: process.env['ZOHO_CLIENT_SECRET'] ?? '',
  log,
});

// ═══════════════════════════════════════════════════════════════════════
// Вебхуки: события наружу, к коду клиента
// ═══════════════════════════════════════════════════════════════════════
//
// Клиент подписывается на события и получает их себе. Дальше это его
// дело: писать в свою базу, считать отчёты, дёргать склад.
//
// Отдельная очередь, потому что на той стороне чужой сервер. Он может
// лежать, отвечать минуту и отвечать пятисоткой — и ни одно из этого
// не должно задерживать ни переписку, ни оповещения.

const webhookQueue = new Queue<WebhookJob>(QUEUE_WEBHOOK, { connection, defaultJobOptions });

/**
 * Рассказать подписчикам о том, что случилось.
 *
 * Никогда не мешает основному делу. Сообщение клиента записано и
 * показано оператору независимо от того, готов ли чужой сервер о нём
 * услышать, — поэтому все отказы здесь заканчиваются строкой в журнале,
 * а не исключением наверх.
 */
async function hook(
  tenantId: string,
  event: HookEvent,
  data: Record<string, unknown>,
): Promise<void> {
  try {
    await emitHook(pool, (job) => webhookQueue.add('hook', job), tenantId, event, data);
  } catch (err) {
    log('warn', 'Событие не поставлено в очередь вебхуков', {
      event,
      error: err instanceof Error ? err.message : String(err),
    });
  }
}

/**
 * Одна доставка.
 *
 * Отказ считаем временным и даём очереди повторить: чужой сервер может
 * лежать минуту, и терять из-за этого событие незачем. Исключения два.
 * Вебхук, которого больше нет или который выключили, — повторять некому
 * и некуда. И 404 с 410: адрес, которого не существует, повторами не
 * чинится.
 */
async function deliverHook(job: WebhookJob): Promise<void> {
  const row = await withTenant(pool, job.tenantId, async (db) => {
    const { rows } = await db.query<{ url: string; is_active: boolean; secret_enc: Buffer }>(
      `SELECT url, is_active, secret_enc FROM webhooks WHERE id = $1`,
      [job.webhookId],
    );
    return rows[0] ?? null;
  });
  if (!row || !row.is_active) return;

  const auth = decryptJson<HookAuth>(masterKey, job.tenantId, row.secret_enc);
  const text = JSON.stringify(job.body);

  let status: number | null = null;
  let error: string | null = null;
  let gone = false;
  try {
    const res = await fetch(row.url, {
      method: 'POST',
      headers: hookHeaders(auth, job.event, job.deliveryId, text),
      body: text,
      signal: AbortSignal.timeout(20_000),
    });
    status = res.status;
    gone = res.status === 404 || res.status === 410;
    if (!res.ok) error = 'Сервер відповів ' + res.status;
  } catch (err) {
    error = err instanceof Error ? err.message : String(err);
  }

  await writeHookDelivery(pool, job.tenantId, {
    id: job.deliveryId,
    webhookId: job.webhookId,
    event: job.event,
    status,
    error,
    body: job.body,
  });

  await withTenant(pool, job.tenantId, async (db) => {
    await db.query(
      error
        ? `UPDATE webhooks SET last_error = $2 WHERE id = $1`
        : `UPDATE webhooks SET last_error = NULL, last_ok_at = now() WHERE id = $1`,
      error ? [job.webhookId, error.slice(0, 500)] : [job.webhookId],
    );
  });

  if (gone) throw new UnrecoverableError('Адреса вебхука не існує: ' + status);
  if (error) throw new Error('Вебхук не принял событие: ' + error);
}

const webhookWorker = new Worker<WebhookJob>(
  QUEUE_WEBHOOK,
  async (job) => deliverHook(job.data),
  { connection, concurrency: Number(process.env['WEBHOOK_CONCURRENCY'] ?? 4) },
);

webhookWorker.on('failed', (job, err) => {
  log('warn', 'Доставка вебхука не удалась', {
    webhookId: job?.data?.webhookId,
    event: job?.data?.event,
    attempt: job?.attemptsMade,
    error: err.message,
  });
});

webhookWorker.on('ready', () => log('info', 'Воркер вебхуков запущен'));

const crmWorker = new Worker<CrmSyncJob>(
  QUEUE_CRM_SYNC,
  async (job) => crmSync(job.data),
  { connection, concurrency: 2 },
);

crmWorker.on('failed', (job, err) => {
  log('error', 'Связка с CRM не выполнена', { jobId: job?.id, error: err.message });
});

crmWorker.on('ready', () => log('info', 'Воркер связки с CRM запущен'));

// ═══════════════════════════════════════════════════════════════════════
// Удаление данных по запросу из Facebook
// ═══════════════════════════════════════════════════════════════════════
//
// Человек удаляет приложение в настройках Facebook и просит удалить свои
// данные. api принимает запрос и кладёт его в data_deletion_requests,
// а удаление идёт здесь: тенант в момент запроса неизвестен, и найти
// собеседника можно только перебором организаций.
//
// Идентификатор привязан к странице (PSID) или к аккаунту Instagram,
// поэтому ищем по contact_identities. Удаление контакта каскадом уносит
// диалоги, сообщения и заметки — отдельно их чистить не нужно.

const DELETION_POLL_MS = 60_000;

async function processDeletionRequests(): Promise<void> {
  const pending = await withSystem(pool, 'запросы на удаление данных', async (db) => {
    const { rows } = await db.query<{ id: string; external_id: string }>(
      `SELECT id, external_id FROM data_deletion_requests
        WHERE status = 'pending' ORDER BY created_at LIMIT 20`,
    );
    return rows;
  });
  if (!pending.length) return;

  const tenants = await withSystem(pool, 'список организаций', async (db) => {
    const { rows } = await db.query<{ id: string }>(`SELECT id FROM tenants`);
    return rows.map((r) => r.id);
  });

  for (const req of pending) {
    let deleted = 0;
    try {
      for (const tenantId of tenants) {
        deleted += await withTenant(pool, tenantId, async (db) => {
          const { rowCount } = await db.query(
            `DELETE FROM contacts WHERE id IN (
               SELECT contact_id FROM contact_identities
                WHERE channel_type IN ('messenger','instagram') AND external_id = $1)`,
            [req.external_id],
          );
          return rowCount ?? 0;
        });
      }
      await withSystem(pool, 'отметка об удалении', async (db) => {
        await db.query(
          `UPDATE data_deletion_requests
              SET status = 'done', deleted_contacts = $2, processed_at = now()
            WHERE id = $1`,
          [req.id, deleted],
        );
      });
      log('info', 'Запрос на удаление данных выполнен', { requestId: req.id, deleted });
    } catch (err) {
      await withSystem(pool, 'ошибка удаления', async (db) => {
        await db.query(
          `UPDATE data_deletion_requests SET status = 'failed', last_error = $2 WHERE id = $1`,
          [req.id, String((err as Error).message).slice(0, 500)],
        );
      }).catch(() => undefined);
      log('error', 'Запрос на удаление данных не выполнен', {
        requestId: req.id,
        error: (err as Error).message,
      });
    }
  }
}

let deletionTimer: NodeJS.Timeout | null = null;
async function deletionLoop(): Promise<void> {
  try {
    await processDeletionRequests();
  } catch (err) {
    log('error', 'Обход запросов на удаление упал', { error: (err as Error).message });
  }
  deletionTimer = setTimeout(deletionLoop, DELETION_POLL_MS);
}
void deletionLoop();

async function shutdown(signal: string): Promise<void> {
  log('info', `${signal}: завершаю работу`);
  if (deletionTimer) clearTimeout(deletionTimer);
  // Даём текущим задачам доработать, новые не берём.
  await worker.close();
  await scenarioWorker.close();
  await crmWorker.close();
  await outboundWorker.close();
  await mediaWorker.close();
  await notifier.worker.close();
  await notifier.queue.close();
  await mediaQueue.close();
  await scenarioQueue.close();
  await crmQueue.close();
  await pool.end();
  connection.disconnect();
  process.exit(0);
}

process.on('SIGTERM', () => void shutdown('SIGTERM'));
process.on('SIGINT', () => void shutdown('SIGINT'));
