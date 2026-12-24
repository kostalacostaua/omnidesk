-- SMS через TurboSMS.
--
-- Две вещи.
--
-- 1. Подключение. Токен приносит клиент и платит TurboSMS сам; у нас он
--    лежит зашифрованным и наружу не отдаётся. Одна строка на компанию:
--    второй счёт TurboSMS у одной компании — не случай, ради которого
--    стоит усложнять выбор «с какого слать».
--
-- 2. Вид записи в ленте. SMS — сообщение клиенту, но не реплика в
--    канале диалога: оно уходит мимо WhatsApp или Telegram, ответить на
--    него нельзя, и очередь отправки канала о нём знать не должна.
--    Поэтому у него свой kind, как у заметки и звонка: ни один запрос,
--    который выбирает «переписку» (kind = 'message'), его не заденет.
--
-- Только добавление: существующие строки и столбцы не меняются.

BEGIN;

CREATE TABLE IF NOT EXISTS sms_settings (
  tenant_id   uuid PRIMARY KEY REFERENCES tenants(id) ON DELETE CASCADE,
  provider    text NOT NULL DEFAULT 'turbosms' CHECK (provider IN ('turbosms')),
  token_enc   bytea NOT NULL,
  -- Хвост токена для интерфейса: «тот ли записан» видно, сам токен — нет.
  token_hint  text NOT NULL DEFAULT '',
  -- Имя отправителя. Заводится и одобряется в кабинете TurboSMS.
  sender      text NOT NULL CHECK (char_length(sender) BETWEEN 1 AND 25),
  -- Последний отказ TurboSMS: без него «почему не уходит» выясняется
  -- только по логам сервера, куда клиент не заглянет.
  last_error  text,
  updated_at  timestamptz NOT NULL DEFAULT now()
);

SELECT apply_tenant_rls('sms_settings');

GRANT SELECT, INSERT, UPDATE, DELETE ON sms_settings TO app_user;

COMMENT ON COLUMN messages.kind IS
  'message — переписка с клиентом; note — заметка для команды; call — отметка о звонке; sms — SMS клиенту мимо канала диалога. В канал уходит только message.';

ALTER TABLE messages DROP CONSTRAINT IF EXISTS messages_kind_chk;
ALTER TABLE messages
  ADD CONSTRAINT messages_kind_chk CHECK (kind IN ('message','note','call','sms')) NOT VALID;
ALTER TABLE messages VALIDATE CONSTRAINT messages_kind_chk;

DO $$
DECLARE forced boolean;
BEGIN
  SELECT relforcerowsecurity INTO forced FROM pg_class WHERE relname = 'sms_settings';
  IF NOT forced THEN
    RAISE EXCEPTION 'sms_settings без FORCE ROW LEVEL SECURITY — изоляция не работает';
  END IF;
  RAISE NOTICE 'sms_settings: таблица создана, изоляция включена';
END $$;

COMMIT;
