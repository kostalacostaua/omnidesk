import type { FastifyInstance } from 'fastify';
import { isApnsToken, withTenant, type Pool } from '@omnidesk/core';

/**
 * Телефоны с приложением: регистрация токена и выход.
 *
 * Приложение присылает токен при каждом входе в кабинет — Apple вправе
 * сменить его в любой момент, а старый после этого молча перестаёт
 * работать. Повторная регистрация того же токена только обновляет
 * отметку «был на связи» и владельца: телефон мог перейти к другому
 * человеку той же компании.
 */
export interface DevicesDeps {
  pool: Pool;
  requireAuth: (req: unknown) => { tenantId: string; userId: string } | null;
}

interface DeviceBody {
  platform?: string;
  kind?: string;
  token?: string;
  sandbox?: boolean;
}

export function registerDevices(app: FastifyInstance, deps: DevicesDeps): void {
  const { pool, requireAuth } = deps;
  const auth401 = { error: 'unauthorized' };

  const valid = (b: DeviceBody): { platform: 'ios'; kind: 'voip' | 'alert'; token: string } | null => {
    // Android появится вместе с приложением для него: его токены другого
    // вида, и принимать их раньше значит хранить то, чем нечем пользоваться.
    if (b.platform !== 'ios') return null;
    if (b.kind !== 'voip' && b.kind !== 'alert') return null;
    const token = String(b.token ?? '').trim().toLowerCase();
    if (!isApnsToken(token)) return null;
    return { platform: 'ios', kind: b.kind, token };
  };

  app.post<{ Body: DeviceBody }>('/devices', { bodyLimit: 4 * 1024 }, async (req, reply) => {
    const auth = requireAuth(req);
    if (!auth) return reply.code(401).send(auth401);
    const d = valid(req.body ?? {});
    if (!d) return reply.code(400).send({ error: 'bad_device' });

    await withTenant(pool, auth.tenantId, async (db) => {
      await db.query(
        `INSERT INTO app_devices (tenant_id, user_id, platform, kind, token, sandbox)
         VALUES ($1, $2, $3, $4, $5, $6)
         ON CONFLICT (tenant_id, platform, kind, token) DO UPDATE
           SET user_id = EXCLUDED.user_id, sandbox = EXCLUDED.sandbox, seen_at = now()`,
        [auth.tenantId, auth.userId, d.platform, d.kind, d.token, req.body?.sandbox === true],
      );
    });
    return { ok: true };
  });

  /* Выход из кабинета на телефоне: вызовы на него больше не идут.
     Удаляются только свои токены: чужой телефон отсюда не отключить. */
  app.delete<{ Body: DeviceBody }>('/devices', { bodyLimit: 4 * 1024 }, async (req, reply) => {
    const auth = requireAuth(req);
    if (!auth) return reply.code(401).send(auth401);
    const token = String(req.body?.token ?? '').trim().toLowerCase();
    if (!isApnsToken(token)) return reply.code(400).send({ error: 'bad_device' });

    await withTenant(pool, auth.tenantId, async (db) => {
      await db.query(
        `DELETE FROM app_devices WHERE tenant_id = $1 AND user_id = $2 AND token = $3`,
        [auth.tenantId, auth.userId, token],
      );
    });
    return { ok: true };
  });
}
