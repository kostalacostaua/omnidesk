import type { FastifyInstance } from 'fastify';
import {
  STT_DEFAULT,
  STT_MAX_BYTES,
  STT_PRESETS,
  sttProvider,
  SttError,
  decryptJson,
  encryptJson,
  sttCheck,
  sttFileName,
  sttRoot,
  sttTranscribe,
  withTenant,
  type Pool,
} from '@omnidesk/core';
import { channelScope } from './scope.js';

/**
 * Расшифровка голосовых сообщений.
 *
 * Входящее голосовое расшифровывается, когда разговор открывают, а не
 * когда оно пришло: у бесплатных тарифов сервисов есть дневной предел,
 * и тратить его на разговоры, которые никто не читает, незачем. Текст
 * кладётся в само вложение и дальше приезжает вместе с сообщением.
 */

interface SttDeps {
  pool: Pool;
  masterKey: Buffer;
  requireAuth: (req: unknown) => { tenantId: string; userId: string } | null;
  storage: { get: (key: string) => Promise<{ body: Buffer } | null> };
  log: (level: 'info' | 'warn', msg: string, extra?: Record<string, unknown>) => void;
  fetchImpl?: typeof fetch;
}

interface Row {
  base_url: string;
  model: string;
  api_key_enc: Buffer;
  api_key_hint: string;
  mode: string;
  language: string;
}

interface Att {
  type?: string;
  storageKey?: string;
  mime?: string;
  filename?: string;
  size?: number;
  ready?: boolean;
  transcript?: string;
  sttError?: string;
}

const auth401 = { error: 'unauthorized' };
const LANGS = ['', 'uk', 'ru', 'en', 'pl', 'de'];

export function registerStt(app: FastifyInstance, deps: SttDeps) {
  const { pool, masterKey, requireAuth, storage, log } = deps;

  async function load(tenantId: string): Promise<Row | null> {
    return withTenant(pool, tenantId, async (db) => {
      const { rows } = await db.query<Row>(
        `SELECT base_url, model, api_key_enc, api_key_hint, mode, language FROM stt_settings LIMIT 1`,
      );
      return rows[0] ?? null;
    });
  }

  const config = (tenantId: string, row: Row) => ({
    baseUrl: sttRoot(process.env, row.base_url),
    model: row.model,
    apiKey: decryptJson<{ key: string }>(masterKey, tenantId, row.api_key_enc).key,
    ...(row.language ? { language: row.language } : {}),
  });

  app.get('/settings/stt', async (req, reply) => {
    const a = requireAuth(req);
    if (!a) return reply.code(401).send(auth401);
    const row = await load(a.tenantId);
    if (!row) {
      // Режим здесь — то, что предложит форма: человек, вписавший ключ,
      // ждёт, что расшифровка заработает, а не окажется выключенной.
      return {
        connected: false, mode: 'auto', baseUrl: STT_DEFAULT.baseUrl, model: STT_DEFAULT.model,
        language: '', keyHint: '', provider: 'groq', presets: STT_PRESETS,
      };
    }
    return {
      connected: true, mode: row.mode, baseUrl: row.base_url, model: row.model,
      language: row.language, keyHint: row.api_key_hint,
      provider: sttProvider(row.base_url), presets: STT_PRESETS,
    };
  });

  app.put<{
    Body: { baseUrl?: string; model?: string; apiKey?: string; mode?: string; language?: string; fromAi?: boolean };
  }>(
    '/settings/stt',
    async (req, reply) => {
      const a = requireAuth(req);
      if (!a) return reply.code(401).send(auth401);

      const b = req.body ?? {};

      /*
       * «Взять ключ из настроек ИИ». У кого чат-модель уже подключена
       * ключом OpenAI или Groq, тому второй раз вставлять тот же ключ
       * незачем: адрес берётся оттуда же, а модель — та, что умеет звук.
       */
      if (b.fromAi === true) {
        const ai = await withTenant(pool, a.tenantId, async (db) => {
          const { rows } = await db.query<{ provider: string; base_url: string; api_key_enc: Buffer | null }>(
            `SELECT provider, base_url, api_key_enc FROM ai_settings LIMIT 1`,
          );
          return rows[0] ?? null;
        });
        if (!ai?.api_key_enc) {
          return reply.code(400).send({ error: 'no_ai_key', detail: 'У налаштуваннях ШІ ключа немає.' });
        }
        const kind = sttProvider(ai.base_url);
        if (ai.provider !== 'openai' || kind === 'custom') {
          return reply.code(400).send({
            error: 'ai_not_compatible',
            detail: 'Ключ із налаштувань ШІ підходить, лише коли там OpenAI або Groq. Вставте ключ сервісу розшифровки окремо.',
          });
        }
        b.apiKey = decryptJson<{ key: string }>(masterKey, a.tenantId, ai.api_key_enc).key;
        b.baseUrl = STT_PRESETS[kind]!.baseUrl;
        b.model = STT_PRESETS[kind]!.model;
      }

      const baseUrl = (b.baseUrl ?? '').trim().replace(/\/+$/, '') || STT_DEFAULT.baseUrl;
      if (!/^https:\/\/[^\s/]+\S*$/i.test(baseUrl) || baseUrl.length > 300) {
        return reply.code(400).send({ error: 'bad_url', detail: 'Адреса має починатися з https://' });
      }
      const model = (b.model ?? '').trim().slice(0, 120) || STT_DEFAULT.model;
      const mode = b.mode === 'manual' || b.mode === 'off' ? b.mode : 'auto';
      const language = LANGS.includes(b.language ?? '') ? (b.language ?? '') : '';
      const apiKey = (b.apiKey ?? '').trim();

      const existing = await load(a.tenantId);
      // Пустое поле ключа — «оставить прежний», как в настройках ИИ.
      if (!apiKey && !existing) return reply.code(400).send({ error: 'key_required', detail: 'Вкажіть ключ API' });
      if (apiKey && !/^[\x21-\x7e]{8,400}$/.test(apiKey)) {
        return reply.code(400).send({ error: 'bad_key', detail: 'Це не схоже на ключ API' });
      }

      if (apiKey) {
        try {
          await sttCheck({ baseUrl: sttRoot(process.env, baseUrl), apiKey }, { fetchImpl: deps.fetchImpl });
        } catch (err) {
          const e = err instanceof SttError ? err : new SttError('network', 'Сервіс розшифровки не відповів');
          return reply.code(422).send({ error: e.reason, detail: e.message });
        }
      }

      const enc = apiKey ? encryptJson(masterKey, a.tenantId, { key: apiKey }) : existing!.api_key_enc;
      const hint = apiKey ? apiKey.slice(-4) : existing!.api_key_hint;
      await withTenant(pool, a.tenantId, async (db) => {
        await db.query(
          `INSERT INTO stt_settings (tenant_id, base_url, model, api_key_enc, api_key_hint, mode, language)
           VALUES ($1, $2, $3, $4, $5, $6, $7)
           ON CONFLICT (tenant_id) DO UPDATE SET
             base_url = EXCLUDED.base_url, model = EXCLUDED.model,
             api_key_enc = EXCLUDED.api_key_enc, api_key_hint = EXCLUDED.api_key_hint,
             mode = EXCLUDED.mode, language = EXCLUDED.language, updated_at = now()`,
          [a.tenantId, baseUrl, model, enc, hint, mode, language],
        );
      });
      log('info', 'Расшифровка голосовых настроена', { tenantId: a.tenantId, mode });
      return { connected: true, mode };
    },
  );

  app.delete('/settings/stt', async (req, reply) => {
    const a = requireAuth(req);
    if (!a) return reply.code(401).send(auth401);
    await withTenant(pool, a.tenantId, async (db) => {
      await db.query(`DELETE FROM stt_settings`);
    });
    return { connected: false };
  });

  /** Расшифровать одно вложение и записать текст (или причину отказа) в него же. */
  async function one(
    tenantId: string,
    cfg: ReturnType<typeof config>,
    messageId: string,
    index: number,
    att: Att,
  ): Promise<{ text?: string; error?: SttError }> {
    const save = async (patch: Record<string, unknown>) => {
      await withTenant(pool, tenantId, async (db) => {
        await db.query(
          `UPDATE messages
              SET content = jsonb_set(content, ARRAY['attachments', $2::text],
                    (content->'attachments'->$3::int) - 'sttError' || $4::jsonb)
            WHERE id = $1`,
          [messageId, String(index), index, JSON.stringify(patch)],
        );
      });
    };

    try {
      if (!att.storageKey) throw new SttError('unsupported', 'Файл ще не завантажено');
      if (!sttFileName(att.mime ?? '', att.filename)) throw new SttError('unsupported', 'Такий формат звуку не розшифровується');
      const file = await storage.get(att.storageKey);
      if (!file) throw new SttError('unsupported', 'Файл не знайдено у сховищі');
      const text = await sttTranscribe(
        cfg,
        { bytes: file.body, mime: att.mime ?? '', ...(att.filename ? { filename: att.filename } : {}) },
        { fetchImpl: deps.fetchImpl },
      );
      // Пустой ответ — тишина или шум. Это тоже результат: повторять незачем.
      await save({ transcript: text, sttAt: new Date().toISOString() });
      return { text };
    } catch (err) {
      const e = err instanceof SttError ? err : new SttError('network', 'Розшифровка не вдалася');
      // Предел и обрыв связи пройдут сами — их не запоминаем, чтобы
      // следующая попытка состоялась. Остальное повторять бессмысленно.
      if (e.reason !== 'limit' && e.reason !== 'network') await save({ sttError: e.reason }).catch(() => undefined);
      return { error: e };
    }
  }

  app.post<{ Params: { id: string }; Body: { index?: number } }>(
    '/messages/:id/transcribe',
    async (req, reply) => {
      const a = requireAuth(req);
      if (!a) return reply.code(401).send(auth401);

      const index = Number(req.body?.index ?? 0);
      if (!Number.isInteger(index) || index < 0 || index > 20) return reply.code(400).send({ error: 'bad_index' });

      const row = await load(a.tenantId);
      if (!row || row.mode === 'off') {
        return reply.code(409).send({ error: 'stt_off', detail: 'Розшифровку не підключено — увімкніть її в «Інтеграціях».' });
      }
      const att = await withTenant(pool, a.tenantId, async (db) => {
        const { rows } = await db.query<{ att: Att | null }>(
          `SELECT m.content->'attachments'->$2::int AS att
             FROM messages m JOIN conversations c ON c.id = m.conversation_id
            WHERE m.id = $1 AND ${channelScope('c.channel_id', '$3')}`,
          [req.params.id, index, a.userId],
        );
        return rows[0]?.att ?? null;
      });
      if (!att || (att.type !== 'voice' && att.type !== 'audio')) return reply.code(404).send({ error: 'not_found' });
      if (att.transcript !== undefined) return { text: att.transcript };

      const r = await one(a.tenantId, config(a.tenantId, row), req.params.id, index, att);
      if (r.error) return reply.code(422).send({ error: r.error.reason, detail: r.error.message });
      return { text: r.text ?? '' };
    },
  );

  /*
   * Автоматическая расшифровка при открытии разговора.
   *
   * Зовётся из выдачи сообщений и не ждётся: переписка должна
   * открыться сразу, а текст под голосовым появится при следующем
   * обновлении ленты. Один разговор — одна расшифровка за раз и не
   * чаще раза в десять секунд, иначе опрос ленты превращался бы в
   * очередь одинаковых запросов к сервису.
   */
  const recent = new Map<string, number>();
  const running = new Set<string>();

  function auto(tenantId: string, conversationId: string): void {
    const last = recent.get(conversationId) ?? 0;
    if (running.has(conversationId) || Date.now() - last < 10_000) return;
    recent.set(conversationId, Date.now());
    if (recent.size > 5000) recent.clear();
    running.add(conversationId);

    void (async () => {
      const row = await load(tenantId);
      if (!row || row.mode !== 'auto') return;
      const cfg = config(tenantId, row);

      const messages = await withTenant(pool, tenantId, async (db) => {
        const { rows } = await db.query<{ id: string; atts: Att[] | null }>(
          `SELECT id, content->'attachments' AS atts
             FROM messages
            WHERE conversation_id = $1 AND direction = 'in'
              AND sent_at > now() - interval '3 days'
              AND jsonb_typeof(content->'attachments') = 'array'
            ORDER BY sent_at DESC LIMIT 40`,
          [conversationId],
        );
        return rows;
      });

      let done = 0;
      for (const m of messages) {
        for (let i = 0; i < (m.atts ?? []).length; i += 1) {
          const att = m.atts![i]!;
          if (att.type !== 'voice' && att.type !== 'audio') continue;
          if (!att.storageKey || att.transcript !== undefined || att.sttError) continue;
          if ((att.size ?? 0) > STT_MAX_BYTES) continue;
          const r = await one(tenantId, cfg, m.id, i, att);
          // Ключ не подошёл или предел исчерпан — остальные записи ждёт то же самое.
          if (r.error && (r.error.reason === 'limit' || r.error.reason === 'bad_key' || r.error.reason === 'network')) {
            log('warn', 'Расшифровка голосовых остановлена', { tenantId, reason: r.error.reason });
            return;
          }
          done += 1;
          if (done >= 3) return;
        }
      }
    })()
      .catch((err: unknown) => log('warn', 'Расшифровка голосовых не удалась', {
        error: err instanceof Error ? err.message : String(err),
      }))
      .finally(() => running.delete(conversationId));
  }

  return { auto };
}
