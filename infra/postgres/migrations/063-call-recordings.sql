-- Миграция 063 — запись разговоров.
--
-- Две таблицы. Первая — настройка компании: записывать ли и где
-- хранить. Вторая — сами записи: одна строка на звонок.
--
-- Запись привязана к звонку его идентификатором, а не к строке
-- сообщения-отметки: файл от браузера может прийти раньше, чем о конце
-- звонка сообщит Meta и отметка появится в ленте. Свести их по
-- идентификатору звонка можно в любом порядке.
--
-- storage_key пустеет, когда файл ушёл в CRM и у нас удалён: строка
-- остаётся, чтобы в журнале было видно, что запись была и где она.
--
-- Идемпотентна.

BEGIN;

CREATE TABLE IF NOT EXISTS call_settings (
  tenant_id  uuid PRIMARY KEY REFERENCES tenants(id) ON DELETE CASCADE,
  record     boolean NOT NULL DEFAULT false,
  keep       text NOT NULL DEFAULT 'both' CHECK (keep IN ('both', 'crm')),
  updated_at timestamptz NOT NULL DEFAULT now()
);

SELECT apply_tenant_rls('call_settings');
GRANT SELECT, INSERT, UPDATE, DELETE ON call_settings TO app_user;

CREATE TABLE IF NOT EXISTS call_recordings (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  call_id         text NOT NULL,
  conversation_id uuid NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
  channel_id      uuid NOT NULL,
  user_id         uuid,
  direction       text NOT NULL DEFAULT 'in' CHECK (direction IN ('in', 'out')),
  storage_key     text,
  mime            text NOT NULL,
  bytes           integer NOT NULL,
  seconds         integer NOT NULL,
  crm_status      text NOT NULL DEFAULT 'none'
                  CHECK (crm_status IN ('none', 'pending', 'sent', 'failed', 'no_record')),
  crm_kind        text,
  crm_ref         text,
  crm_error       text,
  crm_at          timestamptz,
  created_at      timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, call_id)
);

CREATE INDEX IF NOT EXISTS call_recordings_conv_idx ON call_recordings (conversation_id);

SELECT apply_tenant_rls('call_recordings');
GRANT SELECT, INSERT, UPDATE, DELETE ON call_recordings TO app_user;

COMMIT;
