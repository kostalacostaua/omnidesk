-- Открытые линии Битрикс24.
--
-- Портал уже записан в bitrix_portals; сюда добавляется, к какой линии
-- подключён наш коннектор и включён ли он. Таблица читается до того,
-- как известен тенант (событие от Битрикса приходит по ключу в адресе),
-- поэтому секретов в ней нет: от ключа приложения хранится отпечаток,
-- по которому событие сверяется, а не сам ключ.

BEGIN;

ALTER TABLE bitrix_portals
  ADD COLUMN IF NOT EXISTS app_token_hash text,
  ADD COLUMN IF NOT EXISTS ol_line integer,
  ADD COLUMN IF NOT EXISTS ol_on boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS ol_error text;

COMMIT;
