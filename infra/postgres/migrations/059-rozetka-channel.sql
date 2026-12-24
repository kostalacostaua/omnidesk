-- Канал Rozetka Маркетплейс.
--
-- Покупатели пишут продавцу по заказу или о товаре; сообщения
-- забираются опросом, ответ уходит через API продавца. В списке
-- разрешённых видов канала появляется ещё одно значение — больше
-- ничего не меняется.

BEGIN;

ALTER TABLE channels DROP CONSTRAINT IF EXISTS channels_type_check;
ALTER TABLE channels ADD CONSTRAINT channels_type_check
  CHECK (type IN ('whatsapp','whatsapp_user','instagram','messenger',
                  'telegram_bot','telegram_business','telegram_user',
                  'viber_business','webchat','custom',
                  'messenger_comments','instagram_comments','email',
                  'rozetka'));

COMMIT;
