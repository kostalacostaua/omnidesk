/**
 * Запись разговоров: настройка, приём файла от кабинета, прослушивание.
 *
 * Файл присылает браузер оператора сразу после отбоя — почему так,
 * сказано в packages/core/src/call-recording.ts. Здесь его проверяют,
 * приводят к общему виду, кладут в хранилище и, если подключена CRM,
 * ставят задачу передать запись в карточку клиента. Сам поход в CRM —
 * дело воркера: он занимает секунды и падает по чужим причинам.
 */
import type { FastifyInstance } from 'fastify';
import type { Queue } from 'bullmq';
import type { Redis } from 'ioredis';
import {
  RECORDING_MAX_BYTES,
  normalizeRecording,
  readWaCall,
  withTenant,
  type CrmSyncJob,
  type Pool,
  type Storage,
} from '@omnidesk/core';
import { channelScope } from './scope.js';

interface Auth {
  tenantId: string;
  userId: string;
}

export interface CallRecordingDeps {
  pool: Pool;
  redis: Redis;
  storage: Storage;
  crmQueue: Queue<CrmSyncJob>;
  requireAuth: (req: unknown) => Auth | null;
  log: (level: 'info' | 'warn', msg: string, extra?: Record<string, unknown>) => void;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const CALL_ID = /^[A-Za-z0-9._=:-]{6,200}$/;

/** Какая CRM подключена — от этого зависит, есть ли выбор, где хранить. */
async function crmKind(pool: Pool, tenantId: string): Promise<string | null> {
  return withTenant(pool, tenantId, async (db) => {
    const { rows: zoho } = await db.query(`SELECT 1 FROM zoho_installations WHERE status = 'active' LIMIT 1`);
    if (zoho.length) return 'zoho';
    const { rows } = await db.query<{ kind: string }>(
      `SELECT kind FROM crm_connections WHERE status IN ('active', 'degraded') ORDER BY created_at ASC LIMIT 1`,
    );
    return rows[0]?.kind ?? null;
  });
}

export function registerCallRecordings(app: FastifyInstance, deps: CallRecordingDeps): void {
  const { pool, redis, storage, crmQueue, requireAuth, log } = deps;

  async function settings(tenantId: string): Promise<{ record: boolean; keep: 'both' | 'crm' }> {
    return withTenant(pool, tenantId, async (db) => {
      const { rows } = await db.query<{ record: boolean; keep: 'both' | 'crm' }>(
        `SELECT record, keep FROM call_settings LIMIT 1`,
      );
      return rows[0] ?? { record: false, keep: 'both' };
    });
  }

  app.get('/settings/calls/recording', async (req, reply) => {
    const auth = requireAuth(req);
    if (!auth) return reply.code(401).send({ error: 'unauthorized' });
    const [s, crm] = await Promise.all([settings(auth.tenantId), crmKind(pool, auth.tenantId)]);
    return { ...s, crm };
  });

  app.put<{ Body: { record?: boolean; keep?: string } }>('/settings/calls/recording', async (req, reply) => {
    const auth = requireAuth(req);
    if (!auth) return reply.code(401).send({ error: 'unauthorized' });
    const record = req.body?.record === true;
    const keep = req.body?.keep === 'crm' ? 'crm' : 'both';
    const crm = await crmKind(pool, auth.tenantId);
    /* «Только в CRM» без CRM значило бы «нигде»: запись делалась бы и
       тут же терялась. Такой выбор не принимаем. */
    if (keep === 'crm' && !crm) return reply.code(400).send({ error: 'no_crm' });
    await withTenant(pool, auth.tenantId, async (db) => {
      await db.query(
        `INSERT INTO call_settings (tenant_id, record, keep) VALUES ($1, $2, $3)
         ON CONFLICT (tenant_id) DO UPDATE
           SET record = EXCLUDED.record, keep = EXCLUDED.keep, updated_at = now()`,
        [auth.tenantId, record, keep],
      );
    });
    return { record, keep, crm };
  });

  /**
   * Файл записи от кабинета.
   *
   * Тело — сам звук, не JSON: запись получасового разговора в base64
   * была бы на треть больше и целиком лежала бы в памяти дважды.
   * Чей это звонок, проверяем по состоянию звонка, а если оно уже
   * истекло — по отметке о звонке в ленте.
   */
  app.post<{ Params: { id: string }; Querystring: { seconds?: string } }>(
    '/calls/:id/recording',
    { bodyLimit: RECORDING_MAX_BYTES },
    async (req, reply) => {
      const auth = requireAuth(req);
      if (!auth) return reply.code(401).send({ error: 'unauthorized' });
      const callId = req.params.id;
      if (!CALL_ID.test(callId)) return reply.code(404).send({ error: 'call_not_found' });

      const s = await settings(auth.tenantId);
      if (!s.record) return reply.code(409).send({ error: 'recording_off' });

      const body = req.body;
      if (!Buffer.isBuffer(body) || body.length < 1000) return reply.code(400).send({ error: 'empty_recording' });
      const norm = normalizeRecording(body, String(req.headers['content-type'] ?? ''));
      if (!norm) return reply.code(415).send({ error: 'bad_format' });

      const state = await readWaCall(redis, callId).catch(() => null);
      const where = await withTenant(pool, auth.tenantId, async (db) => {
        if (state && state.tenantId === auth.tenantId && state.conversationId && state.channelId) {
          const { rows } = await db.query<{ id: string; channel_id: string }>(
            `SELECT c.id, c.channel_id FROM conversations c
              WHERE c.id = $1 AND c.channel_id = $2 AND ${channelScope('c.channel_id', '$3')}`,
            [state.conversationId, state.channelId, auth.userId],
          );
          if (rows[0]) {
            return { conversationId: rows[0].id, channelId: rows[0].channel_id, direction: state.direction === 'out' ? 'out' : 'in' };
          }
        }
        const { rows } = await db.query<{ conversation_id: string; channel_id: string; direction: string }>(
          `SELECT m.conversation_id, m.channel_id, m.direction::text AS direction
             FROM messages m
            WHERE m.kind = 'call' AND m.external_id = $1
              AND ${channelScope('m.channel_id', '$2')}
            LIMIT 1`,
          [callId, auth.userId],
        );
        return rows[0]
          ? { conversationId: rows[0].conversation_id, channelId: rows[0].channel_id, direction: rows[0].direction === 'out' ? 'out' : 'in' }
          : null;
      });
      if (!where) return reply.code(404).send({ error: 'call_not_found' });

      const asked = Math.floor(Number(req.query.seconds) || 0);
      const seconds = Math.max(1, Math.min(4 * 60 * 60, Math.round(norm.seconds ?? 0) || asked || 1));
      const key = `calls/${auth.tenantId}/${callId.replace(/[^A-Za-z0-9._-]/g, '_')}.${norm.ext}`;
      const crm = await crmKind(pool, auth.tenantId);

      // Сначала строка: второй файл того же звонка (вторая вкладка,
      // повтор запроса) не должен затереть первый.
      const made = await withTenant(pool, auth.tenantId, async (db) => {
        const { rows } = await db.query<{ id: string }>(
          `INSERT INTO call_recordings
             (tenant_id, call_id, conversation_id, channel_id, user_id, direction,
              storage_key, mime, bytes, seconds, crm_status)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
           ON CONFLICT (tenant_id, call_id) DO NOTHING
           RETURNING id`,
          [
            auth.tenantId, callId, where.conversationId, where.channelId, auth.userId, where.direction,
            key, norm.mime, norm.body.length, seconds, crm ? 'pending' : 'none',
          ],
        );
        return rows[0]?.id ?? null;
      });
      if (!made) return { ok: true, duplicate: true };

      try {
        await storage.put(key, norm.body, norm.mime);
      } catch (err) {
        await withTenant(pool, auth.tenantId, async (db) => {
          await db.query(`DELETE FROM call_recordings WHERE id = $1`, [made]);
        });
        log('warn', 'Запись разговора не легла в хранилище', { error: String(err).slice(0, 200) });
        return reply.code(502).send({ error: 'storage_failed' });
      }

      if (crm) await enqueue(auth.tenantId, made, where.conversationId);
      log('info', 'Запись разговора сохранена', { recordingId: made, seconds, bytes: norm.body.length, crm });
      return { ok: true, id: made };
    },
  );

  async function enqueue(tenantId: string, recordingId: string, conversationId: string): Promise<void> {
    const row = await withTenant(pool, tenantId, async (db) => {
      const { rows } = await db.query<{ contact_id: string; type: string }>(
        `SELECT c.contact_id, ch.type FROM conversations c JOIN channels ch ON ch.id = c.channel_id WHERE c.id = $1`,
        [conversationId],
      );
      return rows[0] ?? null;
    });
    if (!row) return;
    await crmQueue.add(
      'call_recording',
      {
        tenantId, contactId: row.contact_id, conversationId, channelType: row.type,
        kind: 'call_recording', recordingId,
      },
      { attempts: 5, backoff: { type: 'exponential', delay: 20_000 }, removeOnComplete: true, removeOnFail: 200 },
    );
  }

  /** Запись — своя и в видимом канале. */
  async function ownRecording(auth: Auth, id: string) {
    if (!UUID.test(id)) return null;
    return withTenant(pool, auth.tenantId, async (db) => {
      const { rows } = await db.query<{
        id: string; storage_key: string | null; mime: string; conversation_id: string; crm_status: string;
      }>(
        `SELECT r.id, r.storage_key, r.mime, r.conversation_id, r.crm_status
           FROM call_recordings r
          WHERE r.id = $1 AND ${channelScope('r.channel_id', '$2')}`,
        [id, auth.userId],
      );
      return rows[0] ?? null;
    });
  }

  app.get<{ Params: { id: string } }>('/calls/recordings/:id/audio', async (req, reply) => {
    const auth = requireAuth(req);
    if (!auth) return reply.code(401).send({ error: 'unauthorized' });
    const rec = await ownRecording(auth, req.params.id);
    if (!rec) return reply.code(404).send({ error: 'recording_not_found' });
    if (!rec.storage_key) return reply.code(410).send({ error: 'only_in_crm' });
    const file = await storage.get(rec.storage_key);
    if (!file) return reply.code(404).send({ error: 'recording_not_found' });
    return reply
      .type(rec.mime)
      .header('cache-control', 'private, no-store')
      .header('content-length', String(file.body.length))
      .send(file.body);
  });

  /** Передать в CRM ещё раз: клиента завели позже или CRM тогда отказала. */
  app.post<{ Params: { id: string } }>('/calls/recordings/:id/crm', async (req, reply) => {
    const auth = requireAuth(req);
    if (!auth) return reply.code(401).send({ error: 'unauthorized' });
    const rec = await ownRecording(auth, req.params.id);
    if (!rec) return reply.code(404).send({ error: 'recording_not_found' });
    if (!rec.storage_key) return reply.code(409).send({ error: 'only_in_crm' });
    if (!(await crmKind(pool, auth.tenantId))) return reply.code(409).send({ error: 'no_crm' });
    await withTenant(pool, auth.tenantId, async (db) => {
      await db.query(`UPDATE call_recordings SET crm_status = 'pending', crm_error = NULL WHERE id = $1`, [rec.id]);
    });
    await enqueue(auth.tenantId, rec.id, rec.conversation_id);
    return { ok: true };
  });
}
