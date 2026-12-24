-- Расшифровка голосовых: адрес сервиса, модель и ключ компании.
--
-- Ключ лежит зашифрованным, как ключи каналов и ИИ; показывается
-- только хвост. Режим: auto — расшифровывать входящие при открытии
-- разговора, manual — по кнопке, off — выключено.

BEGIN;

CREATE TABLE IF NOT EXISTS stt_settings (
  tenant_id    uuid PRIMARY KEY REFERENCES tenants(id) ON DELETE CASCADE,
  base_url     text NOT NULL,
  model        text NOT NULL,
  api_key_enc  bytea NOT NULL,
  api_key_hint text NOT NULL DEFAULT '',
  mode         text NOT NULL DEFAULT 'auto' CHECK (mode IN ('off', 'auto', 'manual')),
  language     text NOT NULL DEFAULT '',
  updated_at   timestamptz NOT NULL DEFAULT now()
);

SELECT apply_tenant_rls('stt_settings');

GRANT SELECT, INSERT, UPDATE, DELETE ON stt_settings TO app_user;

COMMIT;
