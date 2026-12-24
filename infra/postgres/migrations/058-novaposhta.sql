-- Нова пошта.
--
-- 1. Ключи. У компании их может быть несколько — по одному на
--    отправителя (ФОП, склад, магазин). Ключ лежит зашифрованным;
--    рядом — откуда этот отправитель шлёт: его контактное лицо, город
--    и отделение. Без них накладную не создать, поэтому они хранятся
--    вместе с ключом, а не спрашиваются каждый раз.
--
-- 2. Посылки клиента. Накладная, созданная из диалога или привязанная
--    оператором к клиенту руками. Посылки, найденные по телефону среди
--    отправок компании, сюда не пишутся: это не наши данные, а взгляд
--    на кабинет Новой почты, и устаревать у нас им незачем.
--
-- Только добавление: существующие таблицы не меняются.

BEGIN;

CREATE TABLE IF NOT EXISTS np_accounts (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id   uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  title       text NOT NULL CHECK (char_length(title) BETWEEN 1 AND 60),
  key_enc     bytea NOT NULL,
  key_hint    text NOT NULL DEFAULT '',
  -- senderRef, senderName, contactRef, contactName, phone,
  -- cityRef, cityName, warehouseRef, warehouseName.
  sender      jsonb NOT NULL DEFAULT '{}'::jsonb,
  last_error  text,
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS np_accounts_tenant_idx ON np_accounts (tenant_id, created_at);

SELECT apply_tenant_rls('np_accounts');
GRANT SELECT, INSERT, UPDATE, DELETE ON np_accounts TO app_user;

CREATE TABLE IF NOT EXISTS np_parcels (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id   uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  contact_id  uuid NOT NULL REFERENCES contacts(id) ON DELETE CASCADE,
  number      text NOT NULL CHECK (number ~ '^[0-9]{11,20}$'),
  -- Каким ключом создана. Ключ могут удалить — посылка остаётся.
  account_id  uuid REFERENCES np_accounts(id) ON DELETE SET NULL,
  source      text NOT NULL CHECK (source IN ('created', 'manual')),
  created_by  uuid REFERENCES users(id) ON DELETE SET NULL,
  created_at  timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, contact_id, number)
);

SELECT apply_tenant_rls('np_parcels');
GRANT SELECT, INSERT, UPDATE, DELETE ON np_parcels TO app_user;

DO $$
DECLARE t text; forced boolean;
BEGIN
  FOREACH t IN ARRAY ARRAY['np_accounts', 'np_parcels'] LOOP
    SELECT relforcerowsecurity INTO forced FROM pg_class WHERE relname = t;
    IF NOT forced THEN
      RAISE EXCEPTION '% без FORCE ROW LEVEL SECURITY — изоляция не работает', t;
    END IF;
  END LOOP;
  RAISE NOTICE 'Нова пошта: таблицы созданы, изоляция включена';
END $$;

COMMIT;
