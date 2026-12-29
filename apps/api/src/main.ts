import Fastify, { type FastifyReply } from 'fastify';
import { createHmac, randomUUID, timingSafeEqual } from 'node:crypto';
import { Queue } from 'bullmq';
import { Redis } from 'ioredis';
import {
  QUEUE_INBOUND,
  QUEUE_NOTIFY,
  enqueueNotify,
  type NotifyJob,
  QUEUE_OUTBOUND,
  QUEUE_MEDIA,
  QUEUE_CRM_SYNC,
  QUEUE_MTPROTO_LOGIN,
  QUEUE_WA_LOGIN,
  assertRlsIntegrity,
  canSendFreeform,
  canStartChat,
  normalizePhone,
  outreachPeerId,
  outreachUsernamePeerId,
  outreachWindow,
  telegramUsername,
  startsWithTemplate,
  isCommentChannel,
  isPlatformOwner,
  parsePlatformOwners,
  createPool,
  createStorage,
  avatarKey,
  mediaKey,
  webmOpusToOgg,
  defaultJobOptions,
  jobKey,
  messageEventKey,
  parseWorkHours,
  recordEvent,
  tenantBlock,
  workedSeconds,
  encryptJson,
  maskSecret,
  parseMasterKey,
  verifyZohoWidgetSignature,
  withSystem,
  withTenant,
  type ChannelType,
  type InboundJob,
  type OutboundJob,
  type MediaJob,
  type CrmSyncJob,
  type MtprotoLoginJob,
  type WaLoginJob,
  QUEUE_WEBHOOK,
  emitHook,
  isHookEvent,
  type HookEvent,
  type WebhookJob,
  mediaHeaders,
} from '@omnidesk/core';
import { INBOX_HTML, UI_BUILD } from './ui.js';
import { registerSettings } from './settings.js';
import { registerInbox } from './inbox.js';
import { registerDevices } from './devices.js';
import { registerCalls } from './calls.js';
import { registerCallRecordings } from './call-recordings.js';
import { registerWebhooks } from './webhooks.js';
import { registerEmailAuth } from './auth-email.js';
import { createMailer } from './mailer.js';
import { registerLegal } from './legal.js';
import { registerBilling } from './billing.js';
import { payHost, registerPay } from './pay.js';
import { mailRenewed } from './mail-notice.js';

import { registerLanding, landingPage } from './landing.js';
import { TOPIC_SLUGS, topicPage, topicPath } from './landing-topics.js';
import { registerZoho } from './zoho.js';
import { registerWidget, ZOHO_FRAME_ANCESTORS } from './widget.js';
import { registerDocs } from './openapi.js';
import { registerAi } from './ai.js';
import { registerSms } from './sms.js';
import { registerStt } from './stt.js';
import { registerNovaPoshta } from './novaposhta.js';
import { registerNotify } from './notify.js';
import { registerWebchat } from './webchat.js';
import { registerSupport } from './support.js';
import { registerCustom } from './custom.js';
import { registerStatuses } from './statuses.js';
import { registerAudit } from './audit.js';
import { registerAdmin } from './admin.js';
import { registerAnalytics } from './analytics.js';
import { backfillEvents } from './backfill.js';
import { crmPhoneReader, registerCrm } from './crm.js';
import { registerBitrix, registerBitrixOrders } from './bitrix.js';
import { denial, isAuthPath, isPlatformPath, requiredLevel, roleAllows } from './roles.js';
import { channelScope } from './scope.js';
import { APP_ICON_180, APP_ICON_192, APP_ICON_512, APP_ICON_SVG, OG_IMAGE } from './brand.js';
import { SESSION_COOKIE, SESSION_TTL, isHttps, readCookie, sessionCookie } from './session.js';

const PORT = Number(process.env.PORT ?? 3000);
const DATABASE_URL = process.env.DATABASE_URL ?? '';
const PUBLIC_URL = process.env.PUBLIC_URL ?? '';
const TELEGRAM_WEBHOOK_SECRET = process.env.TELEGRAM_WEBHOOK_SECRET ?? '';
const TELEGRAM_API_ROOT = process.env.TELEGRAM_API_ROOT ?? 'https://api.telegram.org';
const ZOHO_WIDGET_SHARED_SECRET = process.env.ZOHO_WIDGET_SHARED_SECRET ?? '';
const JWT_SECRET = process.env.JWT_SECRET ?? '';

/**
 * Владельцы платформы: почты через запятую в PLATFORM_OWNERS.
 *
 * Пусто — панели нет ни у кого, и это нормальное состояние: сервис
 * работает, просто владелец в него не заходит.
 */
const PLATFORM_OWNERS = parsePlatformOwners(process.env['PLATFORM_OWNERS']);

const pool = createPool(DATABASE_URL);
const masterKey = parseMasterKey(process.env.ENCRYPTION_MASTER_KEY);

// family: 0 — внутренняя сеть Railway отдаёт адреса по IPv6, а ioredis
// по умолчанию ищет только IPv4 и не находит Redis.
const redis = new Redis(process.env.REDIS_URL ?? 'redis://127.0.0.1:6379', {
  maxRetriesPerRequest: null,
  family: 0,
});
const outboundQueue = new Queue<OutboundJob>(QUEUE_OUTBOUND, {
  connection: redis,
  defaultJobOptions,
});
/**
 * Входящие из чата на сайте.
 *
 * У остальных каналов входящие принимает ingress, но у этого нет
 * вебхука: сообщение приходит прямо со страницы посетителя, а страницу
 * отдаём мы. Дальше — та же очередь и тот же воркер, что у всех.
 */
const inboundQueue = new Queue<InboundJob>(QUEUE_INBOUND, {
  connection: redis,
  defaultJobOptions,
});
/** Очередь скачивания: сюда идёт кнопка «повторить» у зависшего вложения. */
const mediaQueue = new Queue<MediaJob>(QUEUE_MEDIA, {
  connection: redis,
  defaultJobOptions,
});
/** Вход в номерной Telegram: задачу выполняет сервис sessions. */
const crmQueue = new Queue<CrmSyncJob>(QUEUE_CRM_SYNC, {
  connection: redis,
  defaultJobOptions,
});

const mtprotoLoginQueue = new Queue<MtprotoLoginJob>(QUEUE_MTPROTO_LOGIN, {
  connection: redis,
  defaultJobOptions: { ...defaultJobOptions, attempts: 1 },
});
/* Вход в номерной WhatsApp. Одна попытка, как и у Telegram: повторять
   вход, на который никто не смотрит, бессмысленно — QR уже протух. */
const waLoginQueue = new Queue<WaLoginJob>(QUEUE_WA_LOGIN, {
  connection: redis,
  defaultJobOptions: { ...defaultJobOptions, attempts: 1 },
});
/**
 * События наружу: вебхуки клиента.
 *
 * Очередь нужна и кабинету: отсюда уходят повторы из журнала и те
 * события, которые случаются в кабинете, а не в переписке, — смена
 * статуса, назначение, оформленный заказ.
 */
const webhookQueue = new Queue<WebhookJob>(QUEUE_WEBHOOK, {
  connection: redis,
  defaultJobOptions,
});

/**
 * Рассказать вебхукам о том, что случилось.
 *
 * Никогда не мешает основному делу: не нашли подписчиков, не легла
 * задача в очередь — пишем в лог и идём дальше. Статус диалога меняется
 * потому, что оператор так решил, а не потому, что чужой сервер готов
 * об этом услышать.
 */
async function hook(
  tenantId: string,
  event: HookEvent,
  data: Record<string, unknown>,
): Promise<void> {
  try {
    await emitHook(pool, (job) => webhookQueue.add('hook', job), tenantId, event, data);
  } catch (err) {
    app.log.warn({ err, event }, 'Событие не поставлено в очередь вебхуков');
  }
}

const storage = createStorage();

const app = Fastify({
  logger: {
    level: process.env.LOG_LEVEL ?? 'info',
    redact: {
      paths: ['req.headers.authorization', 'req.headers.cookie', 'req.body.token', 'req.body.password'],
      remove: true,
    },
  },
  trustProxy: true,
  /*
   * Журнал на каждый запрос выключен.
   *
   * Открытая страница опрашивает сервер раз в три секунды, и на каждый
   * опрос уходило две строки журнала. У десятка открытых вкладок это
   * тысячи строк в час, в которых тонет единственная нужная — про
   * отказ. Хостинг вдобавок обрезает поток и выбрасывает как раз её.
   *
   * Вместо этого ниже стоит правило: записываем только то, что
   * отвечает ошибкой или отвечает долго.
   */
  disableRequestLogging: true,
  // Адрес со слешем на конце и без него — один и тот же адрес.
  // Meta и Zoho иногда дописывают слеш сами, и без этого их проверка
  // получает 404 на существующей странице.
  ignoreTrailingSlash: true,
});

/*
 * Сырое тело — только для вебхуков.
 *
 * Подпись вебхука считается от байтов, которые прислали, а не от того,
 * что получится после JSON.parse и обратной сборки: порядок ключей и
 * пробелы там уже другие, и подпись не сойдётся никогда.
 *
 * Держать копию тела для всех запросов было бы расточительно: через
 * этот же разбор идут вложения в base64, и каждое лежало бы в памяти
 * дважды. Поэтому оставляем копию только там, где она нужна.
 *
 * Разбитый JSON по-прежнему отвечает ошибкой, а не тихо превращается в
 * пустой объект: молчаливое «ничего не пришло» отлаживать невозможно.
 */
/*
 * Битрикс говорит формой, а не JSON.
 *
 * Он приходит к нам сам — при установке приложения и при каждом
 * открытии вкладки в карточке — и присылает обычную форму браузера.
 * Без разбора такого тела сервер отвечает ему «не понимаю тип», и
 * человек видит внутри Битрикса пустую рамку без единого объяснения.
 */
app.addContentTypeParser(
  'application/x-www-form-urlencoded',
  { parseAs: 'string' },
  (_req, body, done) => {
    try {
      const out: Record<string, string> = {};
      for (const [k, v] of new URLSearchParams(String(body))) out[k] = v;
      done(null, out);
    } catch (err) {
      done(err as Error);
    }
  },
);

/**
 * Запись разговора приходит от кабинета самим звуком, а не JSON-ом:
 * получасовой файл в base64 был бы на треть больше. Тело отдаём
 * обработчику как есть.
 */
app.addContentTypeParser(/^audio[/]/, { parseAs: 'buffer' }, (_req, body, done) => {
  done(null, body);
});

app.addContentTypeParser('application/json', { parseAs: 'buffer' }, (req, body, done) => {
  const buf = body as Buffer;
  if (String(req.url ?? '').startsWith('/webhooks/')) {
    (req as { rawBody?: Buffer }).rawBody = buf;
  }
  if (!buf.length) return done(null, {});
  try {
    done(null, JSON.parse(buf.toString('utf8')));
  } catch (err) {
    done(err as Error);
  }
});

// ─────────────────────────────────────────────────────────────────────────
// Минимальный JWT (HS256). В проде возьмите библиотеку — здесь показан
// принцип. Токен страницы живёт в localStorage, а рядом кладётся cookie
// того же токена: без неё новая вкладка встречала форму входа у уже
// вошедшего человека. Виджет внутри рамки Zoho cookie не получит
// (SameSite), и входит заголовком — см. session.ts.
// ─────────────────────────────────────────────────────────────────────────

function b64url(input: Buffer | string): string {
  return Buffer.from(input).toString('base64url');
}

function signJwt(payload: Record<string, unknown>, ttlSeconds: number): string {
  const header = b64url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const now = Math.floor(Date.now() / 1000);
  const body = b64url(JSON.stringify({ ...payload, iat: now, exp: now + ttlSeconds }));
  const sig = createHmac('sha256', JWT_SECRET).update(`${header}.${body}`).digest('base64url');
  return `${header}.${body}.${sig}`;
}

function verifyJwt(token: string): Record<string, unknown> | null {
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [header, body, sig] = parts as [string, string, string];

  const expected = createHmac('sha256', JWT_SECRET).update(`${header}.${body}`).digest('base64url');
  const a = Buffer.from(expected);
  const b = Buffer.from(sig);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;

  try {
    const payload = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as Record<string, unknown>;
    const exp = payload['exp'];
    if (typeof exp !== 'number' || exp < Math.floor(Date.now() / 1000)) return null;
    return payload;
  } catch {
    return null;
  }
}

interface AuthedRequest {
  tenantId: string;
  userId: string;
}

function requireAuth(req: { headers: Record<string, unknown> }): AuthedRequest | null {
  const header = req.headers['authorization'];
  if (typeof header !== 'string' || !header.startsWith('Bearer ')) return null;
  const payload = verifyJwt(header.slice(7));
  if (!payload) return null;
  const tenantId = payload['tid'];
  const userId = payload['sub'];
  if (typeof tenantId !== 'string' || typeof userId !== 'string') return null;
  return { tenantId, userId };
}

/** Запомнить вход в cookie. Вызывается страницей сразу после входа. */
app.post('/auth/session', async (req, reply) => {
  const header = req.headers['authorization'];
  if (typeof header !== 'string' || !header.startsWith('Bearer ')) {
    return reply.code(401).send({ error: 'unauthorized' });
  }
  const token = header.slice(7);
  if (!requireAuth(req as never)) return reply.code(401).send({ error: 'unauthorized' });
  return reply
    .header('set-cookie', sessionCookie(token, isHttps(req.headers['x-forwarded-proto']), SESSION_TTL))
    .send({ ok: true });
});

/** Отдать токен новой вкладке, если сеанс ещё жив. */
app.get('/auth/session', async (req, reply) => {
  const token = readCookie(req.headers['cookie'], SESSION_COOKIE);
  if (!token) return reply.code(401).send({ error: 'no_session' });
  const payload = verifyJwt(token);
  if (!payload) {
    return reply
      .header('set-cookie', sessionCookie('', isHttps(req.headers['x-forwarded-proto']), 0))
      .code(401)
      .send({ error: 'expired' });
  }
  return { token };
});

/** Выход: cookie гасится, иначе следующая вкладка снова войдёт. */
app.delete('/auth/session', async (req, reply) =>
  reply.header('set-cookie', sessionCookie('', isHttps(req.headers['x-forwarded-proto']), 0)).send({ ok: true }));

/**
 * Права ролей — одной проверкой на все запросы.
 *
 * Раньше проверялся только вход: кто вошёл, тот мог всё — отключить
 * канал, стереть сценарий, сменить ключ от модели, выдать себе роль
 * владельца. Оператора нанимают отвечать клиентам, и такие права у
 * него не удобство, а способ потерять компанию за вечер.
 *
 * Проверка стоит здесь, а не в полусотне обработчиков: там её однажды
 * забудут дописать, и дыра появится в ручке, о которой никто не
 * вспомнит. Что кому можно — в roles.ts, отдельно и с тестами.
 *
 * Роль берётся из базы, а не из токена: разжалованный оператор иначе
 * оставался бы администратором до конца недели, пока жив его токен.
 * Чтобы не ходить в базу на каждый запрос, ответ держится минуту —
 * этого хватает, чтобы смена роли применилась почти сразу.
 */
const roleCache = new Map<string, { role: string; email: string; until: number }>();
const ROLE_TTL_MS = 60_000;

async function whoIs(tenantId: string, userId: string): Promise<{ role: string; email: string }> {
  const hit = roleCache.get(userId);
  if (hit && hit.until > Date.now()) return { role: hit.role, email: hit.email };

  const found = await withTenant(pool, tenantId, async (db) => {
    const { rows } = await db.query<{ role: string; email: string }>(
      `SELECT role, email FROM users WHERE id = $1 AND is_active LIMIT 1`,
      [userId],
    );
    return rows[0] ?? { role: '', email: '' };
  });

  roleCache.set(userId, { ...found, until: Date.now() + ROLE_TTL_MS });
  return found;
}

/**
 * Забыть человека немедленно.
 *
 * Минута памяти — цена за то, чтобы не ходить в базу на каждый запрос.
 * Но у увольнения эта минута не бесплатна: администратор нажал
 * «відключити» и смотрит на экран, а тот, кого отключили, ещё читает
 * переписку. Поэтому места, которые меняют роль или отключают доступ,
 * стирают запись сами, и проверка идёт в базу со следующего же
 * запроса.
 */
function forgetUser(userId: string): void {
  roleCache.delete(userId);
}

async function roleOf(tenantId: string, userId: string): Promise<string> {
  return (await whoIs(tenantId, userId)).role;
}

/**
 * Владелец платформы за этим запросом.
 *
 * Почта берётся из базы, а не из токена: выпав из списка владельцев,
 * человек обязан потерять доступ сразу, а не когда истечёт его токен.
 */
async function platformOwnerOf(req: {
  headers: Record<string, unknown>;
}): Promise<{ tenantId: string; userId: string; email: string } | null> {
  if (!PLATFORM_OWNERS.length) return null;
  const auth = requireAuth(req);
  if (!auth) return null;
  const who = await whoIs(auth.tenantId, auth.userId);
  if (!isPlatformOwner(who.email, PLATFORM_OWNERS)) return null;
  return { ...auth, email: who.email };
}

/**
 * Что попадает в журнал.
 *
 * Только отказы и медленные ответы. Успешный опрос списка диалогов не
 * рассказывает ничего, а происходит он у каждой открытой страницы
 * двадцать раз в минуту; из-за него в журнале не найти ни одного
 * настоящего отказа.
 *
 * Секунда — граница не из головы: столько человек ждёт, не замечая
 * ожидания. Всё, что дольше, однажды станет жалобой «тормозит», и к
 * этому моменту записи должны быть.
 */
const SLOW_MS = 1000;

/**
 * Упавший обработчик.
 *
 * Без журнала запросов Fastify не пишет и причину падения: остаётся
 * пятисотка без единого слова, по которой не найти ни места, ни
 * строки. Этот крюк возвращает потерянное — и только его: ошибки
 * редки, и на объём журнала они не влияют.
 */
app.addHook('onError', async (req, _reply, err) => {
  app.log.error(
    {
      method: req.method,
      path: (req.raw.url ?? '').split('?')[0],
      err: err.message,
      stack: (err.stack ?? '').split('\n').slice(0, 4).join(' | '),
    },
    'Обработчик упал',
  );
});

app.addHook('onResponse', async (req, reply) => {
  const ms = reply.elapsedTime;
  if (reply.statusCode < 400 && ms < SLOW_MS) return;
  const line = {
    method: req.method,
    path: (req.raw.url ?? '').split('?')[0],
    status: reply.statusCode,
    ms: Math.round(ms),
  };
  if (reply.statusCode >= 500) app.log.error(line, 'Запрос отвечен ошибкой');
  else app.log.warn(line, reply.statusCode >= 400 ? 'Запрос отклонён' : 'Запрос отвечен долго');
});

/**
 * Пробный период: сколько дней он длится у новой организации.
 *
 * Переменной, потому что это не вопрос кода, а вопрос продаж: акция на
 * месяц меняется в панели хостинга, а не выкладкой.
 */
const TRIAL_DAYS = Math.max(1, Math.min(365, Number(process.env['TRIAL_DAYS']) || 14));

/**
 * Что открыто и неоплаченному.
 *
 * Перекрыть всё — значит запереть человека без возможности заплатить:
 * страница тарифа, реквизиты и выход должны работать всегда. Всё
 * остальное — работа, и она оплачивается.
 */
function payFree(path: string): boolean {
  return (
    path === '/me' ||
    path === '/tenant/requisites' ||
    // Написать нам должен уметь именно тот, у кого доступ закрыт.
    path === '/support' ||
    path.startsWith('/billing') ||
    path.startsWith('/auth') ||
    path.startsWith('/webhooks') ||
    path.startsWith('/settings/notify')
  );
}

/**
 * Состояние оплаты организации, с коротким кэшем.
 *
 * Без кэша это лишний запрос к базе на каждый чих интерфейса, а он
 * опрашивает нас каждые три секунды. Минута устаревания здесь ничего не
 * решает: оплата продлевается на месяцы, а не на секунды.
 */
const payState60 = new Map<
  string,
  { until: string | null; kind: string; status: string; at: number }
>();

async function payOk(
  tenantId: string,
): Promise<{ ok: boolean; paidUntil: string | null; why: string | null }> {
  const now = Date.now();
  let row = payState60.get(tenantId);
  if (!row || now - row.at > 60_000) {
    const got = await withSystem(pool, 'состояние оплаты', async (db) => {
      const { rows } = await db.query<{ until: string | null; kind: string; status: string }>(
        `SELECT to_char(paid_until, 'YYYY-MM-DD') AS until, kind, status
           FROM tenants WHERE id = $1`,
        [tenantId],
      );
      return rows[0] ?? null;
    });
    row = {
      until: got?.until ?? null,
      kind: got?.kind ?? 'client',
      status: got?.status ?? 'active',
      at: now,
    };
    payState60.set(tenantId, row);
  }
  const today = new Date().toISOString().slice(0, 10);
  const why = tenantBlock({ kind: row.kind, status: row.status, paidUntil: row.until }, today);
  return { ok: why === null, paidUntil: row.until, why };
}

app.addHook('preHandler', async (req, reply) => {
  const path = (req.raw.url ?? '').split('?')[0] ?? '';

  /*
   * Панель владельца платформы. Проверка стоит перед разбором ролей и
   * не зависит от метода: обычное правило «GET можно всем вошедшим»
   * здесь означало бы, что список всех организаций читает любой
   * наблюдатель любого клиента.
   *
   * Ответ 404, а не 403: постороннему незачем знать, что такая панель
   * вообще существует.
   */
  if (isPlatformPath(path)) {
    if (!(await platformOwnerOf(req as never))) {
      app.log.warn({ path, ip: req.ip }, 'Чужой запрос к панели владельца');
      return reply.code(404).send({ error: 'not_found' });
    }
    return;
  }

  const auth = requireAuth(req as never);

  /*
   * Уволенный сотрудник.
   *
   * Роль спрашивалась только на запись: на чтение правило «можно всем
   * вошедшим» не спрашивало ничего. А отключённый — это вошедший: его
   * токен подписан и живёт неделю. Отключив человека, компания видела
   * его вне списка и считала дело сделанным, а он ещё семь дней читал
   * всю переписку, все телефоны и всю историю со своего ноутбука.
   *
   * Отключённый и удалённый выпадают здесь одинаково: whoIs не находит
   * строки и отдаёт пустую роль. Ответ 401, а не 403 — доступа нет
   * вовсе, и интерфейс по нему выходит на страницу входа.
   *
   * Вход сюда не попадает намеренно: человек, которому закрыли доступ,
   * должен мочь выйти и войти заново под другой учётной записью.
   */
  let role = '';
  if (auth && !isAuthPath(path)) {
    role = await roleOf(auth.tenantId, auth.userId);
    if (!role) {
      app.log.info({ userId: auth.userId, path }, 'Запрос от закрытого доступа');
      return reply.code(401).send({ error: 'session_revoked' });
    }
  }

  /*
   * Срок оплаты вышел.
   *
   * Проверка стоит до разбора ролей, а не после. Роли требуются только
   * на запись — чтение их не требует, — и проверка, поставленная после
   * них, пропускала мимо себя весь кабинет: человек с истёкшим сроком
   * спокойно читал переписку и не видел ничего.
   *
   * Ответ 402 и только он: интерфейс по этому коду показывает страницу
   * оплаты, а не ошибку. Отдавать 403 нельзя — «нет прав» человек
   * читает как поломку и идёт писать в поддержку вместо того, чтобы
   * заплатить.
   */
  if (auth && !payFree(path)) {
    const pay = await payOk(auth.tenantId);
    if (!pay.ok) {
      return reply
        .code(402)
        .send({ error: 'payment_required', why: pay.why, paidUntil: pay.paidUntil });
    }
  }

  const level = requiredLevel(req.method, path);
  if (level === 'any') return;

  // Не вошёл — пусть обработчик сам ответит 401: он знает, чем именно
  // отвечать, а мы здесь занимаемся только правами.
  if (!auth) return;

  if (roleAllows(role, level)) return;

  app.log.info({ userId: auth.userId, role, path, method: req.method }, 'Отказано по роли');
  return reply.code(403).send({ error: 'forbidden', detail: denial(role, level) });
});

// ─────────────────────────────────────────────────────────────────────────

/**
 * Отметка «прочитано» у провайдера.
 *
 * Ищем последнее входящее с идентификатором провайдера и ставим задачу
 * тому же конвейеру, что и отправку: доступ к каналу есть только у него.
 * Каналы, где отметки нет (бот Telegram, Viber через партнёра),
 * отсеиваются здесь же — задача ради ничего никому не нужна.
 */
const READ_RECEIPT_CHANNELS = ['telegram_user', 'instagram', 'messenger', 'whatsapp'];

function markReadUpstream(task: { tenantId: string; conversationId: string }): void {
  void (async () => {
    const row = await withTenant(pool, task.tenantId, async (db) => {
      const { rows } = await db.query<{
        message_id: string;
        channel_id: string;
        external_id: string;
        channel_type: string;
      }>(
        `SELECT m.id AS message_id, m.channel_id, m.external_id, ch.type AS channel_type
           FROM messages m
           JOIN channels ch ON ch.id = m.channel_id
          WHERE m.conversation_id = $1 AND m.direction = 'in' AND m.external_id IS NOT NULL
          ORDER BY m.sent_at DESC LIMIT 1`,
        [task.conversationId],
      );
      return rows[0] ?? null;
    });
    if (!row || !READ_RECEIPT_CHANNELS.includes(row.channel_type)) return;

    await outboundQueue.add(
      'read',
      {
        tenantId: task.tenantId,
        channelId: row.channel_id,
        conversationId: task.conversationId,
        messageId: row.message_id,
        kind: 'read',
        readUpTo: { externalId: row.external_id },
        idempotencyKey: `read:${row.message_id}`,
      },
      // Один ключ на сообщение: открыли диалог десять раз — отметка
      // уедет один раз, а не десять.
      { jobId: jobKey('read', row.message_id), attempts: 2 },
    );
  })().catch((err: unknown) => {
    app.log.warn({ err }, 'Не удалось поставить отметку о прочтении');
  });
}

/**
 * Записать, что оператор ответил.
 *
 * Два события, а не одно. message.out — сколько всего написали, и это
 * нагрузка. reply — что клиент дождался, и это качество. Из десяти
 * исходящих подряд ответом на ожидание был первый, и складывать их в
 * одно значило бы получить среднее время ответа, равное нулю.
 *
 * Время ожидания считается в рабочих часах компании и записывается
 * числом здесь же, а не выводится потом. Расписание могут изменить, и
 * тогда пересчёт молча переписал бы прошлые отчёты — цифра за июнь
 * обязана остаться той, какой её видели в июне.
 */
async function recordReply(x: {
  tenantId: string;
  userId: string;
  conversationId: string;
  channelId: string;
  messageId: string;
  waitingSince: Date | null;
}): Promise<void> {
  const wh = await withSystem(pool, 'рабочие часы для отчёта', async (db) => {
    const { rows } = await db.query<{ work_hours: unknown }>(
      `SELECT work_hours FROM tenants WHERE id = $1 LIMIT 1`,
      [x.tenantId],
    );
    return parseWorkHours(rows[0]?.work_hours);
  });

  await withTenant(pool, x.tenantId, async (db) => {
    await recordEvent(db, x.tenantId, {
      type: 'message.out',
      conversationId: x.conversationId,
      channelId: x.channelId,
      userId: x.userId,
      dedupeKey: messageEventKey('message.out', x.messageId),
      payload: { by: 'agent' },
    });

    if (!x.waitingSince) return;

    const now = new Date();
    await recordEvent(db, x.tenantId, {
      type: 'reply',
      conversationId: x.conversationId,
      channelId: x.channelId,
      userId: x.userId,
      dedupeKey: messageEventKey('reply', x.messageId),
      payload: {
        // Оба числа: по часам компании — для отчёта, по календарю —
        // чтобы было с чем сверить, когда цифра покажется странной.
        waitSeconds: workedSeconds(x.waitingSince, now, wh),
        clockSeconds: Math.round((now.getTime() - x.waitingSince.getTime()) / 1000),
        since: x.waitingSince.toISOString(),
      },
    });
  });
}

registerInbox(app, {
  pool,
  requireAuth: (req) => requireAuth(req as never),
  markReadUpstream,
  hook: (tenantId, event, data) => {
    if (isHookEvent(event)) void hook(tenantId, event, data);
  },
  /*
   * Взял чат — стал ответственным и в CRM. Задача ставится в очередь, а
   * не выполняется на месте: поход в чужой API занимает секунды и
   * падает по чужим причинам, а передача чата обязана быть мгновенной.
   */
  crmOwner: (task) => {
    crmQueue
      .add('owner', { ...task, kind: 'owner', channelType: '' }, {
        jobId: jobKey('crmowner', task.conversationId ?? '-', task.ownerEmail ?? '-'),
      })
      .catch((err: unknown) => app.log.warn({ err }, 'Смена ответственного в CRM не поставлена'));
  },
});

registerEmailAuth(app, {
  pool,
  requireAuth: (req) => requireAuth(req as never),
  // Семь дней: смена не такая частая, чтобы просить код каждый день,
  // и не такая долгая, чтобы забытая вкладка жила месяцами.
  issueToken: (tenantId, userId) => signJwt({ sub: userId, tid: tenantId }, 7 * 24 * 3600),
  mailer: createMailer(process.env, (line) => app.log.info(line)),
  appName: process.env['APP_NAME'] ?? 'Rozmovio',
  // Регистрация открыта: сервис продаётся пробным периодом, и требовать
  // ради него письма владельцу — терять клиента на ровном месте.
  // Выключается переменной, если понадобится закрытый доступ.
  allowSignup: process.env['ALLOW_SIGNUP'] !== 'off',
  // Две недели: меньше — не успевают подключить каналы и позвать
  // команду, больше — забывают, зачем заводили.
  trialDays: TRIAL_DAYS,
  onSignup: (info) => {
    app.log.info(info, 'Новая компания зарегистрировалась');
    const to = process.env['LEADS_TO'] ?? process.env['CONTACT_EMAIL'];
    if (!to) return;
    const lines = [
      'Новая компания в Rozmovio',
      '',
      'Компания: ' + info.company,
      'Почта: ' + info.email,
      'Тенант: ' + info.tenantId,
    ].join(String.fromCharCode(10));
    createMailer(process.env, (line) => app.log.info(line))
      .send({ to, subject: 'Rozmovio: регистрация ' + info.company, text: lines, html:
        '<pre style="font:14px/1.6 ui-monospace,Menlo,monospace">' + lines + '</pre>' })
      .catch((err: unknown) => app.log.warn({ err }, 'Письмо о регистрации не ушло'));
  },
});

/*
 * Вебхуки клиента: настройка, ключи и журнал доставок. Сама доставка —
 * в воркерах, здесь только очередь.
 */
/*
 * Журнал действий. Регистрируется раньше остальных: его onResponse
 * должен висеть на всех ручках, в том числе тех, что заведут завтра.
 */
const audit = registerAudit(app, {
  pool,
  requireAuth: (req) => requireAuth(req as never),
  // Та же переменная, что у чистки в воркерах: срок, названный
  // человеку на экране, и срок, по которому чистят, обязаны совпадать.
  keepDays: Number(process.env['AUDIT_KEEP_DAYS'] ?? 365),
});

registerWebhooks(app, {
  pool,
  masterKey,
  requireAuth: (req) => requireAuth(req as never),
  enqueue: (job) => webhookQueue.add('hook', job),
  log: (level, msg, extra) => app.log[level === 'error' ? 'error' : 'info'](extra ?? {}, msg),
});

registerSettings(app, {
  pool,
  masterKey,
  requireAuth: (req) => requireAuth(req as never),
  forgetUser,
  platform: async (req) => ({
    owner: !!(await platformOwnerOf(req as never)),
    impersonatedBy: impersonatedBy(req as never),
  }),
  telegramApiRoot: TELEGRAM_API_ROOT,
  publicUrl: PUBLIC_URL,
  // Приглашение в команду — письмо. Тот же отправитель, что у кодов
  // входа: второго почтового канала у нас нет и быть не должно.
  mailer: createMailer(process.env, (line) => app.log.info(line)),
  appUrl: (process.env['APP_URL'] ?? '').replace(/[/]+$/, ''),
  appName: process.env['APP_NAME'] ?? 'Rozmovio',
  ...(process.env['RESEND_API_KEY'] ? { resendApiKey: process.env['RESEND_API_KEY'] } : {}),
  ...(process.env['RESEND_API_ROOT'] ? { resendRoot: process.env['RESEND_API_ROOT'] } : {}),
  // Ящик по IMAP и SMTP — только там, где площадка не закрывает
  // почтовые порты. По умолчанию выключено.
  mailboxSmtp: process.env['MAILBOX_SMTP'] === 'on',
  /* Почта как канал — пока нет. Поддомен письма принимает, а взять
     существующий ящик клиента нечем: исходящие почтовые порты закрыты
     площадкой. Половина почты — это не почта, и предлагать её значит
     обещать то, чего канал не делает. Включится одной переменной, как
     только появится чтение ящика по IMAP или POP3. */
  emailChannel: process.env['EMAIL_CHANNEL'] === 'on',
  telegramWebhookSecret: TELEGRAM_WEBHOOK_SECRET,
  mtproto: { redis, loginQueue: mtprotoLoginQueue },
  wa: { redis, loginQueue: waLoginQueue },
  ...(process.env['META_APP_ID'] && process.env['META_APP_SECRET']
    ? {
        meta: {
          appId: process.env['META_APP_ID'],
          appSecret: process.env['META_APP_SECRET'],
          // Адрес, на который Facebook возвращает после входа. Он же
          // прописан в настройках приложения Meta и должен совпадать побуквенно.
          appUrl: (process.env['APP_URL'] ?? '').replace(/[/]+$/, ''),
          stateSecret: JWT_SECRET,
          redis,
          ...(process.env['META_LOGIN_CONFIG_ID'] ? { configId: process.env['META_LOGIN_CONFIG_ID'] } : {}),
          // Конфигурация «WhatsApp Embedded Signup». Пока её нет, номер
          // WhatsApp подключается только маркером, вписанным руками.
          ...(process.env['META_WA_CONFIG_ID'] ? { waConfigId: process.env['META_WA_CONFIG_ID'] } : {}),
        },
      }
    : {}),
});

registerWidget(app, {
  pool,
  requireAuth: (req) => requireAuth(req as never),
  crmPhone: crmPhoneReader({
    pool,
    masterKey,
    requireAuth: (req) => requireAuth(req as never),
    pipedrive: {
      clientId: process.env['PIPEDRIVE_CLIENT_ID'] ?? '',
      clientSecret: process.env['PIPEDRIVE_CLIENT_SECRET'] ?? '',
      appUrl: (process.env['APP_URL'] ?? '').replace(/[/]+$/, ''),
      stateSecret: JWT_SECRET,
    },
  }),
});

registerAi(app, { pool, masterKey, requireAuth: (req) => requireAuth(req as never) });

const sms = registerSms(app, { pool, masterKey, requireAuth: (req) => requireAuth(req as never) });

/** Каналы, в которые кабинет отправляет записанное голосовое. */
const VOICE_CHANNELS: string[] = ['telegram_bot', 'telegram_user', 'whatsapp'];

const stt = registerStt(app, {
  pool,
  masterKey,
  requireAuth: (req) => requireAuth(req as never),
  storage,
  log: (level, msg, extra) => app.log[level](extra ?? {}, msg),
});

registerNovaPoshta(app, { pool, masterKey, requireAuth: (req) => requireAuth(req as never) });

const notify = registerNotify(app, {
  pool,
  connection: redis,
  masterKey,
  requireAuth: (req) => requireAuth(req as never),
  log: (level, msg, extra) => app.log.info(extra ?? {}, `${level}: ${msg}`),
});

registerWebchat(app, {
  pool,
  inboundQueue,
  storage,
  appUrl: (process.env['APP_URL'] ?? '').replace(/[/]+$/, '') || PUBLIC_URL,
  log: (level, msg, extra) => app.log.info(extra ?? {}, `${level}: ${msg}`),
});

/*
 * Окно поддержки в кабинете — на нашем же чате.
 *
 * Ключ по умолчанию тот же, что у чата на сайте: обращения клиентов и
 * вопросы с витрины приходят одним потоком к одним людям. Своя
 * переменная нужна на случай, когда поддержку захочется отделить от
 * продаж, — тогда достаточно другого канала, а не другого кода.
 */
registerSupport(app, {
  pool,
  requireAuth: (req) => requireAuth(req as never),
  siteKey: process.env['SUPPORT_SITE_KEY'] ?? process.env['WEBCHAT_SITE_KEY'] ?? '',
  secret: JWT_SECRET,
});

registerCustom(app, {
  pool,
  inboundQueue,
  log: (level, msg, extra) => app.log.info(extra ?? {}, `${level}: ${msg}`),
});


registerStatuses(app, {
  pool,
  requireAuth: (req) => requireAuth(req as never),
});

/* Звонки WhatsApp Business. Адрес Graph API подменяется только на
   адрес этой же машины: переменная нужна, чтобы прогнать звонок на
   подставном сервере, и не должна уметь увести токены клиентов на
   чужой хост, даже если её впишут по ошибке. */
const CALLS_GRAPH_ROOT = /^http:[/][/](127[.]0[.]0[.]1|localhost)(:[0-9]+)?$/.test(
  process.env['META_GRAPH_ROOT'] ?? '',
)
  ? (process.env['META_GRAPH_ROOT'] as string)
  : '';

registerDevices(app, { pool, requireAuth: (req) => requireAuth(req as never) });

/* Очередь оповещений разбирает воркер; отсюда в неё кладётся одно:
   «звонок принят или отклонён», чтобы карточка вызова ушла с телефонов. */
const callNotifyQueue = new Queue<NotifyJob>(QUEUE_NOTIFY, {
  connection: redis,
  defaultJobOptions: { attempts: 3, backoff: { type: 'exponential', delay: 5_000 }, removeOnComplete: 500, removeOnFail: 500 },
});

registerCalls(app, {
  pool,
  masterKey,
  requireAuth: (req) => requireAuth(req as never),
  redis,
  callEnded: (tenantId, payload, dedup) =>
    enqueueNotify(pool, callNotifyQueue, tenantId, 'message.new', payload, dedup),
  ...(CALLS_GRAPH_ROOT ? { graphRoot: CALLS_GRAPH_ROOT } : {}),
});

registerCallRecordings(app, {
  pool,
  redis,
  storage,
  crmQueue,
  requireAuth: (req) => requireAuth(req as never),
  log: (level, msg, extra) => app.log[level](extra ?? {}, msg),
});

registerAnalytics(app, {
  pool,
  requireAuth: (req) => requireAuth(req as never),
});

/** Отметка входа под клиентом из самого токена: кто вошёл, а не под кем. */
function impersonatedBy(req: { headers: Record<string, unknown> }): string | null {
  const header = req.headers['authorization'];
  if (typeof header !== 'string' || !header.startsWith('Bearer ')) return null;
  const payload = verifyJwt(header.slice(7));
  const imp = payload?.['imp'];
  return typeof imp === 'string' && imp ? imp : null;
}

registerAdmin(app, {
  pool,
  owner: (req) => platformOwnerOf(req as never),
  // Час, а не неделя: это визит к клиенту, а не вторая учётная запись.
  // Отметка imp остаётся в токене — по ней видно, чей это вход.
  impersonate: (tenantId, userId, actorEmail) =>
    signJwt({ sub: userId, tid: tenantId, imp: actorEmail }, 3600),
  mailRenewed: renewedLetter,
});

registerCrm(app, {
  pool,
  masterKey,
  requireAuth: (req) => requireAuth(req as never),
  hook: (tenantId, event, data) => {
    if (isHookEvent(event)) void hook(tenantId, event, data);
  },
  // Ключи приложения Pipedrive нужны только для панели в карточке.
  // Без них подключение по токену работает как прежде.
  pipedrive: {
    clientId: process.env['PIPEDRIVE_CLIENT_ID'] ?? '',
    clientSecret: process.env['PIPEDRIVE_CLIENT_SECRET'] ?? '',
    appUrl: (process.env['APP_URL'] ?? '').replace(/[/]+$/, ''),
    stateSecret: JWT_SECRET,
  },
  zoho: {
    clientId: process.env['ZOHO_CLIENT_ID'] ?? '',
    clientSecret: process.env['ZOHO_CLIENT_SECRET'] ?? '',
  },
  redis,
});

registerBitrix(app, {
  pool,
  masterKey,
  requireAuth: (req) => requireAuth(req as never),
  appUrl: (process.env['APP_URL'] ?? '').replace(/[/]+$/, '') || PUBLIC_URL,
  log: (level, msg, extra) => app.log.info(extra ?? {}, `${level}: ${msg}`),
  outboundQueue,
});

registerBitrixOrders(app, {
  pool,
  masterKey,
  requireAuth: (req) => requireAuth(req as never),
  log: (level, msg, extra) => app.log.info(extra ?? {}, `${level}: ${msg}`),
  hook: (tenantId, event, data) => {
    if (isHookEvent(event)) void hook(tenantId, event, data);
  },
});

registerDocs(app, (process.env['APP_URL'] ?? '').replace(/[/]+$/, ''));

registerZoho(app, {
  pool,
  masterKey,
  requireAuth: (req) => requireAuth(req as never),
  clientId: process.env['ZOHO_CLIENT_ID'] ?? '',
  clientSecret: process.env['ZOHO_CLIENT_SECRET'] ?? '',
  appUrl: (process.env['APP_URL'] ?? '').replace(/[/]+$/, ''),
  stateSecret: JWT_SECRET,
});

const SITE_HOSTS = (process.env['SITE_HOSTS'] ?? 'rozmovio.com,www.rozmovio.com')
  .split(',')
  .map((h) => h.trim().toLowerCase())
  .filter(Boolean);

/**
 * Домен, с которого продаём.
 *
 * Paddle разрешает открывать окно оплаты только с одобренных им
 * доменов, и субдомен одобряется отдельно от основного. Витрина
 * одобряется первой и всегда, поэтому оплату по умолчанию ведём
 * оттуда. Переменной можно указать другой адрес — или пустую строку,
 * и тогда окно откроется прямо в кабинете, как раньше.
 */
const PAY_URL =
  process.env['PAY_URL'] !== undefined
    ? process.env['PAY_URL'].replace(/[/]+$/, '')
    : payHost(SITE_HOSTS)
      ? `https://${payHost(SITE_HOSTS)}/pay`
      : '';

/**
 * Письмо «оплату отримано».
 *
 * Одно на оба пути оплаты — карту и счёт: два похожих письма о деньгах
 * выглядят как ошибка биллинга.
 */
function renewedLetter(tenantId: string, paidUntil: string): Promise<void> {
  return mailRenewed({
    pool,
    mailer: createMailer(process.env, (line) => app.log.info(line)),
    appUrl: (process.env['APP_URL'] ?? '').replace(/[/]+$/, ''),
    tenantId,
    paidUntil,
    log: (o, m) => app.log.warn(o as Record<string, unknown>, m),
  });
}

registerBilling(app, {
  pool,
  requireAuth: (req) => requireAuth(req as never),
  owner: (req) => platformOwnerOf(req as never),
  // Песочница по умолчанию: боевой режим включается осознанно, одной
  // переменной, а не тем, что кто-то забыл её задать.
  env: process.env['PADDLE_ENV'] === 'production' ? 'production' : 'sandbox',
  apiKey: process.env['PADDLE_API_KEY'] ?? '',
  webhookSecret: process.env['PADDLE_WEBHOOK_SECRET'] ?? '',
  clientToken: process.env['PADDLE_CLIENT_TOKEN'] ?? '',
  payUrl: PAY_URL,
  // Оповещение уходит в нашу же компанию: тем же путём, что и заявка с
  // сайта, — в группу поддержки и пушем. Место, куда мы смотрим, одно.
  announcePaid: (info) => notify.announceInvoicePaid(info),
  mailRenewed: renewedLetter,
});

registerPay(app, {
  env: process.env['PADDLE_ENV'] === 'production' ? 'production' : 'sandbox',
  clientToken: process.env['PADDLE_CLIENT_TOKEN'] ?? '',
  appUrl: (process.env['APP_URL'] ?? '').replace(/[/]+$/, ''),
  contactEmail: process.env['CONTACT_EMAIL'] ?? 'support@rozmovio.com',
});

registerLegal(app, {
  contactEmail: process.env['CONTACT_EMAIL'] ?? 'support@rozmovio.com',
  operator: process.env['LEGAL_OPERATOR'] ?? 'KL Systems',
  pool,
  appUrl: (process.env['APP_URL'] ?? '').replace(/[/]+$/, ''),
  metaAppSecret: process.env['META_APP_SECRET'] ?? '',
});

/**
 * Только https.
 *
 * Railway принимает и http, и https и сообщает протокол заголовком
 * x-forwarded-proto. Без этой проверки страница открывается по http,
 * и браузер пишет «Не защищено» — при живом и действительном
 * сертификате. Для сервиса, где вводят почту и код входа, такая
 * надпись дороже любой экономии на редиректе.
 *
 * Строгий транспорт (HSTS) на год говорит браузеру больше никогда
 * не ходить сюда по http: второй и последующие заходы не будут
 * тратить лишний запрос на перенаправление.
 *
 * Проверка здоровья приходит внутрь контейнера напрямую, без этого
 * заголовка, — её редирект не затрагивает.
 */
app.addHook('onRequest', async (req, reply) => {
  const proto = String(req.headers['x-forwarded-proto'] ?? '');
  if (proto === 'http') {
    const host = String(req.headers['host'] ?? '');
    if (host) return reply.code(301).redirect(`https://${host}${req.url}`);
  }
  if (proto === 'https') {
    reply.header('strict-transport-security', 'max-age=31536000; includeSubDomains');
  }
});

app.get('/health', async () => ({ status: 'ok' }));

/**
 * Инбокс. Отдаётся тем же процессом, что и API — отдельного фронтенда,
 * сборки и деплоя на этом этапе нет и не нужно.
 *
 * Страница не содержит секретов: токен вводит человек, он живёт
 * в sessionStorage вкладки и на сервер как часть страницы не попадает.
 */
/**
 * no-store здесь не перестраховка. Страница отдаётся под одним и тем же
 * адресом при каждом обновлении кода: имени файла с хэшем, как у сборщиков,
 * тут нет. Без этого заголовка браузер держит старую версию, а человек
 * видит ошибку, которую вы уже исправили, — и чинит несуществующее.
 */
const sendUi = async (_req: unknown, reply: FastifyReply) =>
  reply
    .type('text/html; charset=utf-8')
    .header('cache-control', 'no-store, must-revalidate')
    .send(INBOX_HTML);

registerLanding(app, {
  pool,
  mailer: createMailer(process.env, (line) => app.log.info(line)),
  // Запасной адрес — общий ящик поддержки, тот же, что и у остальных
  // страниц. Личный адрес в коде не живёт: он задаётся переменной LEADS_TO.
  notifyTo: process.env['LEADS_TO'] ?? process.env['CONTACT_EMAIL'] ?? 'support@rozmovio.com',
  webchatKey: process.env['WEBCHAT_SITE_KEY'] ?? '',
  log: (level, msg, extra) => app.log[level](extra ?? {}, msg),
  // Письмо о заявке уходило и раньше. Оповещение — это то же самое,
  // но там, где человек смотрит: в группе поддержки и пушем.
  onLead: (lead) => {
    void notify.announceLead(lead).catch((err: unknown) => {
      app.log.warn({ err }, 'Не удалось поставить оповещение о заявке');
    });
  },
});

/**
 * Что отдавать по корню — решает имя домена.
 *
 * rozmovio.com и www.rozmovio.com — промо-страница, app.rozmovio.com —
 * рабочее место. Один процесс на оба адреса намеренно: второй сервис
 * ради одной статической страницы означал бы второй деплой, второй
 * набор переменных и второе место, где оформление живёт своей жизнью.
 *
 * Список доменов промо задаётся переменной, а не зашит в код: на
 * проверочных стендах домены другие, и менять из-за этого код нельзя.
 */
/**
 * Адрес витрины — тот, что стоит в canonical и в карте сайта.
 *
 * Берётся из первого домена списка: страница отдаётся с нескольких
 * (rozmovio.com и www.rozmovio.com — уже два), а канонический адрес у
 * неё обязан быть один, иначе поисковик считает их разными страницами
 * с одинаковым содержимым и сам выбирает, какую показывать.
 */
const SITE_ORIGIN =
  'https://' + (SITE_HOSTS.find((h) => h.startsWith('www.')) ?? SITE_HOSTS[0] ?? 'www.rozmovio.com');

/** Та же страница, что по /promo: собирается один раз вместе с виджетом. */
const SITE_APP_URL = (process.env['APP_URL'] ?? '').replace(/[/]+$/, '');
const SITE_PAGE = landingPage(process.env['WEBCHAT_SITE_KEY'] ?? '', 'uk', SITE_ORIGIN, SITE_APP_URL);
const SITE_PAGE_EN = landingPage(process.env['WEBCHAT_SITE_KEY'] ?? '', 'en', SITE_ORIGIN, SITE_APP_URL);


function isSiteHost(req: { headers: Record<string, unknown> }): boolean {
  const host = String(req.headers['host'] ?? '').toLowerCase().split(':')[0] ?? '';
  return SITE_HOSTS.includes(host);
}

/**
 * У витрины один адрес — с www.
 *
 * Адрес без www и адрес с www отдают одну и ту же страницу, и для
 * поиска это две страницы с одинаковым текстом. Всё, что пришло на
 * другое имя витрины, уходит на основное вместе с путём: /en остаётся
 * /en, а не превращается в главную.
 *
 * Только чтение: вебхук оплаты и отправка формы приходят POST-ом, и
 * перенаправление потеряло бы их тело.
 */
const SITE_MAIN_HOST = SITE_ORIGIN.replace('https://', '');
app.addHook('onRequest', async (req, reply) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') return;
  const host = String(req.headers['host'] ?? '').toLowerCase().split(':')[0] ?? '';
  if (host !== SITE_MAIN_HOST && SITE_HOSTS.includes(host) && SITE_HOSTS.includes(SITE_MAIN_HOST)) {
    return reply.code(301).redirect(SITE_ORIGIN + req.url);
  }
});

/**
 * Кабинет открывается только на своём домене.
 *
 * Тот же сервер отвечает и за витрину, поэтому www…/app показывал
 * кабинет под чужим адресом: без сохранённого входа и вторым адресом
 * одной страницы для поиска. Теперь оттуда уводит на домен кабинета.
 */
const APP_ORIGIN = (process.env['APP_URL'] ?? '').replace(/[/]+$/, '');
function appElsewhere(req: { headers: Record<string, unknown> }): boolean {
  if (!/^https:[/][/][a-z0-9.-]+$/i.test(APP_ORIGIN)) return false;
  const host = String(req.headers['host'] ?? '').toLowerCase().split(':')[0] ?? '';
  return isSiteHost(req) && APP_ORIGIN.toLowerCase() !== 'https://' + host;
}

app.get('/', async (req, reply) => {
  if (isSiteHost(req as never)) {
    return reply
      .type('text/html; charset=utf-8')
      .header('cache-control', 'public, max-age=300')
      .send(SITE_PAGE);
  }
  return sendUi(req, reply);
});
app.get('/app', async (req, reply) => {
  if (appElsewhere(req as never)) {
    const q = req.url.indexOf('?');
    return reply.code(301).redirect(APP_ORIGIN + '/app' + (q >= 0 ? req.url.slice(q) : ''));
  }
  return sendUi(req, reply);
});

/**
 * Кабинет целиком внутри Zoho CRM — веб-вкладка в верхнем меню.
 *
 * Виджет в карточке показывает переписку с одним клиентом. Вкладка —
 * это всё рабочее место: список диалогов, ответы, карточка. Оператор,
 * который весь день сидит в Zoho, не держит рядом второе окно.
 *
 * Страница та же самая, что и по /app. Адрес отдельный по той же
 * причине, что и у панели Pipedrive: у рамки свой список разрешённых
 * родителей, и он должен стоять в ответе ровно этого адреса. Когда
 * основной кабинет закроется от показа в чужих рамках, вкладки в Zoho
 * продолжат работать — их адрес уже другой.
 */
app.get('/app/zoho', async (_req, reply: FastifyReply) =>
  reply
    .type('text/html; charset=utf-8')
    .header('content-security-policy', ZOHO_FRAME_ANCESTORS)
    .header('cache-control', 'no-store, must-revalidate')
    .send(INBOX_HTML),
);

/**
 * Английская страница живёт по своему адресу.
 *
 * Раньше оба языка делили один адрес и переключались скриптом: в
 * индекс попадал один из них — какой успел отрисоваться, — а второго
 * в поиске не существовало. Теперь у каждого свой адрес, canonical и
 * пара hreflang, и они ссылаются друг на друга.
 */
app.get('/en', async (req, reply) => {
  if (!isSiteHost(req as never)) return sendUi(req, reply);
  return reply
    .type('text/html; charset=utf-8')
    .header('cache-control', 'public, max-age=300')
    .send(SITE_PAGE_EN);
});

/**
 * robots.txt и карта сайта.
 *
 * На витрине — открыто и со ссылкой на карту. Запрета на /app там
 * больше нет: этот адрес теперь уводит на домен кабинета, и роботу
 * нужно дойти до него, чтобы это увидеть. На домене кабинета —
 * закрыто целиком: там за формой входа нет ни одной страницы, которую
 * имело бы смысл показать в поиске, а вот попасть туда роботом и
 * намолотить запросов к базе — вполне.
 */
/**
 * Страницы под отдельные запросы: у каждой темы свой адрес на двух
 * языках. Собираются один раз при старте, как и главная. На домене
 * кабинета этих адресов нет.
 */
for (const slug of TOPIC_SLUGS) {
  for (const lang of ['uk', 'en'] as const) {
    const page = topicPage(slug, lang, process.env['WEBCHAT_SITE_KEY'] ?? '', SITE_ORIGIN, SITE_APP_URL);
    app.get(topicPath(slug, lang), async (req, reply) => {
      if (!isSiteHost(req as never)) return reply.code(404).send({ error: 'not_found' });
      return reply
        .type('text/html; charset=utf-8')
        .header('cache-control', 'public, max-age=300')
        .send(page);
    });
  }
}

app.get('/robots.txt', async (req, reply) => {
  const site = isSiteHost(req as never);
  const body = site
    ? ['User-agent: *', 'Allow: /', '', `Sitemap: ${SITE_ORIGIN}/sitemap.xml`, ''].join('\n')
    : ['User-agent: *', 'Disallow: /', ''].join('\n');
  return reply
    .type('text/plain; charset=utf-8')
    .header('cache-control', 'public, max-age=3600')
    .send(body);
});

app.get('/sitemap.xml', async (req, reply) => {
  if (!isSiteHost(req as never)) return reply.code(404).send({ error: 'not_found' });
  const page = (loc: string, uk: string, en: string) =>
    `  <url>\n    <loc>${loc}</loc>\n` +
    `    <xhtml:link rel="alternate" hreflang="uk" href="${uk}"/>\n` +
    `    <xhtml:link rel="alternate" hreflang="en" href="${en}"/>\n` +
    `    <changefreq>weekly</changefreq>\n  </url>`;
  const uk = `${SITE_ORIGIN}/`;
  const en = `${SITE_ORIGIN}/en`;
  const body =
    '<?xml version="1.0" encoding="UTF-8"?>\n' +
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" ' +
    'xmlns:xhtml="http://www.w3.org/1999/xhtml">\n' +
    [
      page(uk, uk, en),
      page(en, uk, en),
      ...TOPIC_SLUGS.flatMap((slug) => {
        const u = SITE_ORIGIN + topicPath(slug, 'uk');
        const e = SITE_ORIGIN + topicPath(slug, 'en');
        return [page(u, u, e), page(e, u, e)];
      }),
    ].join('\n') + '\n</urlset>\n';
  return reply
    .type('application/xml; charset=utf-8')
    .header('cache-control', 'public, max-age=3600')
    .send(body);
});

// Браузер всегда просит favicon. Без этой строки в консоли висит 404,
// который потом маскирует настоящие ошибки при отладке.
app.get('/favicon.ico', async (_req, reply) => reply.redirect('/favicon.svg'));
app.get('/favicon.svg', async (_req, reply) =>
  reply.type('image/svg+xml').header('cache-control', 'public, max-age=86400').send(APP_ICON_SVG),
);

/**
 * Значок на домашнем экране и манифест приложения.
 *
 * Инбокс открывают с телефона, и браузерная вкладка для сменной работы
 * неудобна: адресная строка съедает высоту, жест «назад» уводит с
 * сайта. Добавленный на домашний экран, он открывается как приложение —
 * без адресной строки и с собственным значком.
 *
 * iOS не понимает SVG в apple-touch-icon, поэтому PNG. Оба размера
 * отдаются из кода: тома со статикой у контейнера нет.
 */
const png = (reply: FastifyReply, body: Buffer) =>
  reply.type('image/png').header('cache-control', 'public, max-age=604800').send(body);

app.get('/icon-180.png', async (_req, reply) => png(reply, APP_ICON_180));
app.get('/icon-192.png', async (_req, reply) => png(reply, APP_ICON_192));
app.get('/icon-512.png', async (_req, reply) => png(reply, APP_ICON_512));
app.get('/apple-touch-icon.png', async (_req, reply) => png(reply, APP_ICON_180));
app.get('/apple-touch-icon-precomposed.png', async (_req, reply) => png(reply, APP_ICON_180));

// Картинка для карточки ссылки: её тянут мессенджеры и соцсети по
// og:image, а не браузер, поэтому размер и адрес постоянны.
app.get('/og.png', async (_req, reply) => png(reply, OG_IMAGE));

app.get('/manifest.webmanifest', async (_req, reply) =>
  reply
    .type('application/manifest+json; charset=utf-8')
    .header('cache-control', 'public, max-age=3600')
    .send({
      name: process.env['APP_NAME'] ?? 'Rozmovio',
      short_name: 'Rozmovio',
      description: 'Месенджери клієнтів в одному вікні',
      start_url: '/app',
      scope: '/',
      display: 'standalone',
      orientation: 'portrait-primary',
      background_color: '#0E1530',
      theme_color: '#0E1530',
      lang: 'uk',
      icons: [
        { src: '/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
        { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
        { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
      ],
    }),
);

/**
 * Выдача сессии виджету Zoho CRM.
 *
 * ⚠️ Это самое важное место в системе с точки зрения безопасности.
 *
 * Запрос приходит НЕ из браузера, а от Deluge-функции расширения, которая
 * выполняется на серверах Zoho. Только там доступен crmAPIRequest.user_info —
 * единственный источник личности пользователя, который нельзя подделать
 * из браузера.
 *
 * ZOHO.CRM.CONFIG.getCurrentUser() на бэкенде доверять НЕЛЬЗЯ: это JavaScript
 * в iframe, и подставить чужой userId — вопрос пяти секунд в DevTools.
 * Это дыра №1 в интеграциях такого рода.
 *
 * Deluge-функция обязана сама проверить, что auth_type == "oauth":
 * при вызове по API-ключу Zoho подставляет в user_info данные СУПЕР-АДМИНА,
 * а не вызывающего пользователя.
 */
app.post('/zoho/session', async (req, reply) => {
  const body = req.body as { payload?: string; sig?: string };

  if (!body?.payload || !body?.sig) {
    return reply.code(400).send({ error: 'bad_request' });
  }

  let parsed: { zuid?: string; org?: string; email?: string; ts?: number; nonce?: string };
  try {
    parsed = JSON.parse(body.payload);
  } catch {
    return reply.code(400).send({ error: 'bad_payload' });
  }

  const verdict = verifyZohoWidgetSignature(
    body.payload,
    body.sig,
    ZOHO_WIDGET_SHARED_SECRET,
    { timestamp: parsed.ts, maxSkewSeconds: 300 },
  );

  if (!verdict.ok) {
    app.log.warn({ ip: req.ip, reason: verdict.reason }, 'Отклонён запрос сессии виджета Zoho');
    return reply.code(401).send({ error: 'unauthorized' });
  }

  if (!parsed.zuid || !parsed.org) {
    return reply.code(400).send({ error: 'incomplete_user_info' });
  }

  // Находим установку по org id Zoho. Читаем таблицу маршрутизации:
  // тенант ещё неизвестен, а zoho_installations под RLS.
  const found = await withSystem(pool, 'маршрутизация по org id Zoho', async (db) => {
    const { rows } = await db.query<{ tenant_id: string }>(
      `SELECT tenant_id FROM zoho_org_routes WHERE zgid = $1 AND status = 'active' LIMIT 1`,
      [parsed.org],
    );
    return rows[0] ?? null;
  });

  if (!found) {
    return reply.code(404).send({ error: 'installation_not_found' });
  }

  const user = await withTenant(pool, found.tenant_id, async (db) => {
    const { rows } = await db.query<{ id: string; role: string }>(
      `SELECT id, role FROM users WHERE tenant_id = $1 AND zoho_zuid = $2 AND is_active LIMIT 1`,
      [found.tenant_id, parsed.zuid],
    );
    return rows[0] ?? null;
  });

  if (!user) {
    return reply.code(403).send({ error: 'user_not_provisioned' });
  }

  const token = signJwt({ sub: user.id, tid: found.tenant_id, role: user.role, src: 'zoho' }, 900);
  return { token, expiresIn: 900 };
});

/**
 * Подключение Telegram-бота.
 *
 * Токен шифруется ключом тенанта до записи в БД и никогда не логируется
 * целиком — только последние 4 символа, чтобы можно было понять, тот ли это
 * бот, не раскрывая сам токен.
 */
app.post('/channels/telegram', async (req, reply) => {
  const auth = requireAuth(req as never);
  if (!auth) return reply.code(401).send({ error: 'unauthorized' });

  const body = req.body as { botToken?: string; displayName?: string };
  if (!body?.botToken || !/^\d+:[A-Za-z0-9_-]{30,}$/.test(body.botToken)) {
    return reply.code(400).send({ error: 'invalid_bot_token' });
  }

  // Проверяем токен у Telegram и заодно получаем данные бота.
  const meRes = await fetch(`${TELEGRAM_API_ROOT}/bot${body.botToken}/getMe`);
  const me = (await meRes.json()) as { ok: boolean; result?: { id: number; username?: string } };

  if (!me.ok || !me.result) {
    return reply.code(400).send({ error: 'telegram_rejected_token' });
  }

  const externalId = String(me.result.id);

  // Подключение должно быть ИДЕМПОТЕНТНЫМ.
  //
  // Раньше здесь был простой INSERT, и это ломалось так: канал записывался,
  // затем падал setWebhook, ручка возвращала ошибку — а строка оставалась.
  // Повторная попытка упиралась в UNIQUE (type, external_id), и подключить
  // канал становилось невозможно вообще. Пользователь видел «duplicate key»
  // и не мог ничего сделать.
  //
  // Отдельно важно, ЧЕЙ это канал. UNIQUE здесь глобальный: один бот
  // принадлежит ровно одному тенанту. Если номер уже занят другим клиентом —
  // это не ошибка базы, а попытка перехвата чужого канала, и отвечать надо
  // осмысленно, а не 500-й.
  const owner = await withSystem(pool, 'проверка владельца канала', async (db) => {
    const { rows } = await db.query<{ channel_id: string; tenant_id: string }>(
      `SELECT channel_id, tenant_id FROM channel_routes
        WHERE channel_type = 'telegram_bot' AND external_id = $1 LIMIT 1`,
      [externalId],
    );
    return rows[0] ?? null;
  });

  if (owner && owner.tenant_id !== auth.tenantId) {
    app.log.warn(
      { externalId, requestedBy: auth.tenantId },
      'Попытка подключить бота, уже привязанного к другому тенанту',
    );
    return reply.code(409).send({
      error: 'channel_belongs_to_another_tenant',
      detail: 'Цей бот уже підключений в іншому акаунті. Відключіть його там або візьміть іншого бота.',
    });
  }

  const channelId = owner?.channel_id ?? randomUUID();

  await withTenant(pool, auth.tenantId, async (db) => {
    await db.query(
      `INSERT INTO channels (id, tenant_id, type, display_name, external_id, credentials_enc, meta, status)
       VALUES ($1, $2, 'telegram_bot', $3, $4, $5, $6, 'active')
       ON CONFLICT (type, external_id) DO UPDATE
         SET display_name    = EXCLUDED.display_name,
             credentials_enc = EXCLUDED.credentials_enc,
             meta            = EXCLUDED.meta,
             status          = 'active',
             last_error      = NULL`,
      [
        channelId,
        auth.tenantId,
        body.displayName ?? me.result!.username ?? 'Telegram',
        externalId,
        encryptJson(masterKey, auth.tenantId, { botToken: body.botToken }),
        JSON.stringify({ username: me.result!.username }),
      ],
    );
  });

  // Два режима приёма сообщений, и выбирается он наличием публичного адреса.
  //
  //   PUBLIC_URL задан  → вебхук: Telegram стучится к нам снаружи.
  //   PUBLIC_URL пуст   → polling: сервис poller сам опрашивает Telegram.
  //
  // Второй режим нужен на машине разработчика, где публичного адреса нет,
  // а туннель не везде поднимается — его режут корпоративные сети,
  // антивирусы и часть провайдеров. Для воркеров и базы разницы никакой:
  // апдейты попадают в одну и ту же очередь.
  if (!PUBLIC_URL) {
    // Вебхук и polling взаимоисключающи: при активном вебхуке getUpdates
    // вернёт 409 Conflict. Снимаем оставшийся с прошлых запусков.
    await fetch(`${TELEGRAM_API_ROOT}/bot${body.botToken}/deleteWebhook`, { method: 'POST' })
      .catch(() => undefined);

    app.log.info(
      { channelId, bot: me.result.username, token: maskSecret(body.botToken) },
      'Telegram-канал подключён в режиме polling (PUBLIC_URL не задан)',
    );
    return { channelId, username: me.result.username, mode: 'polling' as const };
  }

  // Регистрируем вебхук. secret_token — единственная встроенная
  // аутентификация вебхука Telegram, без него любой может слать вам апдейты.
  const webhookUrl = `${PUBLIC_URL}/webhooks/telegram/${channelId}`;
  const hookRes = await fetch(`${TELEGRAM_API_ROOT}/bot${body.botToken}/setWebhook`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      url: webhookUrl,
      secret_token: TELEGRAM_WEBHOOK_SECRET,
      max_connections: 40,
      allowed_updates: [
        'message',
        'edited_message',
        'message_reaction',
        'business_connection',
        'business_message',
        'edited_business_message',
        'deleted_business_messages',
      ],
      drop_pending_updates: true,
    }),
  });
  const hook = (await hookRes.json()) as { ok: boolean; description?: string };

  app.log.info(
    { channelId, bot: me.result.username, token: maskSecret(body.botToken), webhookOk: hook.ok },
    'Telegram-канал подключён',
  );

  if (!hook.ok) {
    await withTenant(pool, auth.tenantId, async (db) => {
      await db.query(
        `UPDATE channels SET status = 'degraded', last_error = $2 WHERE id = $1`,
        [channelId, JSON.stringify({ setWebhook: hook.description })],
      );
    });
    return reply.code(502).send({ error: 'webhook_registration_failed', detail: hook.description });
  }

  return { channelId, username: me.result.username, webhookUrl, mode: 'webhook' as const };
});

/** Список диалогов. Изоляция обеспечивается RLS, а не этим запросом. */
/** Лента одного диалога. */
app.get<{ Params: { id: string } }>('/conversations/:id/messages', async (req, reply) => {
  const auth = requireAuth(req as never);
  if (!auth) return reply.code(401).send({ error: 'unauthorized' });

  /*
   * Кто читал переписку — главный вопрос анкеты безопасности, и
   * отвечает на него эта строка. Раз в полчаса на человека и диалог:
   * лента обновляется сама, и без этого в журнале было бы по строке
   * каждые три секунды на каждую открытую вкладку.
   */
  audit.note(
    req as never,
    { action: 'conversation.read', resourceType: 'conversation', resourceId: req.params.id },
    `conv:${req.params.id}`,
  );

  const rows = await withTenant(pool, auth.tenantId, async (db) => {
    // Фильтра по tenant_id здесь намеренно нет: его ставит RLS.
    // Чужой conversationId просто вернёт пустой список, а не чужую переписку.
    const { rows } = await db.query(
      // Цитата подтягивается тем же запросом. Отдельный поход за
      // каждым процитированным сообщением превратил бы открытие диалога
      // в двадцать запросов вместо одного.
      //
      // Двести последних, а не двести первых. Лимит здесь обязателен:
      // переписка живёт годами, и отдавать её целиком при каждом опросе
      // нельзя. Но отрезать его надо с начала разговора, а не с конца:
      // `ORDER BY sent_at ASC LIMIT 200` оставляет двести самых старых
      // сообщений и молча выбрасывает всё новое. В списке чатов при
      // этом видно свежую строку — она читается из conversations, —
      // а в самом окне разговор стоит на двухсотом сообщении навсегда.
      //
      // Поэтому берём хвост по убыванию во вложенном запросе и
      // разворачиваем обратно: лента всегда рисуется от старых к новым.
      // id в сортировке — не украшение: у сообщений, пришедших одной
      // пачкой, время совпадает до миллисекунды, и без него порядок
      // между ними каждый раз новый, а лента перерисовывается на
      // каждом опросе впустую.
      `SELECT * FROM (
         SELECT m.id, m.direction, m.sender_type, m.content, m.status, m.kind,
                m.sent_at, m.failure, m.reactions, m.external_id,
                -- Запись разговора у отметки о звонке: есть ли она и
                -- лежит ли у нас или уже только в CRM.
                CASE WHEN m.kind = 'call' THEN (
                  SELECT jsonb_build_object('id', r.id, 'here', r.storage_key IS NOT NULL,
                                            'crm', r.crm_status, 'crmKind', r.crm_kind)
                    FROM call_recordings r
                   WHERE r.call_id = m.external_id LIMIT 1
                ) END              AS recording,
                u.full_name         AS author_name,
                q.id                AS reply_to_id,
                q.content->>'text'  AS reply_to_text,
                q.direction         AS reply_to_direction
           FROM messages m
           JOIN conversations c ON c.id = m.conversation_id
           LEFT JOIN users u ON u.id = m.sender_user_id
           LEFT JOIN messages q
                  ON q.channel_id  = m.channel_id
                 AND q.external_id = m.content->>'replyToExternalId'
          WHERE m.conversation_id = $1
            AND ${channelScope('c.channel_id', '$2')}
          ORDER BY m.sent_at DESC, m.id DESC
          LIMIT 200
       ) tail
       ORDER BY sent_at ASC, id ASC`,
      [req.params.id, auth.userId],
    );
    return rows;
  });

  /*
   * Пост, под которым идёт разговор.
   *
   * Берётся из того, что уже прочитано, а не отдельным запросом в базу
   * наугад: если в ленте нет ни одного комментария, то и поста быть не
   * может, и лишнего обращения тоже.
   *
   * Диалог ведётся под одним постом, но берём последний упомянутый, а
   * не первый: ветка живёт долго, и если пост всё-таки сменился, шапка
   * должна говорить про то, на что отвечают сейчас.
   */
  const postId = [...rows]
    .reverse()
    .map((r) => (r as { content?: { comment?: { postId?: string } } }).content?.comment?.postId)
    .find((p): p is string => !!p);

  const post = postId
    ? await withTenant(pool, auth.tenantId, async (db) => {
        const { rows: found } = await db.query(
          `SELECT p.post_id AS "postId", p.text, p.permalink, p.picture, p.posted_at AS "postedAt"
             FROM social_posts p
             JOIN conversations c ON c.id = $1 AND c.channel_id = p.channel_id
            WHERE p.post_id = $2
            LIMIT 1`,
          [req.params.id, postId],
        );
        return found[0] ?? null;
      })
    : null;

  /* SMS с неизвестной судьбой в открытой ленте — повод спросить
     TurboSMS. Ответа не ждём: новый статус придёт со следующим опросом. */
  if (rows.some((r) => {
    const m = r as { kind?: string; status?: string };
    return m.kind === 'sms' && (m.status === 'sent' || m.status === 'pending');
  })) {
    sms.refresh(auth.tenantId, req.params.id);
  }

  /* Входящее голосовое без текста в открытой ленте — повод его
     расшифровать. Ответа тоже не ждём: текст приедет со следующим
     опросом. Проверка здесь, по уже прочитанным строкам, чтобы обычный
     разговор без голосовых не стоил ни одного лишнего запроса. */
  if (rows.some((r) => {
    const m = r as {
      direction?: string;
      content?: { attachments?: Array<{ type?: string; storageKey?: string; transcript?: string; sttError?: string }> };
    };
    return m.direction === 'in' && (m.content?.attachments ?? []).some(
      (a) => (a.type === 'voice' || a.type === 'audio') && a.storageKey && a.transcript === undefined && !a.sttError,
    );
  })) {
    stt.auto(auth.tenantId, req.params.id);
  }

  return post ? { messages: rows, post } : { messages: rows };
});

/**
 * Написать первым.
 *
 * Ручка только заводит диалог: контакт, связь с каналом и сама
 * переписка. Отправка идёт обычным путём — той же ручкой, тем же
 * воркером, с теми же проверками окна. Своего пути отправки здесь нет
 * намеренно: второй путь означал бы вторую проверку окна, и однажды
 * они разъедутся.
 *
 * Поэтому у WhatsApp Business ничего дополнительно запрещать не
 * приходится. Окно у заведённого нами диалога пустое, а пустое окно
 * типа standard — это «закрыто»: обычная проверка отправки сама
 * пропустит только шаблон.
 */
app.post<{ Body: { channelId?: string; phone?: string; name?: string } }>(
  '/conversations',
  async (req, reply) => {
    const auth = requireAuth(req as never);
    if (!auth) return reply.code(401).send({ error: 'unauthorized' });

    const channelId = String(req.body?.channelId ?? '');
    /* В одном поле приходит номер или имя пользователя Telegram:
       человек вставляет то, что у него есть. Что из двух это было,
       видно по самому значению — номер с буквы не начинается. */
    const rawTo = String(req.body?.phone ?? '');
    const nick = telegramUsername(rawTo);
    const phone = nick ? null : normalizePhone(rawTo);
    const name = String(req.body?.name ?? '').trim().slice(0, 120);
    if (!channelId) return reply.code(400).send({ error: 'channel_required' });
    if (!phone && !nick) {
      return reply.code(400).send({ error: /[a-zа-яіїєґ@]/i.test(rawTo) ? 'bad_username' : 'bad_phone' });
    }

    const out = await withTenant(pool, auth.tenantId, async (db) => {
      // Канал из чужого среза не годится: оператору, которому отдали
      // один канал, «написать первым» из остальных нельзя ровно так
      // же, как нельзя в них отвечать.
      const { rows: chans } = await db.query<{ type: string; status: string }>(
        `SELECT type, status FROM channels
          WHERE id = $1 AND ${channelScope('id', '$2')} LIMIT 1`,
        [channelId, auth.userId],
      );
      const ch = chans[0];
      if (!ch) return { error: 'channel_not_found' as const };
      if (!canStartChat(ch.type)) return { error: 'channel_cannot_start' as const };
      if (ch.status !== 'active') return { error: 'channel_inactive' as const };
      // По имени пользователя находит только Telegram: у WhatsApp адрес — номер.
      if (nick && ch.type !== 'telegram_user') return { error: 'username_not_supported' as const };

      const peerId = nick ? outreachUsernamePeerId(nick) : outreachPeerId(ch.type, phone as string);

      /*
       * Тот же человек, а не второй такой же. Ищем по связи с каналом:
       * номер в contacts бывает записан по-разному, а связь — это ровно
       * то, по чему потом находит входящее сообщение.
       */
      /*
       * С именем пользователя ищем ещё и среди тех, кто уже писал нам
       * сам: у них адрес давно раскрыт, а имя лежит в профиле. Иначе
       * знакомому человеку завели бы второй разговор.
       */
      const { rows: known } = await db.query<{ contact_id: string }>(
        `SELECT contact_id FROM contact_identities
          WHERE channel_type = $1
            AND (external_id = $2 OR ($3::text IS NOT NULL AND lower(raw_profile->>'username') = $3))
          ORDER BY (external_id = $2) LIMIT 1`,
        [ch.type, peerId, nick],
      );

      let contactId = known[0]?.contact_id ?? null;
      if (!contactId) {
        const { rows: made } = await db.query<{ id: string }>(
          `INSERT INTO contacts (tenant_id, display_name, phone_e164)
           VALUES ($1, $2, $3) RETURNING id`,
          [auth.tenantId, name || (nick ? `@${nick}` : phone), phone],
        );
        contactId = made[0]!.id;
        const { rows: linked } = await db.query<{ contact_id: string }>(
          `INSERT INTO contact_identities (tenant_id, contact_id, channel_type, external_id, raw_profile)
           VALUES ($1, $2, $3, $4, $5)
           ON CONFLICT (tenant_id, channel_type, external_id) DO UPDATE
             SET raw_profile = contact_identities.raw_profile
           RETURNING contact_id`,
          [auth.tenantId, contactId, ch.type, peerId, JSON.stringify(nick ? { username: nick } : { phone })],
        );
        contactId = linked[0]!.contact_id;
      }

      const win = outreachWindow(ch.type);
      const { rows: conv } = await db.query<{ id: string; created: boolean }>(
        `INSERT INTO conversations
           (tenant_id, channel_id, contact_id, status, window_type, window_expires_at, last_message_at)
         VALUES ($1, $2, $3, 'open', $4, NULL, now())
         ON CONFLICT (tenant_id, channel_id, contact_id) DO UPDATE
           SET status = CASE WHEN conversations.status = 'resolved' THEN 'open'
                             ELSE conversations.status END
         RETURNING id, (xmax = 0) AS created`,
        [auth.tenantId, channelId, contactId, win.type],
      );

      return { id: conv[0]!.id, created: conv[0]!.created, template: startsWithTemplate(ch.type) };
    });

    if ('error' in out) {
      return reply.code(out.error === 'channel_not_found' ? 404 : 400).send({ error: out.error });
    }
    return out;
  },
);

/**
 * Заметка для команды.
 *
 * Отдельная ручка, а не признак у отправки сообщения. Причина не в
 * красоте: путь отправки кладёт сообщение в очередь и отдаёт его
 * каналу, и любая ошибка в одном условии внутри него означает заметку,
 * улетевшую клиенту. Здесь очереди нет вовсе — запись ложится в ленту
 * и на этом всё, и «случайно уйти» ей физически нечем.
 *
 * Стоит в ленте по времени, а не отдельным списком: «обіцяв знижку»
 * имеет смысл ровно между тем сообщением, после которого обещали, и
 * тем, которое пришло следом.
 */
app.post<{ Params: { id: string }; Body: { text?: string } }>(
  '/conversations/:id/notes',
  async (req, reply) => {
    const auth = requireAuth(req as never);
    if (!auth) return reply.code(401).send({ error: 'unauthorized' });

    const text = (req.body?.text ?? '').trim();
    if (!text) return reply.code(400).send({ error: 'empty_text' });
    if (text.length > 4096) return reply.code(400).send({ error: 'text_too_long', limit: 4096 });

    const row = await withTenant(pool, auth.tenantId, async (db) => {
      // channel_id берём из самого диалога: заметка живёт в его ленте,
      // и свой канал ей неоткуда взять, кроме как оттуда.
      const { rows } = await db.query<{ id: string }>(
        `INSERT INTO messages
           (tenant_id, conversation_id, channel_id, direction, sender_type,
            sender_user_id, content, status, kind)
         SELECT c.tenant_id, c.id, c.channel_id, 'out', 'agent', $2,
                jsonb_build_object('text', $3::text), 'note', 'note'
           FROM conversations c
          WHERE c.id = $1
            AND ${channelScope('c.channel_id', '$2')}
         RETURNING id`,
        [req.params.id, auth.userId, text],
      );
      return rows[0] ?? null;
    });

    if (!row) return reply.code(404).send({ error: 'conversation_not_found' });
    return { id: row.id };
  },
);

/**
 * Отметка о звонке.
 *
 * Голос мы не несём: ни Baileys, ни GramJS не дают звонить так, чтобы
 * это можно было поставить людям в рабочий сервис, — и строить ради
 * этого медиасервер значит месяцы работы ради кнопки. Оператор звонит
 * тем, чем звонил всегда: кнопка в шапке открывает набор номера на его
 * устройстве.
 *
 * А вот след звонка — наш. Без него тот, кто возьмёт диалог следующим,
 * видит вопрос клиента без ответа и спрашивает то же самое второй раз,
 * а в отчёте половина работы смены не существует.
 *
 * Поэтому отметка стоит в ленте по времени и ничем не отличается от
 * заметки по части безопасности: kind у неё свой, в очередь отправки
 * её никто не кладёт, и «случайно уйти клиенту» ей физически нечем.
 */
const CALL_RESULTS = ['answered', 'no_answer', 'declined'] as const;
type CallResult = (typeof CALL_RESULTS)[number];

app.post<{
  Params: { id: string };
  Body: { result?: string; direction?: string; seconds?: number; text?: string };
}>('/conversations/:id/calls', async (req, reply) => {
  const auth = requireAuth(req as never);
  if (!auth) return reply.code(401).send({ error: 'unauthorized' });

  const result = String(req.body?.result ?? '') as CallResult;
  if (!CALL_RESULTS.includes(result)) return reply.code(400).send({ error: 'bad_result' });

  // Звонит обычно оператор, но клиент перезванивает — и это тот же
  // факт, записанный с другой стороны.
  const direction = req.body?.direction === 'in' ? 'in' : 'out';

  /* Длительность — число секунд, а не строка «2 хв»: по строке не
     посчитать ни среднего разговора, ни времени смены. Верхняя
     граница в четыре часа не от недоверия, а потому, что всё
     большее — забытая открытой вкладка, а не разговор. */
  const raw = req.body?.seconds;
  const seconds =
    typeof raw === 'number' && Number.isFinite(raw) && raw > 0
      ? Math.min(Math.floor(raw), 4 * 60 * 60)
      : null;

  const text = (req.body?.text ?? '').trim().slice(0, 2048);

  const row = await withTenant(pool, auth.tenantId, async (db) => {
    const { rows } = await db.query<{ id: string }>(
      `INSERT INTO messages
         (tenant_id, conversation_id, channel_id, direction, sender_type,
          sender_user_id, content, status, kind)
       -- status = note, как у заметки: это не её вид, а единственное
       -- значение, означающее «доставлять нечего». Второе такое же
       -- пришлось бы помнить каждой будущей проверке.
       SELECT c.tenant_id, c.id, c.channel_id, $4, 'agent', $2,
              jsonb_build_object('result', $3::text, 'seconds', $5::int, 'text', $6::text),
              'note', 'call'
         FROM conversations c
        WHERE c.id = $1
          AND ${channelScope('c.channel_id', '$2')}
       RETURNING id`,
      [req.params.id, auth.userId, result, direction, seconds, text || null],
    );
    return rows[0] ?? null;
  });

  if (!row) return reply.code(404).send({ error: 'conversation_not_found' });
  return { id: row.id };
});

/**
 * Выгрузка данных — отметка от кабинета.
 *
 * Таблицы в отчётах собираются в браузере из того, что он уже
 * получил: отдельной ручки «скачать» у нас нет, и перехватить
 * выгрузку на сервере негде. Поэтому отмечает её сам кабинет, когда
 * человек нажимает кнопку.
 *
 * Чего эта запись НЕ делает, надо сказать прямо: она не мешает
 * выгрузить данные молча. К моменту нажатия они уже в браузере, и тот,
 * кто захочет скрыть выгрузку, просто не пошлёт этот запрос. Строка
 * отвечает на вопрос «кто и что выгружал» про обычную работу обычных
 * людей — а на вопрос «мог ли кто-то унести данные незаметно»
 * отвечает отметка о чтении, которая ставится на сервере и обойти её
 * нечем.
 */
app.post<{ Body: { what?: string; rows?: number } }>('/audit/export', async (req, reply) => {
  const auth = requireAuth(req as never);
  if (!auth) return reply.code(401).send({ error: 'unauthorized' });

  const what = String(req.body?.what ?? '').slice(0, 80) || 'csv';
  const count = Number(req.body?.rows);
  audit.note(req as never, {
    action: 'data.export',
    resourceType: 'report',
    resourceId: what,
    metadata: { rows: Number.isFinite(count) && count >= 0 ? Math.floor(count) : null },
  });
  return { ok: true };
});

/**
 * Аватар контакта.
 *
 * Отдаётся тем же способом, что и вложения: через RLS, без явной
 * проверки тенанта в коде. Чужой идентификатор просто не найдётся.
 *
 * Заголовок кэша здесь длинный намеренно. Аватар меняется раз в год,
 * а список диалогов перерисовывается постоянно — без кэша браузер
 * дёргал бы по запросу на каждого собеседника при каждом обновлении.
 */
app.get<{ Params: { contactId: string } }>('/avatars/:contactId', async (req, reply) => {
  const auth = requireAuth(req as never);
  if (!auth) return reply.code(401).send({ error: 'unauthorized' });

  const contactId = req.params.contactId;

  const stored = await withTenant(pool, auth.tenantId, async (db) => {
    const { rows } = await db.query<{ avatar_url: string | null }>(
      `SELECT avatar_url FROM contacts WHERE id = $1`,
      [contactId],
    );
    return rows[0]?.avatar_url ?? null;
  });

  let key = stored;
  let file = key ? await storage.get(key) : null;

  /**
   * Починка потерянной связи.
   *
   * Картинка и запись о ней пишутся в разных местах: файл кладёт тот,
   * кто его скачал (воркер или служба сессий), а ссылку в контакте
   * проставляет обработчик сообщения. Между этими двумя шагами сервис
   * может перезапуститься, задача — не дойти, сообщение — оказаться
   * дубликатом. Тогда файл в хранилище есть, а контакт про него не знает,
   * и в списке вместо лица остаются инициалы. Снаружи это выглядит как
   * «аватарки не работают», хотя всё скачано и лежит.
   *
   * Поэтому при отсутствии ссылки пробуем известные способы, которыми
   * ключ мог быть составлен, и, если файл нашёлся, связь восстанавливаем.
   * Дальше он отдаётся из ссылки, без перебора.
   */
  if (!file) {
    const candidates = await withTenant(pool, auth.tenantId, async (db) => {
      const { rows } = await db.query<{ channel_id: string; external_id: string }>(
        `SELECT ch.id AS channel_id, ci.external_id
           FROM contact_identities ci
           JOIN channels ch ON ch.type = ci.channel_type
          WHERE ci.contact_id = $1 AND ci.channel_type = 'telegram_user'`,
        [contactId],
      );
      return rows;
    });

    const keys = [
      avatarKey(auth.tenantId, contactId),
      ...candidates.map((c) => `${auth.tenantId}/avatars/tgu-${c.channel_id}-${c.external_id}`),
    ].filter((k) => k !== stored);

    for (const candidate of keys) {
      const found = await storage.get(candidate);
      if (!found) continue;
      key = candidate;
      file = found;
      await withTenant(pool, auth.tenantId, async (db) => {
        await db.query(`UPDATE contacts SET avatar_url = $2 WHERE id = $1`, [contactId, candidate]);
      });
      app.log.info({ contactId, key: candidate }, 'Аватар нашёлся в хранилище, связь восстановлена');
      break;
    }
  }

  /*
   * Лица нет — это ответ, а не ошибка.
   *
   * 404 здесь честнее по букве, но у половины контактов аватарки нет
   * вовсе, и на каждой загрузке кабинета консоль заполнялась красными
   * строками — на фоне которых настоящую ошибку никто не заметит.
   * 204 говорит то же самое («нечего отдавать»), но без красного.
   *
   * Короткий кэш — чтобы не повторять перебор хранилища: он делается
   * ровно для восстановления потерянной связи и стоит нескольких
   * обращений к диску. Пять минут — компромисс: появившийся аватар
   * подхватится сам, а при листании кабинета перебора не будет.
   */
  if (!file) {
    return reply.code(204).header('cache-control', 'private, max-age=300').send();
  }

  /* Лицо приходит из канала вместе с типом, который назначил не мы.
     Что не картинка — то скачивается, а не открывается страницей. */
  const head = mediaHeaders(file.contentType, 'avatar');
  return reply
    .type(head.type)
    .header('cache-control', 'private, max-age=86400')
    .header('content-disposition', head.disposition)
    .header('x-content-type-options', 'nosniff')
    .send(file.body);
});

/**
 * Отвязать контакт от CRM.
 *
 * Связь одна на контакт, и она липкая: заведённая карточка больше не
 * перезаводится — иначе каждое сообщение плодило бы дубли. Но CRM
 * меняют: подключили другую, а все прежние клиенты так и ссылаются на
 * старую и в новой не появятся никогда.
 *
 * Карточку в самой CRM не трогаем: она там могла обрасти историей, и
 * удалять чужое по кнопке «отвязать» мы не вправе. Здесь рвётся только
 * наша связь.
 */
app.delete<{ Params: { id: string } }>('/contacts/:id/crm', async (req, reply) => {
  const auth = requireAuth(req as never);
  if (!auth) return reply.code(401).send({ error: 'unauthorized' });

  const ok = await withTenant(pool, auth.tenantId, async (db) => {
    const { rowCount } = await db.query(
      `UPDATE contacts SET crm_kind = NULL, crm_module = NULL, crm_record_id = NULL
        WHERE id = $1`,
      [req.params.id],
    );
    return (rowCount ?? 0) > 0;
  });

  if (!ok) return reply.code(404).send({ error: 'not_found' });
  app.log.info({ tenantId: auth.tenantId, contactId: req.params.id }, 'Связь с CRM разорвана');
  return { ok: true };
});

/**
 * Отправить контакт в CRM руками.
 *
 * Автоматика срабатывает на первое сообщение, но случаи бывают разные:
 * CRM подключили позже, чем пришёл человек; лид удалили и нужен заново;
 * оператор хочет завести карточку прямо сейчас, не дожидаясь следующего
 * сообщения. Кнопка делает ровно то же, что и автоматика.
 */
app.post<{ Params: { id: string } }>('/contacts/:id/crm', async (req, reply) => {
  const auth = requireAuth(req as never);
  if (!auth) return reply.code(401).send({ error: 'unauthorized' });

  const info = await withTenant(pool, auth.tenantId, async (db) => {
    const { rows } = await db.query<{
      crm_record_id: string | null;
      channel_type: string | null;
      conversation_id: string | null;
      first_text: string | null;
    }>(
      `SELECT c.crm_record_id,
              ch.type AS channel_type,
              cv.id   AS conversation_id,
              (SELECT m.content->>'text' FROM messages m
                WHERE m.conversation_id = cv.id AND m.direction = 'in'
                ORDER BY m.sent_at ASC LIMIT 1) AS first_text
         FROM contacts c
         LEFT JOIN conversations cv ON cv.contact_id = c.id
         LEFT JOIN channels ch ON ch.id = cv.channel_id
        WHERE c.id = $1
        ORDER BY cv.last_message_at DESC NULLS LAST
        LIMIT 1`,
      [req.params.id],
    );
    return rows[0] ?? null;
  });

  if (!info) return reply.code(404).send({ error: 'not_found' });
  if (info.crm_record_id) return reply.code(409).send({ error: 'already_linked' });

  /*
   * Любая подключённая CRM, а не только Zoho.
   *
   * Раньше кнопка проверяла Zoho и отвечала «CRM не подключена» тому, у
   * кого подключён Битрикс: сама отправка давно умеет обе, а проверка
   * осталась от времени, когда CRM была одна.
   */
  const anyCrm = await withTenant(pool, auth.tenantId, async (db) => {
    const { rows } = await db.query(
      `SELECT 1 FROM zoho_installations WHERE status = 'active'
        UNION ALL
       SELECT 1 FROM crm_connections WHERE status = 'active'
       LIMIT 1`,
    );
    return rows.length > 0;
  });
  if (!anyCrm) return reply.code(409).send({ error: 'crm_not_connected' });

  // Ключ с отметкой времени: ручной повтор должен выполняться, а не
  // считаться дубликатом уже сделанной задачи.
  await crmQueue.add(
    'sync',
    {
      tenantId: auth.tenantId,
      contactId: req.params.id,
      conversationId: info.conversation_id,
      channelType: info.channel_type ?? 'unknown',
      ...(info.first_text ? { firstText: info.first_text.slice(0, 500) } : {}),
    },
    { jobId: jobKey('crm-manual', req.params.id, String(Date.now())) },
  );

  return { ok: true };
});

/* ── Файлы шаблонов ──────────────────────────────────────────────────
   Шаблон с прайсом полезнее шаблона с текстом «сейчас пришлю прайс».
   Файл кладётся в то же хранилище, что и вложения переписки, а в
   шаблоне остаётся только описание. */

/** Загрузка файла в шаблон. */
app.post<{
  Params: { id: string };
  Body: { filename?: string; mime?: string; type?: string; dataBase64?: string };
}>(
  '/quick-replies/:id/attachment',
  { bodyLimit: 32 * 1024 * 1024 },
  async (req, reply) => {
    const auth = requireAuth(req as never);
    if (!auth) return reply.code(401).send({ error: 'unauthorized' });

    const b64 = req.body?.dataBase64 ?? '';
    if (!b64) return reply.code(400).send({ error: 'empty_file' });
    const bytes = Buffer.from(b64, 'base64');
    if (bytes.length === 0) return reply.code(400).send({ error: 'empty_file' });
    if (bytes.length > 20 * 1024 * 1024) {
      return reply.code(413).send({ error: 'file_too_large', limit: 20 * 1024 * 1024 });
    }

    const key = `${auth.tenantId}/quick-replies/${req.params.id}-${randomUUID()}`;
    try {
      await storage.put(key, bytes, req.body?.mime || 'application/octet-stream');
    } catch (err) {
      app.log.error({ err, key }, 'Не удалось сохранить файл шаблона');
      return reply.code(500).send({ error: 'storage_write_failed' });
    }

    const item = {
      type: req.body?.type || 'document',
      storageKey: key,
      mime: req.body?.mime || 'application/octet-stream',
      filename: req.body?.filename || 'file',
      size: bytes.length,
    };

    // Больше трёх файлов в одном шаблоне — это уже не шаблон ответа,
    // а папка. Ограничение рисуется в интерфейсе, но держится здесь.
    const ok = await withTenant(pool, auth.tenantId, async (db) => {
      const { rowCount } = await db.query(
        `UPDATE quick_replies
            SET attachments = attachments || $2::jsonb
          WHERE id = $1 AND jsonb_array_length(attachments) < 3`,
        [req.params.id, JSON.stringify([item])],
      );
      return (rowCount ?? 0) > 0;
    });
    if (!ok) return reply.code(409).send({ error: 'too_many_files' });

    return reply.code(201).send({ ok: true, attachment: item });
  },
);

/** Просмотр файла шаблона: тем же путём, что и вложения переписки. */
app.get<{ Params: { id: string; index: string } }>(
  '/quick-replies/:id/attachment/:index',
  async (req, reply) => {
    const auth = requireAuth(req as never);
    if (!auth) return reply.code(401).send({ error: 'unauthorized' });

    const index = Number(req.params.index);
    const picked = await withTenant(pool, auth.tenantId, async (db) => {
      const { rows } = await db.query<{ attachments: unknown[] }>(
        `SELECT attachments FROM quick_replies WHERE id = $1`,
        [req.params.id],
      );
      const list = (rows[0]?.attachments ?? []) as Array<Record<string, string>>;
      return list[Number.isFinite(index) ? index : 0] ?? null;
    });
    if (!picked?.['storageKey']) return reply.code(404).send({ error: 'not_found' });

    const file = await storage.get(String(picked['storageKey']));
    if (!file) return reply.code(404).send({ error: 'not_found' });

    /* Тип файла в шаблоне назначил тот, кто его загрузил. Сотрудник —
       не посторонний, но и повышать себе права через чужую вкладку он
       не должен мочь. */
    const head = mediaHeaders(file.contentType, picked['filename'] ?? null);
    return reply
      .type(head.type)
      .header('cache-control', 'private, max-age=86400')
      .header('content-disposition', head.disposition)
      .header('x-content-type-options', 'nosniff')
      .send(file.body);
  },
);

/** Убрать файл из шаблона. Сам файл в хранилище остаётся: он мог уже уйти клиенту. */
app.delete<{ Params: { id: string; index: string } }>(
  '/quick-replies/:id/attachment/:index',
  async (req, reply) => {
    const auth = requireAuth(req as never);
    if (!auth) return reply.code(401).send({ error: 'unauthorized' });

    const index = Number(req.params.index);
    if (!Number.isFinite(index) || index < 0) return reply.code(400).send({ error: 'bad_index' });

    const ok = await withTenant(pool, auth.tenantId, async (db) => {
      const { rowCount } = await db.query(
        `UPDATE quick_replies SET attachments = attachments - $2::int WHERE id = $1`,
        [req.params.id, index],
      );
      return (rowCount ?? 0) > 0;
    });
    if (!ok) return reply.code(404).send({ error: 'not_found' });
    return { ok: true };
  },
);

/**
 * Повторная загрузка вложения.
 *
 * Нужна из-за реальной последовательности событий: сообщение с файлом
 * могло прийти, когда воркер вложений ещё не работал или не имел доступа
 * наружу. Задача на скачивание в этом случае не создавалась вовсе, и файл
 * навсегда остаётся в состоянии «загружается» — сам он не подтянется.
 *
 * jobId намеренно с суффиксом времени: обычный ключ «сообщение:индекс»
 * BullMQ считает дубликатом уже выполненной задачи и молча отбрасывает,
 * то есть кнопка «повторить» не делала бы ничего.
 */
app.post<{ Params: { messageId: string; index: string } }>(
  '/media/:messageId/:index/retry',
  async (req, reply) => {
    const auth = requireAuth(req as never);
    if (!auth) return reply.code(401).send({ error: 'unauthorized' });

    const index = Number(req.params.index);
    if (!Number.isInteger(index) || index < 0) {
      return reply.code(400).send({ error: 'bad_index' });
    }

    const row = await withTenant(pool, auth.tenantId, async (db) => {
      const { rows } = await db.query<{
        channel_id: string;
        external_id: string | null;
        channel_type: string;
      }>(
        `SELECT m.channel_id,
                -- ::int обязателен. Без него Postgres трактует параметр
                -- как ТЕКСТ и ищет в массиве ключ «0», которого там нет:
                -- в ответ приходит NULL, а вложение выглядит потерянным.
                m.content->'attachments'->($2)::int->>'externalId' AS external_id,
                ch.type AS channel_type
           FROM messages m
           JOIN channels ch ON ch.id = m.channel_id
          WHERE m.id = $1
          LIMIT 1`,
        [req.params.messageId, index],
      );
      return rows[0] ?? null;
    });

    if (!row) return reply.code(404).send({ error: 'not_found' });
    if (!row.external_id) return reply.code(409).send({ error: 'no_file_reference' });

    await mediaQueue.add(
      'download',
      {
        tenantId: auth.tenantId,
        channelId: row.channel_id,
        messageId: req.params.messageId,
        attachmentIndex: index,
        provider: row.channel_type.startsWith('telegram') ? 'telegram' : 'meta',
        externalId: row.external_id,
      },
      // Время в ключе намеренно: без него BullMQ считает задачу
      // дубликатом уже выполненной и молча её отбрасывает.
      { jobId: jobKey(req.params.messageId, index, 'retry', Date.now()) },
    );

    return reply.code(202).send({ queued: true });
  },
);

/**
 * Реакция оператора на сообщение.
 *
 * emoji = null снимает реакцию. Отдельная ручка, а не поле сообщения:
 * реакция ставится на ЧУЖОЕ сообщение, и своей записи в ленте у неё нет.
 *
 * Ответ 202, а не 200: к моменту ответа реакция ещё не у клиента,
 * она только поставлена в очередь. Обещать больше, чем сделано, —
 * верный способ получить «нажал, ничего не произошло».
 */
app.post<{ Params: { id: string }; Body: { emoji?: string | null } }>(
  '/messages/:id/reactions',
  async (req, reply) => {
    const auth = requireAuth(req as never);
    if (!auth) return reply.code(401).send({ error: 'unauthorized' });

    const emoji = req.body?.emoji ?? null;
    if (emoji !== null && (typeof emoji !== 'string' || emoji.length > 16)) {
      return reply.code(400).send({ error: 'bad_emoji' });
    }

    const row = await withTenant(pool, auth.tenantId, async (db) => {
      const { rows } = await db.query<{
        channel_id: string;
        conversation_id: string;
        external_id: string | null;
      }>(
        `SELECT channel_id, conversation_id, external_id
           FROM messages WHERE id = $1 LIMIT 1`,
        [req.params.id],
      );
      return rows[0] ?? null;
    });

    if (!row) return reply.code(404).send({ error: 'not_found' });
    // Пока сообщение не ушло, у него нет идентификатора у провайдера —
    // ставить реакцию не на что.
    if (!row.external_id) return reply.code(409).send({ error: 'message_not_delivered_yet' });

    await outboundQueue.add(
      'reaction',
      {
        tenantId: auth.tenantId,
        channelId: row.channel_id,
        conversationId: row.conversation_id,
        messageId: req.params.id,
        idempotencyKey: `${req.params.id}:${emoji ?? 'none'}`,
        kind: 'reaction',
        reaction: { targetExternalId: row.external_id, emoji },
      },
      { jobId: jobKey('react', req.params.id, emoji ?? 'none') },
    );

    return reply.code(202).send({ queued: true });
  },
);

/**
 * Отдача вложения.
 *
 * Права проверяются не сравнением tenant_id в коде, а самим фактом, что
 * запрос идёт через withTenant: RLS не отдаст чужое сообщение, и запрос
 * вернёт пусто. Подобрать чужой идентификатор сообщения бесполезно —
 * ответом будет 404, а не чужая фотография.
 */
app.get<{ Params: { messageId: string; index: string } }>(
  '/media/:messageId/:index',
  async (req, reply) => {
    const auth = requireAuth(req as never);
    if (!auth) return reply.code(401).send({ error: 'unauthorized' });

    const index = Number(req.params.index);
    if (!Number.isInteger(index) || index < 0) {
      return reply.code(400).send({ error: 'bad_index' });
    }

    const att = await withTenant(pool, auth.tenantId, async (db) => {
      const { rows } = await db.query<{
        storage_key: string | null;
        mime: string | null;
        filename: string | null;
      }>(
        // ::int обязателен: без приведения параметр считается текстом,
        // и обращение к массиву по ключу «0» возвращает NULL.
        `SELECT content->'attachments'->($2)::int->>'storageKey' AS storage_key,
                content->'attachments'->($2)::int->>'mime'       AS mime,
                content->'attachments'->($2)::int->>'filename'   AS filename
           FROM messages
          WHERE id = $1
          LIMIT 1`,
        [req.params.messageId, index],
      );
      return rows[0] ?? null;
    });

    if (!att?.storage_key) return reply.code(404).send({ error: 'not_found' });

    const obj = await storage.get(att.storage_key);
    if (!obj) return reply.code(404).send({ error: 'not_stored' });

    /*
     * Тип назначаем сами. Он пришёл из сообщения, а сообщение — от
     * клиента: Telegram разрешает отправителю выставить mime_type
     * каким угодно. Кабинет забирает файл запросом с токеном и
     * открывает локальную копию — blob наследует тип ответа и наш
     * домен, и text/html оттуда читает localStorage с этим самым
     * токеном. Вектор заходит снаружи, из обычной переписки.
     */
    const head = mediaHeaders(att.mime ?? obj.contentType, att.filename);
    return reply
      .type(head.type)
      // Вложения неизменяемы: ключ содержит идентификатор сообщения,
      // и содержимое по нему никогда не поменяется.
      .header('cache-control', 'private, max-age=86400, immutable')
      .header('content-length', String(obj.size))
      .header('content-disposition', head.disposition)
      .header('x-content-type-options', 'nosniff')
      .send(obj.body);
  },
);

/**
 * Отправка сообщения.
 *
 * Ключевое решение: окно ответа проверяется ЗДЕСЬ, а не в воркере.
 *
 * Оператор должен узнать «вне окна, нужен шаблон» мгновенно, пока он смотрит
 * в экран — а не через полминуты из очереди, когда он уже переключился
 * на другой диалог. Провайдер всё равно откажет, вопрос только в том,
 * узнает ли об этом человек вовремя.
 */
app.post<{
  Params: { id: string };
  Body: {
    text?: string;
    replyToExternalId?: string;
    /**
     * Одобренный шаблон WhatsApp.
     *
     * Вне суточного окна свободный текст запрещён самим WhatsApp, и
     * единственный способ продолжить разговор — шаблон. Поэтому он
     * проходит там, где обычный текст уже отклоняется.
     */
    template?: { name?: string; language?: string; params?: string[] };
    attachment?: {
      filename?: string;
      mime?: string;
      type?: string;
      dataBase64?: string;
      /** Вложение из шаблона: файл уже лежит в хранилище, заново его не льём. */
      fromQuickReply?: { id?: string; index?: number };
    };
    /**
     * Комментарии: ответить в личные, а не под постом.
     *
     * Отдельный признак, а не догадка по каналу: под постом и в личку —
     * два разных ответа с разными правилами, и выбирает оператор.
     */
    privateReply?: boolean;
  };
}>(
  '/conversations/:id/messages',
  // Файл едет base64 внутри JSON, а не multipart. Причина прагматичная:
  // multipart тянет ещё одну зависимость и отдельный путь обработки ради
  // экономии трети объёма. На файлах до 20 МБ это того не стоит.
  { bodyLimit: 32 * 1024 * 1024 },
  async (req, reply) => {
    const auth = requireAuth(req as never);
    if (!auth) return reply.code(401).send({ error: 'unauthorized' });

    const text = (req.body?.text ?? '').trim();
    const privateReply = req.body?.privateReply === true;

    /*
     * Шаблон: имя и язык обязательны, остальное — значения переменных.
     * Текст для ленты собирается в интерфейсе, здесь хранится то, что
     * поедет в Meta.
     */
    const tpl = req.body?.template;
    const template = tpl?.name
      ? {
          name: String(tpl.name),
          language: String(tpl.language ?? 'uk'),
          params: (tpl.params ?? []).map((p) => String(p)).slice(0, 10),
        }
      : null;
    const upload = req.body?.attachment;
    const fromQr = upload?.fromQuickReply;
    if (!text && !upload?.dataBase64 && !fromQr?.id && !template) {
      return reply.code(400).send({ error: 'empty_text' });
    }
    if (text.length > 4096) {
      return reply.code(400).send({ error: 'text_too_long', limit: 4096 });
    }

    // Файл кладём в хранилище ДО записи сообщения. Обратный порядок дал бы
    // сообщение со ссылкой на файл, которого нет, — и вечное «отправляется».
    let attachment: Record<string, unknown> | null = null;

    /**
     * Вложение из шаблона.
     *
     * Файл уже лежит в хранилище с тех пор, как его загрузили в шаблон.
     * Перекладывать его копией на каждую отправку — значит на сотне
     * отправленных прайсов хранить сто одинаковых прайсов. Берём
     * описание из шаблона и ссылаемся на тот же ключ.
     */
    if (fromQr?.id) {
      const picked = await withTenant(pool, auth.tenantId, async (db) => {
        const { rows } = await db.query<{ attachments: unknown[] }>(
          `SELECT attachments FROM quick_replies WHERE id = $1`,
          [fromQr.id],
        );
        const list = (rows[0]?.attachments ?? []) as Array<Record<string, unknown>>;
        return list[Number(fromQr.index ?? 0)] ?? null;
      });
      if (!picked) return reply.code(404).send({ error: 'quick_reply_file_not_found' });
      attachment = { ...picked, ready: true };
    }

    if (upload?.dataBase64) {
      const bytes = Buffer.from(upload.dataBase64, 'base64');
      if (bytes.length === 0) return reply.code(400).send({ error: 'empty_file' });
      if (bytes.length > 20 * 1024 * 1024) {
        return reply.code(413).send({ error: 'file_too_large', limit: 20 * 1024 * 1024 });
      }
      /*
       * Голосовое, записанное в кабинете. Chrome пишет его в WebM, а
       * Telegram и WhatsApp показывают голосовым только Ogg — поэтому
       * запись перекладывается из одной обёртки в другую (звук тот же,
       * Opus). Safari пишет MP4: его принимают как есть.
       */
      let voice: { bytes: Buffer; mime: string; filename: string } | null = null;
      if (upload.type === 'voice') {
        const base = String(upload.mime ?? '').split(';')[0]!.trim().toLowerCase();
        if (base === 'audio/webm') {
          const made = webmOpusToOgg(bytes);
          if (made) voice = { bytes: made.ogg, mime: 'audio/ogg', filename: 'voice.ogg' };
        } else if (base === 'audio/ogg') {
          voice = { bytes, mime: 'audio/ogg', filename: 'voice.ogg' };
        } else if (base === 'audio/mp4' || base === 'audio/aac' || base === 'audio/x-m4a') {
          voice = { bytes, mime: 'audio/mp4', filename: 'voice.m4a' };
        }
        if (!voice) {
          return reply.code(422).send({
            error: 'voice_format',
            detail: 'Браузер записав голосове у форматі, який месенджери не приймають.',
          });
        }
      }
      const fileBytes = voice ? voice.bytes : bytes;
      const fileMime = voice ? voice.mime : upload.mime || 'application/octet-stream';

      const key = mediaKey(auth.tenantId, randomUUID(), 0);
      try {
        await storage.put(key, fileBytes, fileMime);
      } catch (err) {
        // Самая частая причина — том смонтирован только на чтение или
        // принадлежит root. Без явного сообщения это выглядит как
        // «Internal Server Error» и не подсказывает, где искать.
        app.log.error({ err, key }, 'Не удалось сохранить вложение');
        return reply.code(500).send({
          error: 'storage_write_failed',
          detail: 'Сховище не приймає запис. Перевірте том /data/media у контейнера api.',
        });
      }
      attachment = {
        type: voice ? 'voice' : upload.type || 'document',
        storageKey: key,
        mime: fileMime,
        filename: voice ? voice.filename : upload.filename || 'file',
        size: fileBytes.length,
        ready: true,
      };
    }

    const result = await withTenant(pool, auth.tenantId, async (db) => {
      const { rows } = await db.query<{
        id: string;
        channel_id: string;
        channel_type: ChannelType;
        window_expires_at: Date | null;
        window_type: string | null;
      }>(
        `SELECT c.id, c.channel_id, ch.type AS channel_type,
                c.window_expires_at, c.window_type
           FROM conversations c
           JOIN channels ch ON ch.id = c.channel_id
          WHERE c.id = $1 AND ${channelScope('c.channel_id', '$2')}
          LIMIT 1`,
        [req.params.id, auth.userId],
      );

      const conv = rows[0];
      if (!conv) return { error: 'conversation_not_found' as const };

      // Приватный ответ бывает только у комментариев: в личной
      // переписке он означал бы то же самое, что обычный ответ.
      if (privateReply && !isCommentChannel(conv.channel_type)) {
        return { error: 'not_a_comment' as const };
      }
      // Под постом уходит текст. Файл в комментарий Graph API не примет,
      // и обещать оператору отправку, которая не состоится, незачем.
      if (isCommentChannel(conv.channel_type) && (attachment || template)) {
        return { error: 'comment_text_only' as const };
      }
      // Голосовое уходит только туда, где его точно покажут голосовым.
      if (attachment?.['type'] === 'voice' && !VOICE_CHANNELS.includes(conv.channel_type)) {
        return { error: 'voice_not_supported' as const };
      }

      const verdict = canSendFreeform(conv.channel_type, {
        type: (conv.window_type as never) ?? 'none',
        expiresAt: conv.window_expires_at,
      });

      // Шаблон — и есть разрешённый способ писать вне окна. Отказывать
      // ему по тому же правилу означало бы запретить единственное, что
      // WhatsApp там разрешает.
      if (!verdict.allowed && !(template && verdict.requiresTemplate)) {
        return {
          error: 'window_closed' as const,
          reason: verdict.reason,
          requiresTemplate: verdict.requiresTemplate,
        };
      }

      /*
       * Сколько клиент ждал этого ответа — считается ДО вставки: после
       * неё «последнее исходящее» станет вот этим самым, и ожидание
       * схлопнется в ноль.
       *
       * Начало ожидания — первое сообщение клиента после нашего
       * последнего человеческого ответа. Именно первое: клиент написал
       * три раза подряд, и ждал он с первого, а не с третьего.
       *
       * Ответ бота ожидание не прекращает. Приветствие — не ответ, и
       * засчитывать его значит получить отчёт, где на всё отвечают за
       * четыре секунды.
       */
      const { rows: waitRows } = await db.query<{ since: Date | null }>(
        `SELECT min(m.sent_at) AS since
           FROM messages m
          WHERE m.conversation_id = $1 AND m.direction = 'in'
            AND NOT (m.kind = 'call' AND m.content->>'result' = 'answered')
            AND m.sent_at > COALESCE((SELECT max(o.sent_at) FROM messages o
                                       WHERE o.conversation_id = $1
                                         AND ((o.direction = 'out' AND o.sender_type <> 'bot')
                                           -- Состоявшийся разговор по телефону — тоже ответ.
                                           OR (o.kind = 'call' AND o.content->>'result' = 'answered'))),
                                     '-infinity'::timestamptz)`,
        [conv.id],
      );
      const waitingSince = waitRows[0]?.since ?? null;

      // Сообщение сохраняется СРАЗУ, со статусом pending.
      // Оператор видит его в ленте мгновенно, а доставка идёт своим темпом.
      // external_id появится позже — его присваивает провайдер.
      const { rows: ins } = await db.query<{ id: string }>(
        `INSERT INTO messages
           (tenant_id, conversation_id, channel_id, direction, sender_type,
            sender_user_id, content, status, sent_at)
         VALUES ($1, $2, $3, 'out', 'agent', $4, $5, 'pending', now())
         RETURNING id`,
        [
          auth.tenantId,
          conv.id,
          conv.channel_id,
          auth.userId,
          JSON.stringify(
            Object.assign(
              text ? { text } : {},
              attachment ? { attachments: [attachment] } : {},
              template ? { template } : {},
              req.body?.replyToExternalId
                ? { replyToExternalId: req.body.replyToExternalId }
                : {},
              privateReply ? { comment: { private: true } } : {},
            ),
          ),
        ],
      );

      await db.query(
        // human_replied_at выключает бота в этом диалоге: как только
        // ответил живой человек, автоответы перестают перебивать разговор.
        `UPDATE conversations
            SET last_message_at = now(), unread_count = 0,
                first_response_at = COALESCE(first_response_at, now()),
                human_replied_at = now()
          WHERE id = $1`,
        [conv.id],
      );

      return {
        messageId: ins[0]!.id,
        channelId: conv.channel_id,
        waitingSince,
        conversationId: conv.id,
      };
    });

    if ('error' in result) {
      if (result.error === 'conversation_not_found') {
        return reply.code(404).send({ error: result.error });
      }
      return reply.code(409).send(result);
    }

    /*
     * События для отчётов. После ответа клиенту, а не до: отчёт важен,
     * но не настолько, чтобы из-за него не уйти сообщению. По той же
     * причине ошибка здесь только пишется в лог.
     */
    recordReply({
      tenantId: auth.tenantId,
      userId: auth.userId,
      conversationId: result.conversationId,
      channelId: result.channelId,
      messageId: result.messageId,
      waitingSince: result.waitingSince,
    }).catch((err: unknown) => app.log.warn({ err }, 'Событие ответа не записано'));

    // jobId = messageId. Повторный вызов с тем же сообщением не создаст
    // вторую задачу: BullMQ отбросит дубликат по идентификатору.
    // Без этого сетевой ретрай на стороне клиента = два сообщения клиенту.
    await outboundQueue.add(
      'send',
      {
        tenantId: auth.tenantId,
        channelId: result.channelId,
        conversationId: req.params.id,
        messageId: result.messageId,
        idempotencyKey: result.messageId,
      },
      { jobId: result.messageId },
    );

    return reply.code(202).send({ messageId: result.messageId, status: 'pending' });
  },
);

// ─────────────────────────────────────────────────────────────────────────

async function start(): Promise<void> {
  if (!JWT_SECRET) throw new Error('JWT_SECRET не задан');

  // Падаем на старте, если кто-то добавил таблицу с tenant_id без RLS.
  // Лучше не запуститься, чем полгода отдавать чужие данные.
  await assertRlsIntegrity(pool);
  app.log.info('Проверка целостности RLS пройдена');

  await app.listen({ port: PORT, host: '0.0.0.0' });
  app.log.info(`api слушает :${PORT}, интерфейс сборки ${UI_BUILD}`);

  /*
   * Перенос старой переписки в ленту событий. После listen и без await:
   * он идёт минуты, а держать выкатку ради отчётов нельзя — сервис
   * должен принимать сообщения с первой секунды. Отметка в базе не
   * даёт ему повториться при следующем запуске.
   */
  backfillEvents(pool, (msg, extra) => app.log.info(extra ?? {}, msg)).catch((err: unknown) => {
    app.log.warn({ err }, 'Перенос старой переписки в ленту событий не удался');
  });
}

async function shutdown(signal: string): Promise<void> {
  app.log.info(`${signal}: завершаю работу`);
  await app.close();
  await pool.end();
  process.exit(0);
}

process.on('SIGTERM', () => void shutdown('SIGTERM'));
process.on('SIGINT', () => void shutdown('SIGINT'));

start().catch((err) => {
  app.log.error({ err }, 'Не удалось запустить api');
  process.exit(1);
});
