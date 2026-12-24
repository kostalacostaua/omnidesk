-- Канал Prom.ua: чат покупателей с компанией.
--
-- Ещё одно значение в списке разрешённых видов канала; больше ничего
-- не меняется.

BEGIN;

ALTER TABLE channels DROP CONSTRAINT IF EXISTS channels_type_check;
ALTER TABLE channels ADD CONSTRAINT channels_type_check
  CHECK (type IN ('whatsapp','whatsapp_user','instagram','messenger',
                  'telegram_bot','telegram_business','telegram_user',
                  'viber_business','webchat','custom',
                  'messenger_comments','instagram_comments','email',
                  'rozetka','prom'));

COMMIT;
