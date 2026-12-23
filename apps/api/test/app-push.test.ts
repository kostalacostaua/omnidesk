import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';

/**
 * Пуши приложению на iPhone: правила, которые не должны тихо исчезнуть.
 * Сама цепочка (регистрация → очередь → Apple) проверяется на стенде с
 * подставным сервером Apple; клиент Apple — своим тестом в core.
 */
const read = (p: string) => readFileSync(new URL(p, import.meta.url), 'utf8');
const WORKER = read('../../workers/src/notify.ts');
const SQL = read('../../../infra/postgres/migrations/056-app-devices.sql');

describe('вызов на iPhone', () => {
  const handle = WORKER.slice(WORKER.indexOf('async function handle(job: NotifyJob)'));

  // Вызов — не уведомление, которое можно выключить: без него приложение не звонит.
  it('уходит до проверки настроек оповещений', () => {
    expect(handle.indexOf('await ringPhones(job)')).toBeGreaterThan(0);
    expect(handle.indexOf('await ringPhones(job)')).toBeLessThan(handle.indexOf('if (!targets.length) return;'));
  });

  it('только как voip и только на секунды', () => {
    const ring = WORKER.slice(WORKER.indexOf('async function ringPhones'), WORKER.indexOf('async function handle(job'));
    expect(ring).toContain("type: 'voip', ttlSeconds: 45");
    expect(ring).toContain("phones(job.tenantId, 'voip'");
  });

  it('получает только тот, кому виден канал', () => {
    const who = WORKER.slice(WORKER.indexOf('async function phones('), WORKER.indexOf('async function toPhones('));
    expect(who).toContain("u.role IN ('owner', 'admin')");
    expect(who).toContain('uc.channel_id = $3::uuid');
    expect(who).toContain('NOT EXISTS (SELECT 1 FROM user_channels uc WHERE uc.user_id = d.user_id)');
  });

  it('обычным уведомлением вызов и «звонок принят» на iPhone не дублируются', () => {
    expect(WORKER).toContain("const native = call?.kind === 'ring' || call?.kind === 'end'");
  });

  it('токен удалённого приложения забывается, сбой Apple — нет', () => {
    const to = WORKER.slice(WORKER.indexOf('async function toPhones('), WORKER.indexOf('async function alertPhones('));
    expect(to).toContain('else if (r.gone) gone.push');
    expect(to).toContain('DELETE FROM app_devices WHERE id = ANY');
  });

  it('без ключа Apple всё работает как раньше', () => {
    expect(WORKER).toContain('if (!apns || !list.length) return 0;');
    expect(WORKER).toContain('if (!apns) return 0;');
  });
});

describe('таблица телефонов', () => {
  it('закрыта правилом компании и только добавляется', () => {
    expect(SQL).toContain("SELECT apply_tenant_rls('app_devices');");
    expect(SQL).toContain('CREATE TABLE IF NOT EXISTS app_devices');
    expect(SQL).not.toMatch(/ALTER TABLE|DROP /);
  });
});
