-- Телефоны с установленным приложением Rozmovio.
--
-- Приложение получает от Apple (позже — от Google) токен устройства и
-- отдаёт его сюда: по нему сервер будит телефон, когда клиенту звонят.
-- Токенов у одного телефона два, и это разные механизмы:
--   voip  — вызов: будит приложение и показывает системный экран звонка;
--   alert — обычные уведомления в шторке.
--
-- Строка привязана к человеку: вызов получает только тот, кому виден
-- канал, в который звонят. Один телефон у двух компаний — две строки.
-- Изменение только добавляет таблицу: существующие не трогает и
-- блокировок на них не берёт.
CREATE TABLE IF NOT EXISTS app_devices (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id  uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  user_id    uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  platform   text NOT NULL CHECK (platform IN ('ios', 'android')),
  kind       text NOT NULL CHECK (kind IN ('voip', 'alert')),
  token      text NOT NULL CHECK (char_length(token) BETWEEN 32 AND 512),
  -- Сборка из Xcode получает токен «песочницы» Apple, из App Store —
  -- боевой. Серверы у них разные, и по чужому пуш не дойдёт.
  sandbox    boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  seen_at    timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, platform, kind, token)
);

CREATE INDEX IF NOT EXISTS app_devices_tenant_idx ON app_devices (tenant_id, platform, kind);

SELECT apply_tenant_rls('app_devices');
GRANT SELECT, INSERT, UPDATE, DELETE ON app_devices TO app_user;
