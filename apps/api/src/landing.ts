import type { FastifyInstance, FastifyReply } from 'fastify';
import { withSystem, type Pool } from '@omnidesk/core';
import { THEME_JS } from './theme.js';
import type { Mailer } from './mailer.js';

/**
 * Промо-страница Rozmovio.
 *
 * Отдаётся тем же процессом, что и приложение: отдельный сайт на этом
 * этапе означал бы второй деплой и второй домен в настройках.
 *
 * Страница собрана по утверждённому прототипу: «живая стена» из плиток
 * кабинета в движении, рабочее место, которое можно нажимать, каналы,
 * ответы про данные, цена и заявка. Стили у неё свои, отдельные от
 * кабинета: общая с ним только палитра по смыслу и выбор темы.
 * Данные в плитках и в рабочем месте вымышленные.
 *
 * ⚠️ Внутри шаблонной строки НЕЛЬЗЯ использовать обратные слэши: они
 * съедаются компилятором, и до браузера доезжает не то, что написано.
 * За этим следит scripts/check-ui.mjs.
 *
 * Язык. По умолчанию — по языку браузера: украинский для uk и ru,
 * английский для остальных. Выбор человека сохраняется и побеждает.
 * Тексты лежат в одном словаре T внизу страницы: так видно, что
 * перевод не забыт, и не приходится искать строки по разметке.
 */

const NL = String.fromCharCode(10);

/**
 * Словарь страницы.
 *
 * Лежит здесь, а не внутри её скрипта, по одной причине: страница
 * собирается с текстом на сервере. Поисковику и — что важнее —
 * читалкам ИИ мы отдаём готовый HTML, а не пустые узлы, которые
 * наполнит JavaScript: они его в большинстве своём не выполняют.
 *
 * Оба языка рядом, ключ к ключу. Ключи с приставкой раздела (top, desk,
 * channels, trust, price, start) стоят в разметке; с приставкой j — их
 * просит скрипт: реплики вымышленных клиентов и подписи, которые он
 * рисует сам.
 */
export const LAND_T: Record<string, Record<string, string>> = {
  uk: {
    "top.1": "Головна навігація",
    "top.2": "Кабінет",
    "top.3": "Канали",
    "top.4": "Безпека",
    "top.5": "Ціна",
    "top.6": "Мова",
    "top.7": "Перемкнути тему: світла або темна",
    "top.8": "Увійти",
    "top.9": "Спробувати",
    "top.10": "Сім каналів. Одна черга.",
    "top.11": "Instagram, WhatsApp, Telegram, Viber, Messenger і чат на сайті сходяться в одну спільну чергу. Видно, хто з команди взяв розмову і хто з клієнтів чекає надто довго.",
    "top.12": "Спробувати 14 днів безкоштовно",
    "top.13": "Подивитися кабінет",
    "top.14": "Без картки. Перший канал підключається за 10 хвилин.",
    "top.15": "Компоненти кабінету Rozmovio в русі, дані вигадані",
    "top.16": "Черга",
    "top.17": "чекають",
    "top.18": "Відкриті",
    "top.19": "Мої",
    "top.20": "Вільні",
    "top.21": "Андрій чекає",
    "top.22": "Вигляд",
    "top.23": "Світлий",
    "top.24": "Світла тема",
    "top.25": "Темна тема",
    "top.26": "Код із листа замість пароля",
    "top.27": "Надіслати",
    "top.28": "Надсилаємо",
    "top.29": "Надіслано",
    "top.30": "На зміні",
    "top.31": "з 4 операторів",
    "top.32": "О",
    "top.33": "Олена",
    "top.34": "М",
    "top.35": "Марта",
    "top.36": "Д",
    "top.37": "Денис",
    "top.38": "К",
    "top.39": "Костянтин",
    "top.40": "Підключення Instagram",
    "top.41": "Крок 1 з 3",
    "top.42": "Увійти через Facebook",
    "top.43": "Обрати сторінку",
    "top.44": "Повідомлення йдуть",
    "top.45": "Шаблони відповідей",
    "top.46": "/доставка",
    "top.47": "/оплата",
    "top.48": "/обмін",
    "top.49": "/графік",
    "top.50": "Чернетка ШІ",
    "top.51": "бачить лише оператор",
    "top.52": "Відкинути",
    "top.53": "І",
    "top.54": "Коли буде доставка?",
    "top.55": "Уже у вашому місті, ТТН надішлю за хвилину",
    "top.56": "Дякую, чекаю!",
    "top.57": "Напишіть відповідь…",
    "top.58": "Обіцяємо відповісти за",
    "top.59": "10 хв",
    "top.60": "розмов закрито",
    "top.61": "Розмов за день",
    "top.62": "Повідомлення в Direct",
    "top.63": "На назву компанії",
    "top.64": "Статус розмови",
    "top.65": "В роботі",
    "top.66": "Нова",
    "top.67": "Очікує оплату",
    "top.68": "Закрита",
    "desk.1": "Ті самі деталі, зібрані в робоче місце",
    "desk.2": "Це можна натискати. Оберіть розмову, попросіть чернетку, надішліть відповідь, і черга сама покаже наступного, хто чекає.",
    "desk.3": "Чекають на відповідь",
    "desk.4": "Відповідь за клієнтом",
    "channels.1": "Звідки приходять повідомлення",
    "channels.2": "Клієнт пише туди, куди звик, і нічого нового не помічає. Ви відповідаєте зі скриньки, а відповідь іде в той самий месенджер від вашого акаунта.",
    "channels.4": "Повідомлення бізнес-акаунту, відповіді з імені акаунта, історії та реакції.",
    "channels.5": "Повідомлення сторінці. Відповідь оператора доходить і через добу.",
    "channels.6": "працює",
    "channels.7": "Номер компанії через Cloud API. Поза вікном 24 годин — погоджені шаблони. Дзвінки клієнтів приймаєте в кабінеті.",
    "channels.8": "Viber для бізнесу",
    "channels.9": "Клієнти пишуть на назву компанії. Підключення через офіційного партнера.",
    "channels.10": "Telegram-бот",
    "channels.11": "Клієнти пишуть боту компанії. Фото, файли, голосові, реакції.",
    "channels.12": "Telegram за номером",
    "channels.13": "Ваш особистий номер як канал: вхід по QR, переписки й дзвінки приходять у скриньку.",
    "channels.14": "Чат на сайті",
    "channels.15": "Один рядок коду — і кнопка чату на ваших сторінках. Переписка одразу в скриньці.",
    "channels.16": "Свій канал",
    "channels.17": "Маркетплейс, застосунок чи форма через API.",
    "calls.1": "Дзвінки там само, де переписка",
    "calls.2": "Клієнт натискає кнопку дзвінка у WhatsApp чи Telegram, а оператор відповідає в кабінеті, через мікрофон браузера. Окремий телефон чи застосунок для цього не потрібні.",
    "calls.3": "WhatsApp Business",
    "calls.4": "Вхідні дзвінки на номер компанії безкоштовні. Клієнту можна подзвонити й першим — після його згоди, яку кабінет запросить сам; хвилини таких дзвінків тарифікує Meta.",
    "calls.5": "Telegram за номером",
    "calls.6": "Дзвінки на підключений номер приходять у кабінет, а набрати клієнта можна просто з розмови.",
    "calls.7": "Вхідний на весь екран",
    "calls.8": "Коли дзвонять, кабінет показує виклик на весь екран: хто дзвонить і з якого каналу. Прийняти чи відхилити — одна кнопка.",
    "calls.14": "Сповіщення на телефон",
    "calls.15": "Кабінет закритий — про дзвінок повідомить сповіщення на телефоні. Пропущений дзвінок піднімає розмову в черзі.",
    "calls.9": "Картка клієнта під рукою",
    "calls.10": "Під час розмови поруч відкрита форма клієнта з усім, що вже відомо. Імʼя, пошту й нотатку про домовленості записуєте одразу, поки говорите.",
    "calls.11": "Журнал дзвінків",
    "calls.12": "Коли дзвонили, хто говорив і скільки тривала розмова — в окремому розділі та у стрічці самої розмови.",
    "calls.13": "Дзвінки WhatsApp і Telegram у кабінеті",
    "trust.1": "Ви відкриваєте нам листування з клієнтами. Ось що ми з ним робимо",
    "trust.2": "Хто бачить переписку",
    "trust.3": "Тільки ваша команда. Ролей чотири: власник, адміністратор, оператор і спостерігач. У журналі видно, хто відкривав розмову і хто вивантажував дані.",
    "trust.4": "Що саме ви нам відкриваєте",
    "trust.5": "Повідомлення того бізнес-акаунта, який підключили, і більше нічого. Пароля від Facebook чи Instagram ми не бачимо. Забрати доступ можна будь-коли.",
    "trust.6": "Як це зберігається",
    "trust.7": "Ключі доступу до каналів зашифровані (AES-256-GCM), окремим ключем для кожної компанії. Дані компаній розділені на рівні бази.",
    "trust.8": "Де лежать дані",
    "trust.9": "На серверах Railway у Нідерландах і США. Листи з кодом входу надсилає Resend, платежі приймає Paddle, дані картки до нас не потрапляють.",
    "trust.10": "Що бачить ШІ",
    "trust.11": "Нічого, доки ви його не ввімкнете. Після цього лише ту розмову, для якої оператор попросив чернетку. Вимкнути можна однією кнопкою.",
    "trust.12": "Якщо ви підете",
    "trust.13": "Вимкнули канал, і повідомлення перестають надходити одразу. Закрили акаунт, і ми видаляємо дані протягом 30 днів та підтверджуємо листом.",
    "price.1": "Одна ціна на компанію",
    "price.2": "Не залежить від кількості каналів, повідомлень чи клієнтів. Перші 14 днів безкоштовно і без картки.",
    "price.3": "Щомісяця",
    "price.4": "За рік",
    "price.5": "на місяць, до 10 операторів у ціні",
    "price.6": "на місяць при оплаті за рік",
    "price.7": "Скільки людей відповідає клієнтам?",
    "price.8": "Менше операторів",
    "price.9": "Більше операторів",
    "price.10": "Усі канали, без доплат за кожен",
    "price.11": "10 операторів у ціні, кожен наступний 5 $ на місяць",
    "price.12": "Сценарії, шаблони, звіти, чернетки ШІ",
    "price.13": "Віджет у Zoho CRM, Pipedrive і Бітрікс24",
    "price.14": "Підтримка українською",
    "price.15": "Чернетки ШІ працюють на ключі вашого провайдера, йому ви платите самі. Meta бере плату за шаблонні повідомлення WhatsApp Business, коли компанія пише клієнтові першою.",
    "price.16": "Оплата карткою або рахунком. Скасувати можна будь-коли — доступ триває до кінця оплаченого періоду.",
    "price.17": "Корпоративний",
    "price.18": "Від 15 місць: ціна за місце, оплата рахунком, договір і закривні документи.",
    "price.19": "Написати нам",
    "price.20": "Чи помітять щось клієнти?",
    "price.21": "Ні. Вони пишуть туди ж, куди й писали, і бачать відповідь від вашого акаунта.",
    "price.22": "Що буде зі старою перепискою?",
    "price.23": "У скриньку потрапляє все, що прийшло після підключення. Попередня історія лишається у месенджері й нікуди не зникає.",
    "price.24": "Чи можна відповідати з телефона?",
    "price.25": "Так. Кабінет відкривається у браузері телефона, його можна додати на головний екран і ввімкнути сповіщення.",
    "price.26": "Що буде, коли 14 днів закінчаться?",
    "price.27": "Нічого не спишеться: картки ми не просили. Щоб працювати далі, оберете період оплати.",
    "start.1": "Підключіть один канал і подивіться на свою чергу",
    "start.2": "14 днів, без картки. Залиште пошту — надішлю доступ і допоможу підключити перший канал.",
    "start.3": "Робоча пошта",
    "start.4": "Надіслати заявку",
    "start.5": "Заявку отримано",
    "start.6": "Напишу протягом робочого дня. Пошту не передаю нікому.",
    "start.7": "KL Systems, ФОП Сластін Костянтин Віталійович · Україна",
    "start.8": "Конфіденційність",
    "start.9": "Умови",
    "start.10": "Повернення коштів",
    "start.11": "Видалення даних",
    "j.1": "Темний",
    "j.2": "Андрій Павленко",
    "j.3": "АП",
    "j.4": "Можна перенести на четвер?",
    "j.5": "Ігор",
    "j.6": "ІГ",
    "j.7": "Марина К.",
    "j.8": "МК",
    "j.9": "Сукня з допису є в розмірі M?",
    "j.10": "Школа «Крок»",
    "j.11": "ШК",
    "j.12": "Договір підписали, надсилаю скан",
    "j.13": "Олена Ковальчук",
    "j.14": "ОК",
    "j.15": "Надішліть рахунок на ФОП",
    "j.16": "ДН",
    "j.17": "Є в наявності чорний?",
    "j.18": "Тарас Мельник",
    "j.19": "ТМ",
    "j.20": "ТТН так і не прийшла",
    "j.21": "відповіли",
    "j.22": "Крок",
    "j.23": "з 3",
    "j.24": "Готово",
    "j.25": "Доброго дня, Ігоре! Замовлення 4821 учора передали Новій пошті, воно вже у вашому місті.",
    "j.26": "ТТН 2045 0001 8842 16",
    "j.27": "хв",
    "j.28": "Львів",
    "j.29": "Добрий день! Записаний на завтра на 10:00.",
    "j.30": "Доброго дня, Андрію! Так, на четвер є вільний час о 10:00 і о 14:30. Який зручніший?",
    "j.31": "Постійний клієнт, третій запис цього року.",
    "j.32": "Харків",
    "j.33": "Добрий день. Замовлення 4821 оформив у понеділок, досі не приїхало. Коли буде доставка?",
    "j.34": "Доброго дня, Ігоре! Замовлення 4821 учора передали Новій пошті, воно вже у вашому місті. Номер накладної надішлю за хвилину.",
    "j.35": "Замовлення 4821, сірий светр L, 2 450 грн.",
    "j.36": "Instagram, коментар",
    "j.37": "не вказано",
    "j.38": "Київ",
    "j.39": "Нова колекція вже в магазині",
    "j.40": "Доброго дня, Марино! Так, M є. Відкласти на вас до вечора?",
    "j.41": "Пише вперше.",
    "j.42": "Договір підписали, надсилаю скан.",
    "j.43": "Дякуємо! Скан отримали, рахунок надішлемо сьогодні до кінця дня.",
    "j.44": "Договір на навчальний рік.",
    "j.45": "Одеса",
    "j.46": "Рахунок надіслала, перевірте пошту.",
    "j.47": "Оплата за рахунком.",
    "j.48": "Ви:",
    "j.49": "Черга розібрана",
    "j.50": "Усім відповіли. Нове повідомлення зʼявиться тут само.",
    "j.51": "До черги",
    "j.52": "Розмова ваша",
    "j.53": "Взяти собі",
    "j.54": "Допис в Instagram",
    "j.55": "чекає",
    "j.56": "Відповідь",
    "j.57": "Телефон",
    "j.58": "Місто",
    "j.59": "Статус",
    "j.60": "Відповіли",
    "j.61": "Чекає",
    "j.62": "Нотатка команди",
    "j.63": "Порахуємо разом",
    "j.64": "Для команд від 15 людей корпоративний тариф: ціна за місце, оплата рахунком, договір і закривні документи.",
    "j.65": "на місяць при оплаті за рік,",
    "j.66": "на місяць,",
    "j.67": "до 10 операторів у ціні",
    "j.68": "10 операторів у ціні і ще",
    "j.69": "по 5 $",
    "pr.eseed": "Корпоративний тариф. Людей у команді: ",
    "e.mail": "Вкажіть коректну пошту",
    "e.net": "Не вдалося надіслати. Спробуйте ще раз або напишіть на support@rozmovio.com",
    "e.rate": "Заявку з цієї пошти вже отримано. Я відповім найближчим часом.",
    "tr.okp": "Дякую! Напишу вам на вказану пошту протягом робочого дня.",
  },
  en: {
    "top.1": "Main navigation",
    "top.2": "Workspace",
    "top.3": "Channels",
    "top.4": "Security",
    "top.5": "Pricing",
    "top.6": "Language",
    "top.7": "Switch theme: light or dark",
    "top.8": "Sign in",
    "top.9": "Try it",
    "top.10": "Seven channels. One queue.",
    "top.11": "Instagram, WhatsApp, Telegram, Viber, Messenger and the chat on your website flow into one shared queue. You see who on the team took a conversation and which customer has been waiting too long.",
    "top.12": "Try 14 days free",
    "top.13": "See the workspace",
    "top.14": "No card. The first channel connects in 10 minutes.",
    "top.15": "Rozmovio workspace components in motion, sample data",
    "top.16": "Queue",
    "top.17": "waiting",
    "top.18": "Open",
    "top.19": "Mine",
    "top.20": "Unassigned",
    "top.21": "Andriy is waiting",
    "top.22": "Appearance",
    "top.23": "Light",
    "top.24": "Light theme",
    "top.25": "Dark theme",
    "top.26": "A code from an email instead of a password",
    "top.27": "Send",
    "top.28": "Sending",
    "top.29": "Sent",
    "top.30": "On shift",
    "top.31": "of 4 operators",
    "top.32": "O",
    "top.33": "Olena",
    "top.34": "M",
    "top.35": "Marta",
    "top.36": "D",
    "top.37": "Denys",
    "top.38": "K",
    "top.39": "Kostiantyn",
    "top.40": "Connecting Instagram",
    "top.41": "Step 1 of 3",
    "top.42": "Log in with Facebook",
    "top.43": "Choose a page",
    "top.44": "Messages are coming in",
    "top.45": "Reply templates",
    "top.46": "/delivery",
    "top.47": "/payment",
    "top.48": "/exchange",
    "top.49": "/hours",
    "top.50": "AI draft",
    "top.51": "only the operator sees it",
    "top.52": "Discard",
    "top.53": "I",
    "top.54": "When will it be delivered?",
    "top.55": "It is already in your city, I will send the tracking number in a minute",
    "top.56": "Thanks, waiting!",
    "top.57": "Write a reply…",
    "top.58": "We promise to reply within",
    "top.59": "10 min",
    "top.60": "conversations closed",
    "top.61": "Conversations per day",
    "top.62": "Direct messages",
    "top.63": "To the company name",
    "top.64": "Conversation status",
    "top.65": "In progress",
    "top.66": "New",
    "top.67": "Awaiting payment",
    "top.68": "Closed",
    "desk.1": "The same parts, assembled into a workspace",
    "desk.2": "You can click this. Pick a conversation, ask for a draft, send the reply, and the queue will show who is waiting next.",
    "desk.3": "Waiting for a reply",
    "desk.4": "Waiting on the customer",
    "channels.1": "Where messages come from",
    "channels.2": "The customer writes where they always have and notices nothing new. You reply from the inbox, and the reply goes to the same messenger from your account.",
    "channels.4": "Messages to the business account, replies in the account name, stories and reactions.",
    "channels.5": "Messages to the page. The operator reply arrives even a day later.",
    "channels.6": "live",
    "channels.7": "The company number through Cloud API. Outside the 24-hour window, approved templates. Customer calls are answered in the workspace.",
    "channels.8": "Viber for Business",
    "channels.9": "Customers write to the company name. Connected through an official partner.",
    "channels.10": "Telegram bot",
    "channels.11": "Customers write to the company bot. Photos, files, voice messages, reactions.",
    "channels.12": "Telegram by number",
    "channels.13": "Your personal number as a channel: log in by QR, conversations and calls arrive in the inbox.",
    "channels.14": "Website chat",
    "channels.15": "One line of code and a chat button appears on your pages. The conversation is in the inbox right away.",
    "channels.16": "Your own channel",
    "channels.17": "A marketplace, an app or a form through the API.",
    "calls.1": "Calls live where the conversation is",
    "calls.2": "The customer taps the call button in WhatsApp or Telegram, and the agent answers in the workspace through the browser microphone. No separate phone or app is needed.",
    "calls.3": "WhatsApp Business",
    "calls.4": "Incoming calls to the company number are free. You can also call a customer first, once they agree — the workspace asks for that consent itself; Meta charges for the minutes of such calls.",
    "calls.5": "Telegram by number",
    "calls.6": "Calls to the connected number arrive in the workspace, and you can call a customer straight from the conversation.",
    "calls.7": "Incoming calls take the full screen",
    "calls.8": "When someone calls, the workspace shows the call full screen: who is calling and on which channel. Accept or decline with one button.",
    "calls.14": "A notification on the phone",
    "calls.15": "With the workspace closed, a notification on the phone tells you about the call. A missed call moves the conversation up the queue.",
    "calls.9": "The customer card at hand",
    "calls.10": "During the call a customer form sits next to it, filled with everything already known. You write down the name, the email and a note on what was agreed while you talk.",
    "calls.11": "Call history",
    "calls.12": "When the call happened, who talked and for how long — in a separate section and in the conversation itself.",
    "calls.13": "WhatsApp and Telegram calls in the workspace",
    "trust.1": "You open your customer conversations to us. Here is what we do with them",
    "trust.2": "Who sees the conversations",
    "trust.3": "Only your team. There are four roles: owner, administrator, operator and observer. The log shows who opened a conversation and who exported data.",
    "trust.4": "What exactly you open to us",
    "trust.5": "The messages of the business account you connected, and nothing else. We never see your Facebook or Instagram password. You can revoke access at any time.",
    "trust.6": "How it is stored",
    "trust.7": "Channel access keys are encrypted (AES-256-GCM) with a separate key for each company. Company data is separated at the database level.",
    "trust.8": "Where the data lives",
    "trust.9": "On Railway servers in the Netherlands and the United States. Sign-in emails are sent by Resend, payments are handled by Paddle, card details never reach us.",
    "trust.10": "What the AI sees",
    "trust.11": "Nothing until you turn it on. After that, only the conversation an operator asked a draft for. It turns off with one button.",
    "trust.12": "If you leave",
    "trust.13": "Turn a channel off and messages stop arriving immediately. Close the account and we delete the data within 30 days and confirm by email.",
    "price.1": "One price per company",
    "price.2": "It does not depend on the number of channels, messages or customers. The first 14 days are free, no card needed.",
    "price.3": "Monthly",
    "price.4": "Yearly",
    "price.5": "per month, up to 10 operators included",
    "price.6": "per month, billed yearly",
    "price.7": "How many people reply to customers?",
    "price.8": "Fewer operators",
    "price.9": "More operators",
    "price.10": "All channels, no extra charge for each",
    "price.11": "10 operators included, each additional one is $5 per month",
    "price.12": "Scenarios, templates, reports, AI drafts",
    "price.13": "Widget in Zoho CRM, Pipedrive and Bitrix24",
    "price.14": "Support in Ukrainian and English",
    "price.15": "AI drafts run on your own provider key, and you pay the provider yourself. Meta charges for WhatsApp Business template messages when the company writes to the customer first.",
    "price.16": "Pay by card or invoice. Cancel any time — access lasts until the end of the paid period.",
    "price.17": "Enterprise",
    "price.18": "From 15 seats: a price per seat, payment by invoice, a contract and closing documents.",
    "price.19": "Write to us",
    "price.20": "Will customers notice anything?",
    "price.21": "No. They write where they always have and see the reply from your account.",
    "price.22": "What happens to old conversations?",
    "price.23": "Everything that arrives after connection lands in the inbox. Earlier history stays in the messenger and does not go anywhere.",
    "price.24": "Can I reply from a phone?",
    "price.25": "Yes. The workspace opens in the phone browser, you can add it to the home screen and turn on notifications.",
    "price.26": "What happens when the 14 days end?",
    "price.27": "Nothing is charged: we never asked for a card. To keep working, you choose a billing period.",
    "start.1": "Connect one channel and look at your own queue",
    "start.2": "14 days, no card. Leave your email — I will send access and help you connect the first channel.",
    "start.3": "Work email",
    "start.4": "Send request",
    "start.5": "Request received",
    "start.6": "I will write within one business day. I do not share your email with anyone.",
    "start.7": "KL Systems, FOP Slastin Kostiantyn Vitaliiovych · Ukraine",
    "start.8": "Privacy",
    "start.9": "Terms",
    "start.10": "Refunds",
    "start.11": "Data deletion",
    "j.1": "Dark",
    "j.2": "Andriy Pavlenko",
    "j.3": "AP",
    "j.4": "Can we move it to Thursday?",
    "j.5": "Ihor",
    "j.6": "IH",
    "j.7": "Maryna K.",
    "j.8": "MK",
    "j.9": "Is the dress from the post available in M?",
    "j.10": "Krok School",
    "j.11": "KS",
    "j.12": "We signed the contract, sending the scan",
    "j.13": "Olena Kovalchuk",
    "j.14": "OK",
    "j.15": "Send an invoice for the sole proprietor",
    "j.16": "DN",
    "j.17": "Do you have it in black?",
    "j.18": "Taras Melnyk",
    "j.19": "TM",
    "j.20": "The tracking number never arrived",
    "j.21": "replied",
    "j.22": "Step",
    "j.23": "of 3",
    "j.24": "Done",
    "j.25": "Hello Ihor! Order 4821 was handed to the courier yesterday and is already in your city.",
    "j.26": "Tracking no. 2045 0001 8842 16",
    "j.27": "min",
    "j.28": "Lviv",
    "j.29": "Hello! I am booked for tomorrow at 10:00.",
    "j.30": "Hello Andriy! Yes, Thursday has free slots at 10:00 and 14:30. Which one suits you better?",
    "j.31": "A regular customer, third booking this year.",
    "j.32": "Kharkiv",
    "j.33": "Hello. I placed order 4821 on Monday and it still has not arrived. When will it be delivered?",
    "j.34": "Hello Ihor! Order 4821 was handed to the courier yesterday and is already in your city. I will send the tracking number in a minute.",
    "j.35": "Order 4821, grey sweater L, 2,450 UAH.",
    "j.36": "Instagram, comment",
    "j.37": "not provided",
    "j.38": "Kyiv",
    "j.39": "The new collection is in store",
    "j.40": "Hello Maryna! Yes, M is in stock. Shall I hold it for you until the evening?",
    "j.41": "First-time contact.",
    "j.42": "We signed the contract, sending the scan.",
    "j.43": "Thank you! We received the scan and will send the invoice by the end of the day.",
    "j.44": "A contract for the school year.",
    "j.45": "Odesa",
    "j.46": "I sent the invoice, please check your email.",
    "j.47": "Payment by invoice.",
    "j.48": "You:",
    "j.49": "The queue is clear",
    "j.50": "Everyone has a reply. A new message will appear right here.",
    "j.51": "Back to the queue",
    "j.52": "The conversation is yours",
    "j.53": "Take it",
    "j.54": "Instagram post",
    "j.55": "waiting",
    "j.56": "Reply",
    "j.57": "Phone",
    "j.58": "City",
    "j.59": "Status",
    "j.60": "Replied",
    "j.61": "Waiting",
    "j.62": "Team note",
    "j.63": "Let us work it out together",
    "j.64": "For teams of 15 or more there is an enterprise plan: a price per seat, payment by invoice, a contract and closing documents.",
    "j.65": "per month, billed yearly,",
    "j.66": "per month,",
    "j.67": "up to 10 operators included",
    "j.68": "10 operators included and",
    "j.69": "more at $5 each",
    "pr.eseed": "Enterprise plan. People on the team: ",
    "e.mail": "Enter a valid email",
    "e.net": "Could not send. Try again or write to support@rozmovio.com",
    "e.rate": "A request from this email is already in. I will reply shortly.",
    "tr.okp": "Thank you! I will write to that address within one business day.",
  },
};

export const LANDING_HTML = `<!DOCTYPE html>
<html lang="uk">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Rozmovio — всі переписки з клієнтами в одному вікні</title>
<meta name="description" content="Telegram, Instagram Direct, Messenger, WhatsApp і чат на сайті в одній скриньці. Працює у браузері та вбудовується у Zoho CRM, Pipedrive чи Бітрікс24.">
<meta property="og:title" content="Rozmovio — одна скринька для всіх переписок з клієнтами">
<meta property="og:description" content="Месенджери і чат на сайті в одному вікні. У браузері або всередині вашої CRM. 14 днів безкоштовно.">
<meta property="og:type" content="website">
<link rel="icon" type="image/svg+xml" href="/favicon.svg">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Onest:wght@400;500;600;700&family=Unbounded:wght@500;600;700&family=JetBrains+Mono:wght@500&display=swap" rel="stylesheet">
<script data-theme-boot>${THEME_JS}</script>
<style>
/* Layout: a living wall of soft tiles — every Rozmovio component moves on its own —
   then the same pieces assembled into a working inbox, then quiet left-aligned sections.
   One accent gradient, neutral greys, one solid contrast tile. Motion is spring-based. */
:root{
  --bg:#F5F6F3;--tile:#EBECE8;--card:#FFFFFF;--ink:#0E0F0C;--ink2:#6A6D66;--ink3:#A2A59E;--line:rgba(14,15,12,.09);
  --solid:#121310;--on-solid:#FFFFFF;--on-solid2:#9C9F98;
  --hero:#121310;--on-hero:#FFFFFF;--on-hero2:#9C9F98;--hero-sh:0 0 0 0 transparent;--mine:#121310;--on-mine:#FFFFFF;--well:#EBECE8;--tgl-h:var(--tile);
  --a1:#18C964;--a2:#B8F03C;--on-a:#06240F;--a:#1DBF5F;
  --wait:#FF7A45;--on-wait:#2A0E02;--ai:#7C5CFF;--bad:#E5484D;
  --c-ig:#E0399B;--c-ms:#2F7BFF;--c-wa:#25C165;--c-vb:#7C5CFF;--c-tg:#2EA8FF;--c-ml:#F29D38;--c-wb:#14B8A6;--c-api:#6A6D66;
  --sh:0 1px 2px rgba(14,15,12,.05),0 12px 28px -14px rgba(14,15,12,.16);
  --nav:rgba(255,255,255,.72);
  --display:"Unbounded","Onest",system-ui,sans-serif;
  --text:"Onest",system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;
  --ease:cubic-bezier(.22,.8,.2,1);--spring:cubic-bezier(.34,1.5,.5,1);
  --grad:linear-gradient(95deg,var(--a1),var(--a2));
  --gl:max(16px,env(safe-area-inset-left,0px));--gr:max(16px,env(safe-area-inset-right,0px));
}
@supports (transition-timing-function:linear(0,1)){:root{
  --spring:linear(0,.009,.035 2.1%,.141,.281 6.7%,.723 12.9%,.938 16.7%,1.017,1.077,1.121,1.149 24.3%,1.159,1.163,1.161,1.154 29.9%,1.129 32.8%,1.051 39.6%,1.017 43.1%,.991,.977 51%,.974 53.8%,.975 57.1%,.997 69.8%,1.003 76.9%,1.004 83.8%,1)}}
@media (prefers-color-scheme:dark){:root:not([data-theme="light"]){color-scheme:dark;
  --bg:#0B0C0A;--tile:#161714;--card:#22241F;--ink:#F3F4EF;--ink2:#A2A59D;--ink3:#6C6F67;--line:rgba(255,255,255,.09);
  --solid:#F3F4EF;--on-solid:#0E0F0C;--on-solid2:#6A6D66;--hero:color-mix(in srgb,var(--a1) 13%,#171915);--on-hero:#F3F4EF;--on-hero2:#A2A59D;--hero-sh:inset 0 0 0 1px color-mix(in srgb,var(--a1) 30%,transparent);--mine:color-mix(in srgb,var(--a1) 26%,#1B1D19);--on-mine:#F3F4EF;--well:#30332C;--sh:0 1px 0 rgba(255,255,255,.04) inset;--nav:rgba(28,30,26,.72)}}
:root[data-theme="dark"]{color-scheme:dark;
  --bg:#0B0C0A;--tile:#161714;--card:#22241F;--ink:#F3F4EF;--ink2:#A2A59D;--ink3:#6C6F67;--line:rgba(255,255,255,.09);
  --solid:#F3F4EF;--on-solid:#0E0F0C;--on-solid2:#6A6D66;--hero:color-mix(in srgb,var(--a1) 13%,#171915);--on-hero:#F3F4EF;--on-hero2:#A2A59D;--hero-sh:inset 0 0 0 1px color-mix(in srgb,var(--a1) 30%,transparent);--mine:color-mix(in srgb,var(--a1) 26%,#1B1D19);--on-mine:#F3F4EF;--well:#30332C;--sh:0 1px 0 rgba(255,255,255,.04) inset;--nav:rgba(28,30,26,.72)}
:root[data-accent="blue"]{--a1:#2F6BFF;--a2:#8A5CFF;--on-a:#FFFFFF;--a:#4A6CFF}
:root[data-accent="coral"]{--a1:#FF5A3C;--a2:#FFB23A;--on-a:#2A0C02;--a:#FF6A3C}

*{box-sizing:border-box}
html{scroll-behavior:smooth}
body{margin:0;background:var(--bg);color:var(--ink);font-family:var(--text);font-size:15px;line-height:1.45;-webkit-font-smoothing:antialiased}
button,input,textarea{font:inherit;color:inherit}
button{cursor:pointer;border:0;background:none;padding:0}
a{color:inherit}
:focus-visible{outline:2px solid var(--ink);outline-offset:3px;border-radius:10px}
.vh{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
svg.i{width:1em;height:1em;fill:none;stroke:currentColor;stroke-width:1.9;stroke-linecap:round;stroke-linejoin:round;flex:none}
.wrap{max-width:1320px;margin:0 auto;padding-left:var(--gl);padding-right:var(--gr)}

/* Навігація */
.nav{position:fixed;z-index:50;left:50%;top:calc(env(safe-area-inset-top,0px) + 10px);transform:translateX(-50%);display:flex;align-items:center;gap:4px;
  padding:6px 6px 6px 16px;border-radius:999px;background:var(--nav);border:1px solid var(--line);
  -webkit-backdrop-filter:saturate(1.6) blur(18px);backdrop-filter:saturate(1.6) blur(18px);max-width:calc(100% - 20px);white-space:nowrap;box-shadow:var(--sh)}
.brand{display:flex;align-items:center;gap:8px;font-family:var(--display);font-weight:500;font-size:14px;letter-spacing:-.02em;text-decoration:none;margin-right:8px}
.brand svg{width:20px;height:20px;fill:currentColor}
.nav .lk{display:none}
.nav .lk a{font-size:14px;text-decoration:none;padding:8px 12px;border-radius:999px;color:var(--ink2);transition:color .25s,background .25s}
.nav .lk a:hover{color:var(--ink);background:var(--well)}
.acc{display:flex;gap:2px;padding:0 4px}
.acc button{width:26px;height:26px;border-radius:50%;display:grid;place-items:center}
.acc button i{width:14px;height:14px;border-radius:50%;background:linear-gradient(135deg,var(--x1),var(--x2));transition:transform .5s var(--spring);box-shadow:0 0 0 0 var(--ink)}
.acc button[aria-pressed="true"] i{transform:scale(1.25);box-shadow:0 0 0 2px var(--bg),0 0 0 3.5px var(--ink)}
.tgl{width:40px;height:40px;border-radius:50%;display:grid;place-items:center;font-size:19px;color:var(--ink2);flex:none;transition:color .25s,background .25s,transform .5s var(--spring)}
.tgl:hover{color:var(--ink);background:var(--tgl-h)}.tgl:active{transform:scale(.88)}
.tgl svg{grid-area:1/1;transition:transform .7s var(--spring),opacity .3s}
.tgl .sun{opacity:0;transform:rotate(-90deg) scale(.4)}
.tgl[data-d="1"] .sun{opacity:1;transform:none}
.tgl[data-d="1"] .moon{opacity:0;transform:rotate(90deg) scale(.4)}
.nav .tgl{width:34px;height:34px;font-size:17px}
.go{font-size:14px;font-weight:600;padding:9px 16px;border-radius:999px;background:var(--solid);color:var(--on-solid);text-decoration:none;transition:transform .5s var(--spring)}
.go:hover{transform:scale(1.05)}
@media(min-width:900px){.nav .lk{display:flex}}

/* Герой */
.hero{padding-top:calc(env(safe-area-inset-top,0px) + 108px);text-align:center}
.hero h1{margin:0 auto;font-family:var(--display);font-weight:600;font-size:clamp(32px,6.2vw,84px);line-height:1.03;letter-spacing:-.045em;text-wrap:balance;max-width:12em}
.hero p{margin:22px auto 0;font-size:clamp(16px,1.5vw,19px);color:var(--ink2);max-width:35em;text-wrap:pretty;line-height:1.5}
.cta{display:flex;flex-wrap:wrap;gap:10px;justify-content:center;margin-top:28px}
.pill{display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:50px;padding:0 24px;border-radius:999px;font-weight:600;font-size:16px;text-decoration:none;
  transition:transform .5s var(--spring),background .25s}
.pill:hover{transform:scale(1.04)}.pill:active{transform:scale(.97)}
.pill.s{background:var(--solid);color:var(--on-solid)}
.pill.t{background:var(--tile)}
.hero small{display:block;margin-top:14px;color:var(--ink2);font-size:14px}

/* Плитки */
.tile{background:var(--tile);border-radius:28px;padding:16px;position:relative;min-width:0}
/* Велика контрастна плитка: чорна у світлій темі, глибокий відтінок акценту з контуром у темній. */
.tile.solid{--solid:var(--hero);--on-solid:var(--on-hero);--on-solid2:var(--on-hero2);background:var(--solid);color:var(--on-solid);box-shadow:var(--hero-sh)}
.card{background:var(--card);border-radius:20px;box-shadow:var(--sh);padding:14px;min-width:0}
.tl{font-weight:600;font-size:14.5px;letter-spacing:-.01em}
.sb{color:var(--ink2);font-size:13px}
.ctr{display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center}
.av{width:32px;height:32px;border-radius:50%;display:grid;place-items:center;color:#fff;font-weight:600;font-size:12px;background:var(--c);flex:none;position:relative}
.av svg{position:absolute;right:-4px;bottom:-4px;width:17px;height:17px;padding:3px;border-radius:50%;background:var(--card);color:var(--c);box-shadow:0 0 0 1px var(--line)}
.ico{width:32px;height:32px;border-radius:50%;display:grid;place-items:center;background:var(--c);color:#fff;font-size:17px;flex:none}
.ck{width:26px;height:26px;border-radius:9px;background:var(--line);display:grid;place-items:center;color:var(--on-a);font-size:15px;flex:none;transition:background .3s,transform .5s var(--spring)}
.ck svg{transform:scale(0);transition:transform .5s var(--spring)}
.ck.on{background:var(--grad);transform:scale(1.04)}.ck.on svg{transform:scale(1)}
.sw{width:48px;height:29px;border-radius:999px;background:var(--line);position:relative;flex:none;transition:background .35s}
.sw:after{content:"";position:absolute;left:3px;top:3px;width:23px;height:23px;border-radius:50%;background:#fff;box-shadow:0 2px 6px rgba(0,0,0,.22);transition:transform .6s var(--spring)}
.sw.on{background:var(--grad)}.sw.on:after{transform:translateX(19px)}
.rb{width:44px;height:44px;border-radius:50%;background:var(--card);box-shadow:var(--sh);display:grid;place-items:center;font-size:19px;position:relative;transition:transform .5s var(--spring)}
.rb.s{background:var(--solid);color:var(--on-solid)}
.rb.hit{transform:scale(.86)}
.num{font-family:var(--display);font-weight:600;letter-spacing:-.04em;font-variant-numeric:tabular-nums}
.roll{display:inline-block;transition:transform .4s var(--spring),opacity .2s}
.roll.o{transform:translateY(-45%);opacity:0}
.roll.n{transform:translateY(45%);opacity:0;transition:none}

/* Стіна */
.wall{text-align:left;display:grid;gap:14px;margin-top:clamp(40px,6vw,72px);align-items:start}
.wcol{display:grid;gap:14px;min-width:0}
.duo{display:grid;grid-template-columns:1fr 1fr;gap:14px}
@media(min-width:700px){.wall{grid-template-columns:1fr 1fr}}
@media(min-width:1120px){.wall{grid-template-columns:1.28fr .92fr 1.25fr 1.15fr}}
@media(max-width:699px){.mh{display:none!important}}

/* Черга */
.qh{display:flex;align-items:center;justify-content:space-between;padding:2px 4px 12px}
.qh b{font-family:var(--display);font-weight:500;font-size:16px;letter-spacing:-.03em}
.chip{font-size:12.5px;font-weight:600;padding:5px 11px;border-radius:999px;background:var(--card);box-shadow:var(--sh)}
.qlist{padding:6px;overflow:hidden}
.qrow{display:grid;grid-template-columns:32px minmax(0,1fr) auto;gap:11px;align-items:center;height:56px;padding:0 8px;border-radius:14px;overflow:hidden;
  transition:height .65s var(--ease),opacity .4s,transform .7s var(--spring),background .3s}
.qrow.new{height:0;opacity:0;transform:scale(.9)}
.qrow.gone{height:0;opacity:0;transform:translateX(36px)}
.qrow b{display:block;font-weight:600;font-size:14px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.qrow span.pv{display:block;font-size:13px;color:var(--ink2);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.tm{min-width:4.1em;text-align:center;font-size:12.5px;font-weight:600;padding:5px 10px;border-radius:999px;background:var(--well);color:var(--ink);white-space:nowrap;
  transition:background .4s,color .4s,transform .6s var(--spring)}
.tm.hot{background:var(--wait);color:var(--on-wait)}
.tm.ok{background:var(--grad);color:var(--on-a);transform:scale(1.06)}

/* Кнопка, що змінюється */
.morph{height:52px;border-radius:999px;background:var(--solid);color:var(--on-solid);font-weight:600;font-size:16px;position:relative;overflow:hidden;
  transition:width .7s var(--spring),background .35s,color .35s,transform .4s var(--spring)}
.morph span{position:absolute;left:0;top:0;height:100%;display:flex;align-items:center;gap:9px;padding:0 24px;white-space:nowrap;opacity:0;transform:translateY(60%);
  transition:opacity .3s,transform .55s var(--spring)}
.morph[data-s="idle"] .m0,.morph[data-s="busy"] .m1,.morph[data-s="done"] .m2{opacity:1;transform:none}
.morph[data-s="idle"] .m1,.morph[data-s="idle"] .m2,.morph[data-s="busy"] .m2{transform:translateY(60%)}
.morph[data-s="busy"] .m0,.morph[data-s="done"] .m0,.morph[data-s="done"] .m1{transform:translateY(-60%)}
.morph[data-s="done"]{background:var(--grad);color:var(--on-a)}
.morph .spin{width:18px;height:18px;border-radius:50%;border:2.4px solid currentColor;border-right-color:transparent;animation:spin .8s linear infinite}
.morph svg{font-size:19px}
@keyframes spin{to{transform:rotate(360deg)}}

/* Кільце */
.ring{position:relative;width:104px;height:104px}
.ring svg{width:100%;height:100%;transform:rotate(-90deg)}
.ring circle{fill:none;stroke-width:8;stroke-linecap:round}
.ring .bg{stroke:color-mix(in srgb,var(--on-solid) 16%,transparent)}
.ring .fg{stroke:url(#gA);stroke-dasharray:264;stroke-dashoffset:198;transition:stroke-dashoffset 1s var(--spring)}
.ring b{position:absolute;inset:0;display:grid;place-items:center;font-size:22px}
.tile.solid .sb{color:var(--on-solid2)}

/* Рядки з перемикачами і прапорцями */
.rows>div{display:flex;align-items:center;gap:12px;padding:10px 2px}
.rows>div+div{border-top:1px solid var(--line)}
.rows .g{flex:1;min-width:0}
.rows .g b{display:block;font-weight:600;font-size:14.5px}
.rows .g span{display:block;font-size:13px;color:var(--ink2);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}

/* Вкладки */
.seg{position:relative;display:flex;padding:5px;border-radius:999px;background:var(--line)}
.seg button{flex:1;position:relative;z-index:1;padding:10px 8px;border-radius:999px;font-weight:600;font-size:14px;color:var(--ink2);transition:color .3s;white-space:nowrap}
.seg button[aria-pressed="true"]{color:var(--ink)}
.seg button em{font-style:normal;font-weight:500;color:var(--ink3);margin-left:4px}
.seg>i{position:absolute;top:5px;bottom:5px;left:0;border-radius:999px;background:var(--card);box-shadow:var(--sh);transition:transform .7s var(--spring),width .7s var(--spring)}

/* Таймер */
.big{font-size:clamp(28px,3vw,38px);line-height:1}
.mini{display:flex;gap:8px;margin-top:12px}
.mini .rb{width:38px;height:38px;font-size:17px}

/* Чат */
.chat{display:flex;flex-direction:column;gap:10px;min-height:158px;justify-content:flex-end}
.ln{display:flex;align-items:flex-end;gap:8px;transition:opacity .35s,transform .7s var(--spring);transform-origin:0 100%}
.ln.r{justify-content:flex-end;transform-origin:100% 100%}
.ln .av{width:26px;height:26px;font-size:10.5px}
.bb{padding:10px 14px;border-radius:19px;background:var(--card);box-shadow:var(--sh);font-size:14.5px;max-width:82%}
.ln.r .bb{background:var(--mine);color:var(--on-mine);box-shadow:none}
.ln.h{opacity:0;transform:scale(.6) translateY(14px);position:absolute;pointer-events:none}
.dots{display:flex;gap:4px;padding:5px 2px}
.dots i{width:7px;height:7px;border-radius:50%;background:var(--ink3);animation:dot 1.2s infinite var(--ease)}
.dots i:nth-child(2){animation-delay:.15s}.dots i:nth-child(3){animation-delay:.3s}
@keyframes dot{0%,60%,100%{transform:none;opacity:.5}30%{transform:translateY(-5px);opacity:1}}

/* Поле відповіді */
.comp{display:flex;align-items:center;gap:10px;padding:7px 7px 7px 18px;border-radius:999px}
.comp .tx{flex:1;min-width:0;white-space:nowrap;overflow:hidden;font-size:15px}
.comp .ph{color:var(--ink3)}
.caret:after{content:"";display:inline-block;width:2px;height:1.1em;background:var(--ink);margin-left:1px;vertical-align:-3px;animation:blink 1s steps(2) infinite}
@keyframes blink{50%{opacity:0}}
.comp .rb{width:42px;height:42px;box-shadow:none}

/* Чернетка ШІ */
.ai .hd{display:flex;align-items:center;gap:8px;margin-bottom:10px}
.ai .sp{width:26px;height:26px;border-radius:50%;background:var(--ai);color:#fff;display:grid;place-items:center;font-size:15px}
.ai .body{min-height:84px;font-size:14.5px;position:relative}
.sk{display:grid;gap:9px;position:absolute;inset:2px 0 auto 0;transition:opacity .35s}
.sk i{height:11px;border-radius:6px;background:linear-gradient(90deg,var(--tile) 20%,var(--line) 50%,var(--tile) 80%);background-size:220% 100%;animation:shim 1.3s linear infinite}
.sk i:nth-child(2){width:86%}.sk i:nth-child(3){width:58%}
@keyframes shim{to{background-position:-220% 0}}
.ai[data-s="1"] .sk,.ai[data-s="2"] .sk{opacity:0}
.ai .ft{display:flex;gap:8px;margin-top:12px;opacity:.35;transition:opacity .4s}
.ai[data-s="2"] .ft{opacity:1}
.sbtn{font-size:13.5px;font-weight:600;padding:9px 15px;border-radius:999px;background:var(--well);transition:transform .5s var(--spring)}
.sbtn.p{background:var(--solid);color:var(--on-solid)}
.sbtn:active{transform:scale(.94)}

/* Звіт */
.bars{display:flex;align-items:flex-end;gap:7px;height:66px;margin-top:10px}
.bars i{flex:1;border-radius:999px;background:var(--line);transition:height .8s var(--spring),background .4s}
.bars i.on{background:linear-gradient(0deg,var(--a1),var(--a2))}

/* Шаблони */
.chips{display:flex;flex-wrap:wrap;gap:8px}
.cp{display:inline-flex;align-items:center;gap:0;padding:9px 14px;border-radius:999px;background:var(--card);box-shadow:var(--sh);font-weight:600;font-size:14px;
  transition:background .3s,color .3s,transform .55s var(--spring),gap .5s var(--spring)}
.cp svg{width:0;opacity:0;transition:width .5s var(--spring),opacity .3s}
.cp.on{background:var(--grad);color:var(--on-a);transform:scale(1.05);gap:6px}
.cp.on svg{width:15px;opacity:1}

/* Кроки */
.steps{display:grid;gap:14px;margin-top:12px;position:relative}
.steps:before{content:"";position:absolute;left:10px;top:12px;bottom:12px;width:2px;background:var(--line)}
.steps div{display:flex;align-items:center;gap:12px;color:var(--ink3);font-weight:600;font-size:14.5px;transition:color .4s;position:relative}
.steps div i{width:22px;height:22px;border-radius:50%;background:var(--tile);box-shadow:inset 0 0 0 6px var(--line),inset 0 0 0 22px var(--tile);display:grid;place-items:center;color:var(--on-a);font-size:13px;
  transition:box-shadow .5s var(--ease),transform .6s var(--spring),background .3s}
.steps div i svg{transform:scale(0);transition:transform .5s var(--spring)}
.steps div.cur{color:var(--ink)}
.steps div.cur i{background:var(--grad);box-shadow:inset 0 0 0 6px transparent,inset 0 0 0 6.5px var(--solid),inset 0 0 0 22px transparent;transform:scale(1.12)}
.steps div.cur i:before{content:"";position:absolute;width:8px;height:8px;border-radius:50%;background:var(--solid);left:7px}
.steps div.dn{color:var(--ink2)}
.steps div.dn i{background:var(--grad);box-shadow:none}
.steps div.dn i svg{transform:scale(1)}

/* Статус */
.sel{display:flex;justify-content:space-between;align-items:center;padding:12px 16px;border-radius:999px;font-weight:600;margin-top:10px}
.menu{margin-top:8px;padding:6px}
.menu div{display:flex;justify-content:space-between;align-items:center;padding:10px 12px;border-radius:13px;font-weight:500;font-size:14.5px;transition:background .3s}
.menu div svg{opacity:0;transform:scale(.4);transition:opacity .25s,transform .5s var(--spring)}
.menu div.on{background:var(--well);font-weight:600}
.menu div.on svg{opacity:1;transform:none}

/* Повзунок */
.sl{display:flex;justify-content:space-between;align-items:baseline;margin-bottom:12px}
.track{height:8px;border-radius:999px;background:var(--line);position:relative}
.track i{position:absolute;left:0;top:0;bottom:0;width:33%;border-radius:999px;background:var(--grad);transition:width .9s var(--spring)}
.track b{position:absolute;top:50%;left:33%;width:26px;height:26px;margin:-13px 0 0 -13px;border-radius:50%;background:#fff;box-shadow:0 2px 8px rgba(0,0,0,.25);transition:left .9s var(--spring)}

/* Код */
.code{display:flex;gap:7px;justify-content:center}
.code i{flex:1;max-width:46px;height:50px;border-radius:14px;background:var(--card);box-shadow:var(--sh);display:grid;place-items:center;font-style:normal;font-size:20px;
  transition:transform .5s var(--spring),background .3s,color .3s}
.code i.pop{transform:scale(1.12)}
.code.ok i{background:var(--grad);color:var(--on-a)}

/* Дзвоник */
.fab{display:grid;grid-template-columns:44px 44px;gap:12px;justify-content:center}
.bdg{position:absolute;right:-3px;top:-4px;min-width:20px;height:20px;padding:0 5px;border-radius:999px;background:var(--bad);color:#fff;font-size:11.5px;font-weight:700;display:grid;place-items:center;
  transition:transform .5s var(--spring)}
.bdg.pop{transform:scale(1.35)}
.bdg.z{transform:scale(0)}

/* Вигляд */
.th{display:flex;padding:4px;border-radius:999px;background:var(--line);margin-top:10px;position:relative}
.th button{width:46px;height:36px;border-radius:999px;display:grid;place-items:center;font-size:17px;color:var(--ink2);position:relative;z-index:1}
.th button[aria-pressed="true"]{color:var(--ink)}
.th>i{position:absolute;top:4px;left:4px;width:46px;height:36px;border-radius:999px;background:var(--card);box-shadow:var(--sh);transition:transform .6s var(--spring)}
.th[data-v="dark"]>i{transform:translateX(46px)}

/* ---------- Секції ---------- */
.sec{padding-block:clamp(72px,10vw,132px) 0}
.sec:last-of-type{padding-bottom:40px}
h2{margin:0;font-family:var(--display);font-weight:600;font-size:clamp(25px,4vw,52px);line-height:1.08;letter-spacing:-.045em;text-wrap:balance;max-width:16em}
.lead{margin:18px 0 0;font-size:clamp(16px,1.5vw,19px);color:var(--ink2);max-width:36em;line-height:1.5;text-wrap:pretty}
.rv{opacity:1;transform:translateY(20px);transition:opacity .9s var(--ease),transform 1.1s var(--ease)}
.rv.is{opacity:1;transform:none}

/* Кабінет */
.desk{margin-top:clamp(28px,4vw,48px);border-radius:34px;padding:12px;display:grid;gap:12px;grid-template-columns:minmax(0,1fr)}
.d-rail{display:none}
.d-list,.d-thread,.d-side{border-radius:24px;padding:0;display:flex;flex-direction:column;min-height:0;overflow:hidden}
.d-list{height:auto}
.d-top{padding:16px 16px 10px;display:flex;align-items:center;justify-content:space-between;gap:10px}
.d-top b{font-family:var(--display);font-weight:500;font-size:18px;letter-spacing:-.03em}
.d-seg{margin:0 12px 6px}
.d-grp{padding:12px 18px 6px;font-size:12.5px;color:var(--ink2);font-weight:600}
.d-rows{padding:0 8px 10px}
.drow{width:100%;text-align:left;display:grid;grid-template-columns:36px minmax(0,1fr) auto;gap:12px;align-items:center;padding:10px;border-radius:16px;
  transition:background .3s,transform .5s var(--spring),opacity .4s}
.drow:hover{background:var(--well)}
.drow:active{transform:scale(.985)}
.drow[aria-current="true"]{background:var(--well)}
.drow .av{width:36px;height:36px;font-size:12.5px}
.drow b{display:block;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.drow .pv{display:block;font-size:13.5px;color:var(--ink2);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.drow.done{opacity:.6}
.d-thread{min-height:520px}
.t-head{display:flex;align-items:center;gap:12px;padding:14px 16px;border-bottom:1px solid var(--line)}
.t-head .g{flex:1;min-width:0}
.t-head b{display:block;font-weight:600;font-size:16px}
.t-head .g span{font-size:13px;color:var(--ink2)}
.take{font-size:13.5px;font-weight:600;padding:9px 15px;border-radius:999px;background:var(--well);white-space:nowrap;transition:background .3s,color .3s,transform .5s var(--spring)}
.take.on{background:var(--grad);color:var(--on-a)}
.take:active{transform:scale(.94)}
.t-msgs{flex:1;padding:18px 16px;display:flex;flex-direction:column;gap:10px;justify-content:flex-end;overflow:hidden}
.t-msgs .bb{background:var(--well);box-shadow:none;max-width:min(460px,84%)}
.t-msgs .ln{animation:pop .7s var(--spring) both}
@keyframes pop{from{opacity:0;transform:scale(.7) translateY(16px)}}
.post{display:flex;gap:12px;align-items:center;padding:10px;border-radius:16px;background:var(--well);font-size:13.5px;color:var(--ink2)}
.post i{width:44px;height:44px;border-radius:12px;background:linear-gradient(135deg,var(--c-ig),var(--c-ml));flex:none}
.post b{display:block;color:var(--ink);font-weight:600}
.waitline{display:flex;align-items:center;gap:10px;font-size:12.5px;font-weight:600;color:var(--wait)}
.waitline:before,.waitline:after{content:"";flex:1;height:1px;background:color-mix(in srgb,var(--wait) 40%,transparent)}
.t-comp{margin:0 12px 12px;border-radius:22px;background:var(--well);padding:10px}
.t-comp textarea{width:100%;border:0;background:none;resize:none;outline:none;padding:8px 8px 4px;font-size:15px;min-height:64px;display:block}
.t-comp textarea::placeholder{color:var(--ink3)}
.t-bar{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.t-bar .sbtn{background:var(--card);display:inline-flex;align-items:center;gap:7px}
.t-bar .sbtn svg{color:var(--ai);font-size:16px}
.t-bar .morph{margin-left:auto;height:42px;font-size:14.5px}
.t-bar .morph span{padding:0 18px}
.d-side{display:none;padding:18px;gap:16px}
.d-side .who{display:flex;flex-direction:column;align-items:center;text-align:center;gap:8px;padding:8px 0 4px}
.d-side .who .av{width:60px;height:60px;font-size:19px}
.d-side .who b{font-size:17px}
.kv{display:grid;gap:10px}
.kv div{display:flex;justify-content:space-between;gap:12px;font-size:14px}
.kv span{color:var(--ink2)}
.nt{padding:12px 14px;border-radius:16px;background:var(--well);font-size:13.5px}
.nt b{display:block;font-size:12.5px;color:var(--ink2);margin-bottom:4px}
.empty{flex:1;display:grid;place-items:center;text-align:center;padding:30px;color:var(--ink2)}
.empty b{display:block;font-family:var(--display);font-weight:500;color:var(--ink);font-size:20px;letter-spacing:-.03em;margin-bottom:6px}
@media(max-width:899px){.desk[data-m="thread"] .d-list{display:none}.desk[data-m="list"] .d-thread{display:none}.back{display:grid!important}}
.back{display:none;width:36px;height:36px;border-radius:50%;background:var(--well);place-items:center;font-size:18px}
@media(min-width:900px){
  .desk{grid-template-columns:56px 340px minmax(0,1fr);height:660px}
  .d-rail{display:flex;flex-direction:column;align-items:center;gap:10px;padding-top:8px}
  .d-rail .rb.s{margin-bottom:8px}
  .d-thread{min-height:0}
}
@media(min-width:1200px){.desk{grid-template-columns:56px 340px minmax(0,1fr) 290px}.d-side{display:flex}}

/* Канали, довіра */
.grid{display:grid;gap:14px;margin-top:clamp(28px,4vw,48px);grid-template-columns:repeat(auto-fill,minmax(250px,1fr))}
.chn{display:grid;grid-template-columns:44px 1fr;gap:6px 14px;align-items:center;padding:18px;transition:transform .6s var(--spring)}
.chn:hover{transform:translateY(-4px) scale(1.012)}
.chn .ico{width:44px;height:44px;font-size:22px;transition:transform .6s var(--spring)}
.chn:hover .ico{transform:rotate(-8deg) scale(1.1)}
.chn b{font-weight:600;font-size:16px}
.chn p{grid-column:1/-1;margin:6px 0 0;color:var(--ink2);font-size:14.5px}
.st{font-size:12.5px;font-weight:600;display:inline-flex;align-items:center;gap:6px;color:var(--ink2)}
.st:before{content:"";width:7px;height:7px;border-radius:50%;background:var(--ink3)}
.st.on:before{background:var(--a);box-shadow:0 0 0 4px color-mix(in srgb,var(--a) 22%,transparent)}
.note{margin:14px 0 0;padding:18px 20px;font-size:15px;color:var(--ink2);border-radius:24px}
.note b{color:var(--ink)}
.qa{padding:22px}
.qa h3{margin:0 0 8px;font-family:var(--display);font-weight:500;font-size:17px;letter-spacing:-.03em}
.qa p{margin:0;color:var(--ink2);font-size:15px;line-height:1.5}

/* Ціна */
.price{display:grid;gap:14px;margin-top:clamp(28px,4vw,48px)}
@media(min-width:960px){.price{grid-template-columns:1.1fr .9fr}}
.pr{padding:clamp(20px,3vw,34px);text-align:center;display:flex;flex-direction:column;align-items:center;gap:6px}
.pr .seg{align-self:center;margin-bottom:18px;min-width:260px}
.sum{font-size:clamp(72px,13vw,150px);line-height:.95;letter-spacing:-.07em;font-weight:600}
.sum sup{font-size:.36em;font-weight:500;vertical-align:top;position:relative;top:.2em;margin-left:.1em;letter-spacing:0}
.sum.ask{font-size:clamp(30px,5vw,54px);letter-spacing:-.04em;line-height:1.1;padding:.6em 0}
.per{color:var(--ink2);min-height:3em;max-width:30em;margin:6px 0 0}
.stp{display:flex;align-items:center;gap:18px;margin-top:14px}
.stp .rb{width:52px;height:52px;font-size:22px}
.stp .rb:active{transform:scale(.86)}
.stp b{font-size:34px;min-width:2.2em;text-align:center}
.incl{list-style:none;margin:0;padding:8px 22px}
.incl li{display:flex;gap:12px;align-items:center;padding:15px 0;font-size:16px}
.incl li+li{border-top:1px solid var(--line)}
.incl .ck{pointer-events:none}
.fine{color:var(--ink2);font-size:14px;margin:14px 6px 0}

/* Питання */
.faq{margin-top:clamp(24px,3vw,40px);max-width:860px;padding:6px 20px}
.faq .q+.q{border-top:1px solid var(--line)}
.faq button{width:100%;display:flex;justify-content:space-between;align-items:center;gap:16px;text-align:left;padding:19px 0;font-weight:600;font-size:16.5px}
.faq button svg{font-size:20px;transition:transform .6s var(--spring);color:var(--ink2)}
.faq button[aria-expanded="true"] svg{transform:rotate(180deg)}
.faq .a{display:grid;grid-template-rows:0fr;transition:grid-template-rows .6s var(--ease)}
.faq .a>div{overflow:hidden}
.faq .a p{margin:0;padding:0 0 20px;color:var(--ink2);max-width:42em}
.faq button[aria-expanded="true"]+.a{grid-template-rows:1fr}

/* Фінал */
.fin{margin-top:clamp(72px,10vw,132px);border-radius:40px;padding:clamp(40px,7vw,96px) clamp(20px,4vw,48px);text-align:center;display:flex;flex-direction:column;align-items:center}
.fin h2{max-width:14em}
.fin p{color:var(--on-solid2);margin:16px 0 0;font-size:17px}
.join{margin-top:28px;display:flex;flex-wrap:wrap;gap:10px;justify-content:center;width:100%;max-width:540px}
.join input{flex:1 1 220px;min-width:0;height:54px;border-radius:999px;border:0;background:color-mix(in srgb,var(--on-solid) 12%,transparent);color:var(--on-solid);padding:0 22px;font-size:16px;outline:none}
.join input::placeholder{color:var(--on-solid2)}
.join .morph{height:54px;background:var(--on-solid);color:var(--solid)}
.join .morph[data-s="done"]{background:var(--grad);color:var(--on-a)}
.toast{min-height:1.5em;margin-top:14px;font-size:14.5px;color:var(--on-solid2)}
.foot{padding:28px 0 36px;display:flex;flex-wrap:wrap;gap:8px 24px;justify-content:space-between;font-size:14px;color:var(--ink2)}

@media (prefers-reduced-motion:reduce){*{transition-duration:.01ms!important;animation:none!important}html{scroll-behavior:auto}.rv{opacity:1;transform:none}}
/* ── Чого в прототипі не було: мова, вхід, корпоративний тариф, підвал ── */
.lang{display:flex;padding:3px;border-radius:999px;background:var(--well)}
.lang button{font-size:12px;font-weight:600;padding:5px 9px;border-radius:999px;color:var(--ink2);transition:color .25s,background .25s}
.lang button[aria-pressed="true"]{background:var(--card);color:var(--ink);box-shadow:var(--sh)}
.nav .in{display:none;font-size:14px;font-weight:600;text-decoration:none;padding:8px 12px;border-radius:999px;color:var(--ink2);transition:color .25s,background .25s}
.nav .in:hover{color:var(--ink);background:var(--well)}
@media(min-width:560px){.nav .in{display:block}}
.alt{margin:2px 0 10px;font-size:14px;color:var(--ink2)}
.alt .amt{font-weight:600;color:var(--ink)}
.ent{margin-top:14px;display:flex;align-items:center;justify-content:space-between;gap:14px;flex-wrap:wrap;padding:18px 20px}
.ent b{display:block;font-weight:600;font-size:16px}
.ent span{display:block;color:var(--ink2);font-size:14.5px;margin-top:2px;max-width:26em}
.ent .pill{min-height:42px;padding:0 18px;font-size:14.5px;background:var(--card);box-shadow:var(--sh)}
.join input:disabled{opacity:.6}
.foot .fl{display:flex;flex-wrap:wrap;gap:6px 18px}
.foot a{color:inherit;text-decoration:none}
.foot a:hover{color:var(--ink)}

</style>
</head>
<body>


<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>
  <linearGradient id="gA" x1="0" y1="0" x2="1" y2="1"><stop offset="0" style="stop-color:var(--a1)"/><stop offset="1" style="stop-color:var(--a2)"/></linearGradient>
  <symbol id="i-ig" viewBox="0 0 24 24"><rect x="3.500" y="3.500" width="17" height="17" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17" cy="7" r=".600"/></symbol>
  <symbol id="i-ms" viewBox="0 0 24 24"><path d="M12 3.500c-5 0-8.800 3.600-8.800 8.200 0 2.500 1.100 4.700 3 6.200V21l2.900-1.600c.900.300 1.900.400 2.900.400 5 0 8.800-3.600 8.800-8.100S17 3.500 12 3.500Z"/><path d="m7.600 13.600 3-3.200 2.600 2 3.200-3"/></symbol>
  <symbol id="i-wa" viewBox="0 0 24 24"><path d="m3.800 20.200 1.300-4.300a8.400 8.400 0 1 1 3.200 3.100l-4.500 1.200Z"/><path d="M9.200 8.600c.2 3 2.600 5.600 5.800 6.100"/></symbol>
  <symbol id="i-vb" viewBox="0 0 24 24"><path d="M6 4h12a2.500 2.500 0 0 1 2.500 2.500v8A2.500 2.500 0 0 1 18 17h-5l-4 3.600V17H6a2.500 2.500 0 0 1-2.500-2.500v-8A2.500 2.500 0 0 1 6 4Z"/><path d="M9.800 8c.2 2.800 2.200 4.800 5 5"/></symbol>
  <symbol id="i-tg" viewBox="0 0 24 24"><path d="M20.300 4.300 3.700 10.800c-.8.300-.8 1.200 0 1.500l4.200 1.500 1.700 5c.2.600 1 .8 1.500.3l2.300-2.300 4 3c.6.400 1.400.1 1.500-.6l2.800-13.800c.1-.8-.6-1.400-1.400-1.100Z"/><path d="m8 13.700 8.600-5.400"/></symbol>
  <symbol id="i-ml" viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="14" rx="3"/><path d="m4 7.500 8 5.800 8-5.800"/></symbol>
  <symbol id="i-wb" viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="13" rx="3"/><path d="M7.500 9h9M7.500 12.500h5M8.500 17v3.200l3.800-3.200"/></symbol>
  <symbol id="i-api" viewBox="0 0 24 24"><path d="m8 7-5 5 5 5M16 7l5 5-5 5M13.600 5l-3.200 14"/></symbol>
  <symbol id="i-ok" viewBox="0 0 24 24"><path d="m5 12.500 4.500 4.500L19 7.500"/></symbol>
  <symbol id="i-sp" viewBox="0 0 24 24"><path d="M12 3.500 13.800 9l5.700 1.900-5.700 1.900L12 18.500l-1.800-5.700L4.500 10.900 10.200 9 12 3.500ZM18.500 16v4M16.500 18h4"/></symbol>
  <symbol id="i-sun" viewBox="0 0 24 24"><circle cx="12" cy="12" r="3.800"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.600 5.600 7 7M17 17l1.400 1.400M18.400 5.600 17 7M7 17l-1.400 1.400"/></symbol>
  <symbol id="i-moon" viewBox="0 0 24 24"><path d="M19.500 14.200A8 8 0 0 1 9.800 4.500a8 8 0 1 0 9.700 9.700Z"/></symbol>
  <symbol id="i-up" viewBox="0 0 24 24"><path d="M12 19V5.500M6 11l6-6 6 6"/></symbol>
  <symbol id="i-plus" viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></symbol>
  <symbol id="i-minus" viewBox="0 0 24 24"><path d="M5 12h14"/></symbol>
  <symbol id="i-bell" viewBox="0 0 24 24"><path d="M6 16V11a6 6 0 1 1 12 0v5l1.500 2h-15L6 16ZM10 20.500h4"/></symbol>
  <symbol id="i-more" viewBox="0 0 24 24"><circle cx="6" cy="12" r=".800"/><circle cx="12" cy="12" r=".800"/><circle cx="18" cy="12" r=".800"/></symbol>
  <symbol id="i-share" viewBox="0 0 24 24"><path d="M12 15V4M8 7.500 12 3.500l4 4M6 12v6.500h12V12"/></symbol>
  <symbol id="i-dn" viewBox="0 0 24 24"><path d="m6 9 6 6 6-6"/></symbol>
  <symbol id="i-lt" viewBox="0 0 24 24"><path d="m14.500 6-6 6 6 6"/></symbol>
  <symbol id="i-q" viewBox="0 0 24 24"><path d="M4 6.500h16M4 12h16M4 17.500h10"/></symbol>
  <symbol id="i-plug" viewBox="0 0 24 24"><path d="M9 3v5M15 3v5M6.500 8h11v3.500a5.500 5.500 0 0 1-11 0V8ZM12 17v4"/></symbol>
  <symbol id="i-ch" viewBox="0 0 24 24"><path d="M5 19v-8M12 19V5M19 19v-6"/></symbol>
  <symbol id="i-hand" viewBox="0 0 24 24"><path d="M5 12.500 9.500 17 19 7.500"/></symbol>
</defs></svg>

<nav class="nav" aria-label="Головна навігація" data-ta="top.1">
  <a class="brand" href="#top"><svg viewBox="0 0 100 100" aria-hidden="true"><path fill-rule="evenodd" d="M6 22A16 16 0 0 1 22 6H60A32 32 0 0 1 92 38A28 28 0 0 1 72 64.600L93 90.500A5 5 0 0 1 89 94H67.500A5 5 0 0 1 63.600 92.100L44 67L25.200 91.200A8 8 0 0 1 6 86ZM32 23H62A9 9 0 0 1 71 32V41A9 9 0 0 1 62 50H43L30.500 60.500A1.500 1.500 0 0 1 28 59.400V50.200A9 9 0 0 1 23 42V32A9 9 0 0 1 32 23Z"/></svg>Rozmovio</a>
  <span class="lk"><a href="#desk" data-t="top.2"></a><a href="#channels" data-t="top.3"></a><a href="#trust" data-t="top.4"></a><a href="#price" data-t="top.5"></a></span>
  <span class="lang" role="group" aria-label="Мова" data-ta="top.6"><button type="button" data-lang-btn="uk">UA</button><button type="button" data-lang-btn="en">EN</button></span>
  <button class="tgl" type="button" id="thT" data-d="0" aria-label="Перемкнути тему: світла або темна" data-ta="top.7"><svg class="i moon"><use href="#i-moon"/></svg><svg class="i sun"><use href="#i-sun"/></svg></button>
  <a class="in" href="/app" id="signin" data-t="top.8"></a>
  <a class="go" href="#start" data-t="top.9"></a>
</nav>

<header class="hero wrap" id="top">
  <h1 class="h1"><bdi data-t="top.10"></bdi></h1>
  <p data-t="top.11"></p>
  <div class="cta"><a class="pill s" href="#start" data-t="top.12"></a><a class="pill t" href="#desk" data-t="top.13"></a></div>
  <small data-t="top.14"></small>

  <div class="wall" id="wall" aria-label="Компоненти кабінету Rozmovio в русі, дані вигадані" data-ta="top.15">
    <div class="wcol">
      <div class="tile" id="tQ">
        <div class="qh"><b data-t="top.16"></b><span class="chip"><span class="roll" id="qCnt">4</span> <bdi data-t="top.17"></bdi></span></div>
        <div class="card qlist" id="qList"></div>
      </div>
      <div class="tile"><div class="seg" id="tTabs"><i></i><button type="button" aria-pressed="true"><bdi data-t="top.18"></bdi><em>12</em></button><button type="button" aria-pressed="false"><bdi data-t="top.19"></bdi><em>5</em></button><button type="button" aria-pressed="false"><bdi data-t="top.20"></bdi><em>3</em></button></div></div>
      <div class="duo">
        <div class="tile ctr" id="tWait"><span class="sb" data-t="top.21"></span><b class="num big tm-raw" data-s="1084" style="margin-top:8px">18:04</b>
          <div class="mini"><span class="rb s"><svg class="i"><use href="#i-hand"/></svg></span><span class="rb"><svg class="i"><use href="#i-share"/></svg></span></div></div>
        <div class="tile ctr"><span class="tl" data-t="top.22"></span><span class="sb" id="thLb" data-t="top.23"></span>
          <div class="th" id="th" data-v="light"><i></i><button type="button" data-v="light" aria-pressed="true" aria-label="Світла тема" data-ta="top.24"><svg class="i"><use href="#i-sun"/></svg></button><button type="button" data-v="dark" aria-pressed="false" aria-label="Темна тема" data-ta="top.25"><svg class="i"><use href="#i-moon"/></svg></button></div></div>
      </div>
      <div class="tile mh" id="tCode"><div class="sb" style="text-align:center;margin-bottom:10px" data-t="top.26"></div><div class="code num"><i></i><i></i><i></i><i></i><i></i><i></i></div></div>
    </div>

    <div class="wcol">
      <div class="tile ctr" style="min-height:124px"><button type="button" class="morph" id="tSend" data-s="idle"><span class="m0" data-t="top.27"></span><span class="m1"><i class="spin"></i><bdi data-t="top.28"></bdi></span><span class="m2"><svg class="i"><use href="#i-ok"/></svg><bdi data-t="top.29"></bdi></span></button></div>
      <div class="tile mh" id="tTeam"><div style="padding:2px 4px 8px"><div class="tl" data-t="top.30"></div><div class="sb"><span id="teamN">3</span> <bdi data-t="top.31"></bdi></div></div>
        <div class="rows" style="padding:0 4px">
          <div><span class="av" style="--c:var(--c-ig)" data-t="top.32"></span><div class="g"><b data-t="top.33"></b></div><span class="ck on"><svg class="i"><use href="#i-ok"/></svg></span></div>
          <div><span class="av" style="--c:var(--c-wa)" data-t="top.34"></span><div class="g"><b data-t="top.35"></b></div><span class="ck on"><svg class="i"><use href="#i-ok"/></svg></span></div>
          <div><span class="av" style="--c:var(--c-ml)" data-t="top.36"></span><div class="g"><b data-t="top.37"></b></div><span class="ck"><svg class="i"><use href="#i-ok"/></svg></span></div>
          <div><span class="av" style="--c:var(--solid);color:var(--on-solid)" data-t="top.38"></span><div class="g"><b data-t="top.39"></b></div><span class="ck on"><svg class="i"><use href="#i-ok"/></svg></span></div>
        </div></div>
      <div class="tile mh" id="tSteps"><div class="tl" data-t="top.40"></div><div class="sb" id="stepLb" data-t="top.41"></div>
        <div class="steps"><div class="cur"><i><svg class="i"><use href="#i-ok"/></svg></i><bdi data-t="top.42"></bdi></div><div><i><svg class="i"><use href="#i-ok"/></svg></i><bdi data-t="top.43"></bdi></div><div><i><svg class="i"><use href="#i-ok"/></svg></i><bdi data-t="top.44"></bdi></div></div></div>
      <div class="tile" id="tChips"><div class="sb" style="margin:0 4px 10px" data-t="top.45"></div><div class="chips"><span class="cp"><svg class="i"><use href="#i-ok"/></svg><bdi data-t="top.46"></bdi></span><span class="cp on"><svg class="i"><use href="#i-ok"/></svg><bdi data-t="top.47"></bdi></span><span class="cp"><svg class="i"><use href="#i-ok"/></svg><bdi data-t="top.48"></bdi></span><span class="cp"><svg class="i"><use href="#i-ok"/></svg><bdi data-t="top.49"></bdi></span></div></div>
    </div>

    <div class="wcol">
      <div class="tile"><div class="card ai" id="tAi" data-s="0"><div class="hd"><span class="sp"><svg class="i"><use href="#i-sp"/></svg></span><div><div class="tl" data-t="top.50"></div><div class="sb" data-t="top.51"></div></div></div>
        <div class="body"><div class="sk"><i></i><i></i><i></i></div><span id="aiTx"></span></div>
        <div class="ft"><span class="sbtn p" data-t="top.27"></span><span class="sbtn" data-t="top.52"></span></div></div></div>
      <div class="tile" id="tChat"><div class="chat">
        <div class="ln"><span class="av" style="--c:var(--c-wa)" data-t="top.53"></span><div class="bb" data-t="top.54"></div></div>
        <div class="ln r h" data-k="1"><div class="bb" data-t="top.55"></div></div>
        <div class="ln h" data-k="2"><span class="av" style="--c:var(--c-wa)" data-t="top.53"></span><div class="bb"><div class="dots"><i></i><i></i><i></i></div></div></div>
        <div class="ln h" data-k="3"><span class="av" style="--c:var(--c-wa)" data-t="top.53"></span><div class="bb" data-t="top.56"></div></div>
      </div></div>
      <div class="tile"><div class="card comp" id="tComp"><span class="tx ph" id="compTx" data-t="top.57"></span><span class="rb s"><svg class="i"><use href="#i-up"/></svg></span></div></div>
      <div class="tile mh" id="tSla"><div class="sl"><span class="tl" data-t="top.58"></span><b class="num"><span class="roll" id="slaV" data-t="top.59"></span></b></div><div class="track"><i></i><b></b></div></div>
    </div>

    <div class="wcol">
      <div class="duo">
        <div class="tile solid ctr" id="tRing"><div class="ring"><svg viewBox="0 0 100 100"><circle class="bg" cx="50" cy="50" r="42"/><circle class="fg" cx="50" cy="50" r="42"/></svg><b class="num"><span class="roll" id="ringV">1/4</span></b></div><span class="sb" style="margin-top:10px" data-t="top.60"></span></div>
        <div class="tile" id="tRep"><div class="sb" data-t="top.61"></div><b class="num" style="font-size:26px"><span class="roll" id="repV">44</span></b><div class="bars"><i style="height:52%"></i><i class="on" style="height:74%"></i><i style="height:64%"></i><i style="height:88%"></i><i style="height:80%"></i><i style="height:34%"></i></div></div>
      </div>
      <div class="tile"><div class="card rows" id="tSw" style="padding:6px 14px">
        <div><span class="ico" style="--c:var(--c-ig)"><svg class="i"><use href="#i-ig"/></svg></span><div class="g"><b>Instagram</b><span data-t="top.62"></span></div><span class="sw on"></span></div>
        <div><span class="ico" style="--c:var(--c-vb)"><svg class="i"><use href="#i-vb"/></svg></span><div class="g"><b>Viber</b><span data-t="top.63"></span></div><span class="sw"></span></div>
      </div></div>
      <div class="tile mh" id="tSt"><div class="tl" style="margin-left:4px" data-t="top.64"></div><div class="card sel"><span class="roll" id="stV" data-t="top.65"></span><svg class="i"><use href="#i-dn"/></svg></div>
        <div class="card menu"><div><bdi data-t="top.66"></bdi><svg class="i"><use href="#i-ok"/></svg></div><div class="on"><bdi data-t="top.65"></bdi><svg class="i"><use href="#i-ok"/></svg></div><div><bdi data-t="top.67"></bdi><svg class="i"><use href="#i-ok"/></svg></div><div><bdi data-t="top.68"></bdi><svg class="i"><use href="#i-ok"/></svg></div></div></div>
      <div class="tile mh" id="tFab" style="padding:22px"><div class="fab"><span class="rb s"><svg class="i"><use href="#i-plus"/></svg></span><span class="rb"><svg class="i"><use href="#i-share"/></svg></span><span class="rb"><svg class="i"><use href="#i-bell"/></svg><i class="bdg" id="bdg">2</i></span><span class="rb"><svg class="i"><use href="#i-more"/></svg></span></div></div>
    </div>
  </div>
</header>

<section class="sec wrap" id="desk">
  <h2 class="rv" data-t="desk.1"></h2>
  <p class="lead rv" data-t="desk.2"></p>
  <div class="desk tile" id="deskEl" data-m="list">
    <div class="d-rail"><span class="rb s"><svg class="i"><use href="#i-q"/></svg></span><span class="rb"><svg class="i"><use href="#i-plug"/></svg></span><span class="rb"><svg class="i"><use href="#i-ch"/></svg></span><span class="rb"><svg class="i"><use href="#i-bell"/></svg></span></div>
    <div class="card d-list">
      <div class="d-top"><b data-t="top.16"></b><span class="chip" style="background:var(--well);box-shadow:none"><span id="dCnt">4</span> <bdi data-t="top.17"></bdi></span></div>
      <div class="seg d-seg" id="dTabs"><i></i><button type="button" aria-pressed="true" data-t="top.18"></button><button type="button" aria-pressed="false" data-t="top.19"></button><button type="button" aria-pressed="false" data-t="top.20"></button></div>
      <div class="d-grp" data-t="desk.3"></div><div class="d-rows" id="dWait"></div>
      <div class="d-grp" data-t="desk.4"></div><div class="d-rows" id="dDone"></div>
    </div>
    <div class="card d-thread" id="dThread"></div>
    <div class="card d-side" id="dSide"></div>
  </div>
</section>

<section class="sec wrap" id="channels">
  <h2 class="rv" data-t="channels.1"></h2>
  <p class="lead rv" data-t="channels.2"></p>
  <div class="grid">
    <div class="tile chn"><span class="ico" style="--c:var(--c-ig)"><svg class="i"><use href="#i-ig"/></svg></span><div><b>Instagram Direct</b><br><span class="st on" data-t="channels.6"></span></div><p data-t="channels.4"></p></div>
    <div class="tile chn"><span class="ico" style="--c:var(--c-ms)"><svg class="i"><use href="#i-ms"/></svg></span><div><b>Facebook Messenger</b><br><span class="st on" data-t="channels.6"></span></div><p data-t="channels.5"></p></div>
    <div class="tile chn"><span class="ico" style="--c:var(--c-wa)"><svg class="i"><use href="#i-wa"/></svg></span><div><b>WhatsApp Business</b><br><span class="st on" data-t="channels.6"></span></div><p data-t="channels.7"></p></div>
    <div class="tile chn"><span class="ico" style="--c:var(--c-vb)"><svg class="i"><use href="#i-vb"/></svg></span><div><b data-t="channels.8"></b><br><span class="st on" data-t="channels.6"></span></div><p data-t="channels.9"></p></div>
    <div class="tile chn"><span class="ico" style="--c:var(--c-tg)"><svg class="i"><use href="#i-tg"/></svg></span><div><b data-t="channels.10"></b><br><span class="st on" data-t="channels.6"></span></div><p data-t="channels.11"></p></div>
    <div class="tile chn"><span class="ico" style="--c:var(--c-tg)"><svg class="i"><use href="#i-tg"/></svg></span><div><b data-t="channels.12"></b><br><span class="st on" data-t="channels.6"></span></div><p data-t="channels.13"></p></div>
    <div class="tile chn"><span class="ico" style="--c:var(--c-wb)"><svg class="i"><use href="#i-wb"/></svg></span><div><b data-t="channels.14"></b><br><span class="st on" data-t="channels.6"></span></div><p data-t="channels.15"></p></div>
    <div class="tile chn"><span class="ico" style="--c:var(--c-api)"><svg class="i"><use href="#i-api"/></svg></span><div><b data-t="channels.16"></b><br><span class="st on" data-t="channels.6"></span></div><p data-t="channels.17"></p></div>
  </div>
</section>

<section class="sec wrap" id="calls">
  <h2 class="rv" data-t="calls.1"></h2>
  <p class="lead rv" data-t="calls.2"></p>
  <div class="grid" style="grid-template-columns:repeat(auto-fill,minmax(340px,1fr))">
    <div class="tile qa"><h3 data-t="calls.3"></h3><p data-t="calls.4"></p></div>
    <div class="tile qa"><h3 data-t="calls.5"></h3><p data-t="calls.6"></p></div>
    <div class="tile qa"><h3 data-t="calls.7"></h3><p data-t="calls.8"></p></div>
    <div class="tile qa"><h3 data-t="calls.14"></h3><p data-t="calls.15"></p></div>
    <div class="tile qa"><h3 data-t="calls.9"></h3><p data-t="calls.10"></p></div>
    <div class="tile qa"><h3 data-t="calls.11"></h3><p data-t="calls.12"></p></div>
  </div>
</section>

<section class="sec wrap" id="trust">
  <h2 class="rv" data-t="trust.1"></h2>
  <div class="grid" style="grid-template-columns:repeat(auto-fill,minmax(300px,1fr))">
    <div class="tile qa"><h3 data-t="trust.2"></h3><p data-t="trust.3"></p></div>
    <div class="tile qa"><h3 data-t="trust.4"></h3><p data-t="trust.5"></p></div>
    <div class="tile qa"><h3 data-t="trust.6"></h3><p data-t="trust.7"></p></div>
    <div class="tile qa"><h3 data-t="trust.8"></h3><p data-t="trust.9"></p></div>
    <div class="tile qa"><h3 data-t="trust.10"></h3><p data-t="trust.11"></p></div>
    <div class="tile qa"><h3 data-t="trust.12"></h3><p data-t="trust.13"></p></div>
  </div>
</section>

<section class="sec wrap" id="price">
  <h2 class="rv" data-t="price.1"></h2>
  <p class="lead rv" data-t="price.2"></p>
  <div class="price">
    <div class="tile pr">
      <div class="seg" id="pSeg"><i></i><button type="button" aria-pressed="true" data-t="price.3"></button><button type="button" aria-pressed="false" data-t="price.4"></button></div>
      <div class="sum num" id="sum" aria-live="polite">60<sup>$</sup></div>
      <p class="per" id="per" data-t="price.5"></p>
      <p class="alt"><b class="amt">50 $</b> <span data-t="price.6"></span></p>
      <span class="sb" data-t="price.7"></span>
      <div class="stp"><button type="button" class="rb" id="opM" aria-label="Менше операторів" data-ta="price.8"><svg class="i"><use href="#i-minus"/></svg></button><b class="num"><span class="roll" id="opN">6</span></b><button type="button" class="rb s" id="opP" aria-label="Більше операторів" data-ta="price.9"><svg class="i"><use href="#i-plus"/></svg></button></div>
    </div>
    <div>
      <ul class="incl tile">
        <li><span class="ck on"><svg class="i"><use href="#i-ok"/></svg></span><bdi data-t="price.10"></bdi></li>
        <li><span class="ck on"><svg class="i"><use href="#i-ok"/></svg></span><bdi data-t="price.11"></bdi></li>
        <li><span class="ck on"><svg class="i"><use href="#i-ok"/></svg></span><bdi data-t="price.12"></bdi></li>
        <li><span class="ck on"><svg class="i"><use href="#i-ok"/></svg></span><bdi data-t="calls.13"></bdi></li>
        <li><span class="ck on"><svg class="i"><use href="#i-ok"/></svg></span><bdi data-t="price.13"></bdi></li>
        <li><span class="ck on"><svg class="i"><use href="#i-ok"/></svg></span><bdi data-t="price.14"></bdi></li>
      </ul>
      <p class="fine" data-t="price.15"></p>
      <p class="fine" data-t="price.16"></p>
      <div class="tile ent"><div><b data-t="price.17"></b><span data-t="price.18"></span></div><button type="button" class="pill t" id="entGo" data-t="price.19"></button></div>
    </div>
  </div>
  <div class="tile faq" id="faq">
    <div class="q"><button type="button" aria-expanded="false" id="q1"><bdi data-t="price.20"></bdi><svg class="i"><use href="#i-dn"/></svg></button><div class="a"><div><p data-t="price.21"></p></div></div></div>
    <div class="q"><button type="button" aria-expanded="false" id="q2"><bdi data-t="price.22"></bdi><svg class="i"><use href="#i-dn"/></svg></button><div class="a"><div><p data-t="price.23"></p></div></div></div>
    <div class="q"><button type="button" aria-expanded="false" id="q3"><bdi data-t="price.24"></bdi><svg class="i"><use href="#i-dn"/></svg></button><div class="a"><div><p data-t="price.25"></p></div></div></div>
    <div class="q"><button type="button" aria-expanded="false" id="q4"><bdi data-t="price.26"></bdi><svg class="i"><use href="#i-dn"/></svg></button><div class="a"><div><p data-t="price.27"></p></div></div></div>
  </div>
</section>

<div class="wrap">
  <section class="tile solid fin" id="start">
    <h2 data-t="start.1"></h2>
    <p data-t="start.2"></p>
    <form class="join" id="leadForm" novalidate>
      <label class="vh" for="lMail" data-t="start.3"></label>
      <input id="lMail" name="email" type="email" data-tp="start.3" autocomplete="email">
      <button class="morph" type="submit" id="leadGo" data-s="idle"><span class="m0" data-t="start.4"></span><span class="m1"><i class="spin"></i><bdi data-t="top.28"></bdi></span><span class="m2"><svg class="i"><use href="#i-ok"/></svg><bdi data-t="start.5"></bdi></span></button>
    </form>
    <div class="toast" id="leadMsg" role="status" aria-live="polite" data-t="start.6"></div>
  </section>
  <div class="foot"><span data-t="start.7"></span>
    <span class="fl"><a href="/privacy" data-t="start.8"></a><a href="/terms" data-t="start.9"></a><a href="/refunds" data-t="start.10"></a><a href="/data-deletion" data-t="start.11"></a><a href="mailto:support@rozmovio.com">support@rozmovio.com</a></span></div>
</div>

<script>
(function(){
  "use strict";

  /* ── Тексти ───────────────────────────────────────────────────────
     Обидві мови поруч, ключ до ключа: так одразу видно пропущений
     переклад, і формулювання правиться в одному місці. */
  var T = ${JSON.stringify(LAND_T)};

  function langGet(){
    try { var s = localStorage.getItem("rz.lang"); if (s && T[s]) return s; } catch(e){}
    /* Адресу /en відкрили свідомо — це і є вибір. Ознаку ставить
       сервер лише англійській сторінці. */
    var srv = document.documentElement.getAttribute("data-srv");
    if (srv && T[srv]) return srv;
    var n = (navigator.language || "en").toLowerCase();
    return (n.indexOf("uk") === 0 || n.indexOf("ru") === 0) ? "uk" : "en";
  }
  function tr(key){ var d = T[langGet()] || T.uk; return d[key] || T.uk[key] || key; }
  function paintLang(v){
    var d = T[v] || T.uk;
    document.documentElement.setAttribute("lang", v === "uk" ? "uk" : "en");
    var nodes = document.querySelectorAll("[data-t]");
    for (var i = 0; i < nodes.length; i++){
      var k = nodes[i].getAttribute("data-t");
      if (d[k] !== undefined) nodes[i].textContent = d[k];
    }
    var ph = document.querySelectorAll("[data-tp]");
    for (var j = 0; j < ph.length; j++){
      var pk = ph[j].getAttribute("data-tp");
      if (d[pk] !== undefined) ph[j].setAttribute("placeholder", d[pk]);
    }
    var al = document.querySelectorAll("[data-ta]");
    for (var a = 0; a < al.length; a++){
      var ak = al[a].getAttribute("data-ta");
      if (d[ak] !== undefined) al[a].setAttribute("aria-label", d[ak]);
    }
    var btns = document.querySelectorAll("[data-lang-btn]");
    for (var b = 0; b < btns.length; b++){
      btns[b].setAttribute("aria-pressed", String(btns[b].getAttribute("data-lang-btn") === v));
    }
  }
  /* Мова перемикається з перезавантаженням: половину сторінки малює
     скрипт із вигаданих розмов, і перемалювати їх на льоту означало б
     тримати другий шлях відтворення заради одного натискання. */
  function langSet(v){
    try { localStorage.setItem("rz.lang", v); } catch(e){}
    location.reload();
  }
  function okMail(v){
    v = (v || "").trim();
    var at = v.indexOf("@"), dot = v.lastIndexOf(".");
    return at > 0 && dot > at + 1 && dot < v.length - 2 && v.indexOf(" ") < 0;
  }
  paintLang(langGet());
  var langBtns = document.querySelectorAll("[data-lang-btn]");
  for (var lb = 0; lb < langBtns.length; lb++){
    langBtns[lb].onclick = function(){ if (this.getAttribute("data-lang-btn") !== langGet()) langSet(this.getAttribute("data-lang-btn")); };
  }

  var doc = document.documentElement;
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  function $(id){ return document.getElementById(id); }
  function all(sel, root){ return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function two(n){ return n < 10 ? "0" + n : n; }
  function mmss(s){ return Math.floor(s / 60) + ":" + two(s % 60); }
  function el(tag, cls, html){ var e = document.createElement(tag); if (cls) e.className = cls; if (html) e.innerHTML = qq(html); return e; }
  function qq(s){ return s.split("^").join(String.fromCharCode(34)); }
  function use(id){ return "<svg class=^i^><use href=^#i-" + id + "^/></svg>"; }

  /* число чи підпис, що перекочується */
  function roll(node, text){
    if (node.textContent === String(text)) return;
    if (reduce){ node.textContent = text; return; }
    node.classList.add("o");
    setTimeout(function(){
      node.textContent = text; node.classList.remove("o"); node.classList.add("n");
      void node.offsetWidth; node.classList.remove("n");
    }, 170);
  }
  /* друк тексту */
  function type(node, text, speed, done){
    clearInterval(node._t); var n = 0; node.textContent = "";
    if (reduce){ node.textContent = text; if (done) done(); return; }
    node._t = setInterval(function(){
      n += 1; node.textContent = text.slice(0, n);
      if (n >= text.length){ clearInterval(node._t); if (done) done(); }
    }, speed);
  }
  /* вкладки з повзунком */
  function Seg(box, onPick){
    var thumb = box.querySelector("i"), btns = all("button", box), cur = 0;
    function place(){ var b = btns[cur]; thumb.style.width = b.offsetWidth + "px"; thumb.style.transform = "translateX(" + b.offsetLeft + "px)"; }
    function pick(i, quiet){
      cur = i; btns.forEach(function(b, k){ b.setAttribute("aria-pressed", String(k === i)); }); place();
      if (onPick && !quiet) onPick(i);
    }
    btns.forEach(function(b, i){ b.addEventListener("click", function(){ pick(i); }); });
    window.addEventListener("resize", place);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(place);
    place();
    return { pick: pick, n: btns.length, cur: function(){ return cur; } };
  }
  /* кнопка, що змінює форму */
  function Morph(btn){
    var sp = all("span", btn), w = {};
    function measure(){ w.idle = sp[0].offsetWidth; w.busy = sp[1].offsetWidth; w.done = sp[2].offsetWidth; btn.style.width = w[btn.getAttribute("data-s")] + "px"; }
    function set(s){ btn.setAttribute("data-s", s); btn.style.width = w[s] + "px"; }
    measure(); window.addEventListener("resize", measure);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(measure);
    return { set: set, run: function(done){ set("busy"); setTimeout(function(){ set("done"); setTimeout(function(){ if (done) done(); }, 1100); }, 1100); } };
  }
  /* цикл плитки: працює лише коли плитку видно */
  var seen = ("IntersectionObserver" in window) ? new IntersectionObserver(function(es){ es.forEach(function(e){ e.target._v = e.isIntersecting; }); }) : null;
  function every(node, ms, offset, fn){
    if (reduce) return;
    if (seen) seen.observe(node);
    var i = 0;
    setTimeout(function(){ setInterval(function(){ if (node._v === false || document.hidden) return; fn(i++); }, ms); }, offset);
  }

  /* ---------- Тема й акцент ---------- */
  var th = $("th");
  function isDark(){ var v = doc.getAttribute("data-theme"); if (v === "dark") return true; if (v === "light") return false; return window.matchMedia("(prefers-color-scheme: dark)").matches; }
  function paintThemeUi(){
    var d = isDark(); th.setAttribute("data-v", d ? "dark" : "light"); $("thLb").textContent = d ? tr("j.1") : tr("top.23");
    all("button", th).forEach(function(b){ b.setAttribute("aria-pressed", String((b.getAttribute("data-v") === "dark") === d)); });
    $("thT").setAttribute("data-d", d ? "1" : "0");
  }
  all("button", th).forEach(function(b){ b.addEventListener("click", function(){ themeSet(b.getAttribute("data-v")); paintThemeUi(); }); });
  $("thT").addEventListener("click", function(){ themeSet(isDark() ? "light" : "dark"); paintThemeUi(); });
  if (window.MutationObserver) new MutationObserver(paintThemeUi).observe(doc, { attributes: true, attributeFilter: ["data-theme"] });
  var mqDark = window.matchMedia("(prefers-color-scheme: dark)");
  if (mqDark.addEventListener) mqDark.addEventListener("change", paintThemeUi);
  paintThemeUi();

  /* ---------- Лічильники ---------- */
  function paintTimers(){
    all(".tm[data-s]").forEach(function(t){
      if (t.classList.contains("ok")) return;
      var s = +t.getAttribute("data-s"); t.textContent = mmss(s); t.classList.toggle("hot", s >= 600);
    });
    all(".tm-raw").forEach(function(t){ t.textContent = mmss(+t.getAttribute("data-s")); });
  }
  if (!reduce) setInterval(function(){
    all(".tm[data-s],.tm-raw").forEach(function(t){ t.setAttribute("data-s", (+t.getAttribute("data-s")) + 1); });
    convs.forEach(function(c){ if (!c.done) c.s += 1; });
    paintTimers();
  }, 1000);

  /* ---------- Стіна: черга ---------- */
  var POOL = [
    [tr("j.2"), tr("j.3"), "vb", tr("j.4"), 1084],
    [tr("j.5"), tr("j.6"), "wa", tr("top.54"), 431],
    [tr("j.7"), tr("j.8"), "ig", tr("j.9"), 126],
    [tr("j.10"), tr("j.11"), "wb", tr("j.12"), 48],
    [tr("j.13"), tr("j.14"), "tg", tr("j.15"), 21],
    [tr("top.37"), tr("j.16"), "wb", tr("j.17"), 9],
    [tr("j.18"), tr("j.19"), "ms", tr("j.20"), 14]
  ];
  var qList = $("qList"), qNext = 4;
  function qRow(d, fresh){
    var r = el("div", "qrow" + (fresh ? " new" : ""),
      "<span class=^av^ style=^--c:var(--c-" + d[2] + ")^>" + d[1] + use(d[2]) + "</span>" +
      "<div><b>" + d[0] + "</b><span class=^pv^>" + d[3] + "</span></div>" +
      "<span class=^tm^ data-s=^" + (fresh ? d[4] % 30 + 4 : d[4]) + "^></span>");
    return r;
  }
  POOL.slice(0, 4).forEach(function(d){ qList.appendChild(qRow(d, false)); });
  every($("tQ"), 1900, 600, function(i){
    var rows = all(".qrow:not(.gone)", qList), top = rows[0];
    if (i % 2 === 0){
      var t = top.querySelector(".tm"); t.classList.add("ok"); t.classList.remove("hot"); t.textContent = tr("j.21");
      roll($("qCnt"), 3);
    } else {
      top.classList.add("gone"); setTimeout(function(){ top.remove(); }, 700);
      var r = qRow(POOL[qNext % POOL.length], true); qNext += 1; qList.appendChild(r);
      requestAnimationFrame(function(){ requestAnimationFrame(function(){ r.classList.remove("new"); paintTimers(); }); });
      roll($("qCnt"), 4);
    }
  });

  /* ---------- Стіна: решта плиток ---------- */
  var tabs = Seg($("tTabs"));
  every($("tTabs"), 2400, 300, function(i){ tabs.pick((i + 1) % 3, true); });

  var send = Morph($("tSend"));
  function sendLoop(){ send.run(function(){ send.set("idle"); }); }
  $("tSend").addEventListener("click", sendLoop);
  every($("tSend"), 4600, 1200, sendLoop);

  var ringFg = document.querySelector("#tRing .fg");
  every($("tRing"), 1700, 900, function(i){
    var k = i % 4 + 1; ringFg.style.strokeDashoffset = 264 * (1 - k / 4); roll($("ringV"), k + "/4");
  });

  var DAYS = [31, 44, 38, 52, 47, 20], bars = all("#tRep .bars i");
  every($("tRep"), 2100, 1500, function(i){
    var k = (i + 2) % 6; bars.forEach(function(b, n){ b.classList.toggle("on", n === k); }); roll($("repV"), DAYS[k]);
  });

  var sws = all("#tSw .sw");
  every($("tSw"), 2300, 700, function(i){ sws[(i + 1) % 2].classList.toggle("on"); });

  var cks = all("#tTeam .ck");
  every($("tTeam"), 2000, 1700, function(i){
    cks[[2, 0, 2, 1][i % 4]].classList.toggle("on");
    roll($("teamN"), all("#tTeam .ck.on").length);
  });

  var stp = all("#tSteps .steps div");
  every($("tSteps"), 2200, 400, function(i){
    var k = (i + 1) % 4;
    stp.forEach(function(d, n){ d.classList.toggle("dn", n < k); d.classList.toggle("cur", n === k); });
    $("stepLb").textContent = k < 3 ? tr("j.22") + " " + (k + 1) + " " + tr("j.23") : tr("j.24");
  });

  var cps = all("#tChips .cp");
  every($("tChips"), 1800, 1000, function(i){ cps.forEach(function(c, n){ c.classList.toggle("on", n === (i + 2) % 4); }); });

  var AI = tr("j.25");
  var ai = $("tAi");
  if (reduce){ ai.setAttribute("data-s", "2"); $("aiTx").textContent = AI; }
  every(ai, 7200, 200, function(){
    ai.setAttribute("data-s", "0"); $("aiTx").textContent = "";
    setTimeout(function(){ ai.setAttribute("data-s", "1"); type($("aiTx"), AI, 26, function(){ ai.setAttribute("data-s", "2"); }); }, 1500);
  });

  var chat = $("tChat"), lns = all(".ln[data-k]", chat);
  function chatShow(k){ lns.forEach(function(l){ var n = +l.getAttribute("data-k"); l.classList.toggle("h", !(n === 1 ? k >= 1 : n === k)); }); }
  if (reduce) chatShow(1);
  every(chat, 1900, 1100, function(i){ chatShow(i % 5 === 4 ? 0 : i % 5); });

  var compTx = $("compTx"), compBtn = document.querySelector("#tComp .rb");
  every($("tComp"), 5200, 2000, function(){
    compTx.classList.remove("ph"); compTx.classList.add("caret");
    type(compTx, tr("j.26"), 55, function(){
      setTimeout(function(){
        compBtn.classList.add("hit");
        setTimeout(function(){ compBtn.classList.remove("hit"); compTx.classList.remove("caret"); compTx.classList.add("ph"); compTx.textContent = tr("top.57"); }, 260);
      }, 700);
    });
  });

  var SLA = [[5, 14], [10, 33], [15, 52], [30, 86]], trI = document.querySelector("#tSla .track i"), trB = document.querySelector("#tSla .track b");
  every($("tSla"), 2500, 1300, function(i){ var v = SLA[(i + 2) % 4]; trI.style.width = v[1] + "%"; trB.style.left = v[1] + "%"; roll($("slaV"), v[0] + " " + tr("j.27")); });

  var stItems = all("#tSt .menu div");
  every($("tSt"), 2600, 500, function(i){
    var k = (i + 2) % 4; stItems.forEach(function(d, n){ d.classList.toggle("on", n === k); });
    roll($("stV"), stItems[k].textContent);
  });

  var codeBox = document.querySelector("#tCode .code"), cells = all("i", codeBox), CODE = "481729";
  if (reduce) cells.forEach(function(c, n){ c.textContent = CODE.charAt(n); });
  every($("tCode"), 520, 0, function(i){
    var k = i % 11;
    if (k < 6){ cells[k].textContent = CODE.charAt(k); cells[k].classList.add("pop"); setTimeout(function(){ cells[k].classList.remove("pop"); }, 220); }
    if (k === 6) codeBox.classList.add("ok");
    if (k === 10){ codeBox.classList.remove("ok"); cells.forEach(function(c){ c.textContent = ""; }); }
  });

  var bdg = $("bdg");
  every($("tFab"), 2100, 800, function(i){
    var k = i % 4;
    if (k === 3){ bdg.classList.add("z"); return; }
    bdg.classList.remove("z"); bdg.textContent = k + 2; bdg.classList.add("pop"); setTimeout(function(){ bdg.classList.remove("pop"); }, 260);
  });

  /* ---------- Кабінет ---------- */
  var convs = [
    { id: 0, n: tr("j.2"), i: tr("j.3"), c: "vb", ch: "Viber", s: 1084, done: false, phone: "+380 67 214 55 08", city: tr("j.28"),
      m: [["in", tr("j.29")], ["in", tr("j.4")]],
      d: tr("j.30"), note: tr("j.31") },
    { id: 1, n: tr("j.5"), i: tr("j.6"), c: "wa", ch: "WhatsApp", s: 431, done: false, phone: "+380 50 731 20 19", city: tr("j.32"),
      m: [["in", tr("j.33")]],
      d: tr("j.34"), note: tr("j.35") },
    { id: 2, n: tr("j.7"), i: tr("j.8"), c: "ig", ch: tr("j.36"), s: 126, done: false, phone: tr("j.37"), city: tr("j.38"), post: tr("j.39"),
      m: [["in", tr("j.9")]],
      d: tr("j.40"), note: tr("j.41") },
    { id: 3, n: tr("j.10"), i: tr("j.11"), c: "wb", ch: tr("channels.14"), s: 48, done: false, phone: "+380 44 300 12 40", city: tr("j.38"),
      m: [["in", tr("j.42")]],
      d: tr("j.43"), note: tr("j.44") },
    { id: 4, n: tr("j.13"), i: tr("j.14"), c: "tg", ch: "Telegram", s: 0, done: true, phone: "+380 93 118 40 02", city: tr("j.45"),
      m: [["in", tr("j.15")], ["out", tr("j.46")]], d: "", note: tr("j.47") }
  ];
  var cur = 1, mine = {}, deskEl = $("deskEl"), dThread = $("dThread"), dSide = $("dSide"), sendBtn = null;
  function rowHtml(c){
    return "<span class=^av^ style=^--c:var(--c-" + c.c + ")^>" + c.i + use(c.c) + "</span>" +
      "<div><b>" + c.n + "</b><span class=^pv^>" + (c.done ? tr("j.48") + " " : "") + c.m[c.m.length - 1][1] + "</span></div>" +
      (c.done ? "<span class=^tm ok^>" + tr("j.21") + "</span>" : "<span class=^tm^ data-s=^" + c.s + "^></span>");
  }
  function drawList(){
    var w = $("dWait"), d = $("dDone"); w.textContent = ""; d.textContent = "";
    convs.slice().sort(function(a, b){ return b.s - a.s; }).forEach(function(c){
      var b = el("button", "drow" + (c.done ? " done" : ""), rowHtml(c));
      b.type = "button"; b.setAttribute("aria-current", String(c.id === cur));
      b.addEventListener("click", function(){ open(c.id); deskEl.setAttribute("data-m", "thread"); });
      (c.done ? d : w).appendChild(b);
    });
    $("dCnt").textContent = convs.filter(function(c){ return !c.done; }).length;
    paintTimers();
  }
  function drawThread(){
    var c = convs[cur];
    if (!c){
      dThread.innerHTML = qq("<div class=^empty^><div><b>" + tr("j.49") + "</b>" + tr("j.50") + "</div></div>");
      dSide.textContent = ""; return;
    }
    var h = "<div class=^t-head^><button type=^button^ class=^back^ id=^back^ aria-label=^" + tr("j.51") + "^>" + use("lt") + "</button>" +
      "<span class=^av^ style=^--c:var(--c-" + c.c + ");width:38px;height:38px^>" + c.i + use(c.c) + "</span>" +
      "<div class=^g^><b>" + c.n + "</b><span>" + c.ch + "</span></div>" +
      "<button type=^button^ class=^take" + (mine[c.id] ? " on" : "") + "^ id=^take^>" + (mine[c.id] ? tr("j.52") : tr("j.53")) + "</button></div>";
    h += "<div class=^t-msgs^ id=^msgs^>";
    if (c.post) h += "<div class=^post^><i></i><div><b>" + tr("j.54") + "</b>" + c.post + "</div></div>";
    c.m.forEach(function(m, k){
      h += "<div class=^ln" + (m[0] === "out" ? " r" : "") + "^ style=^animation-delay:" + (k * 70) + "ms^>" +
        (m[0] === "in" ? "<span class=^av^ style=^--c:var(--c-" + c.c + ")^>" + c.i.charAt(0) + "</span>" : "") + "<div class=^bb^>" + m[1] + "</div></div>";
    });
    if (!c.done) h += "<div class=^waitline^>" + tr("j.55") + " <span class=^tm-raw^ data-s=^" + c.s + "^>" + mmss(c.s) + "</span></div>";
    h += "</div><div class=^t-comp^><label class=^vh^ for=^reply^>" + tr("j.56") + "</label><textarea id=^reply^ placeholder=^" + tr("top.57") + "^></textarea>" +
      "<div class=^t-bar^><button type=^button^ class=^sbtn^ id=^askAi^>" + use("sp") + tr("top.50") + "</button>" +
      "<button type=^button^ class=^morph^ id=^sendReal^ data-s=^idle^><span class=^m0^>" + tr("top.27") + "</span><span class=^m1^><i class=^spin^></i>" + tr("top.28") + "</span><span class=^m2^>" + use("ok") + tr("top.29") + "</span></button></div></div>";
    dThread.innerHTML = qq(h);
    dSide.innerHTML = qq("<div class=^who^><span class=^av^ style=^--c:var(--c-" + c.c + ")^>" + c.i + "</span><b>" + c.n + "</b><span class=^sb^>" + c.ch + "</span></div>" +
      "<div class=^kv^><div><span>" + tr("j.57") + "</span><b>" + c.phone + "</b></div><div><span>" + tr("j.58") + "</span><b>" + c.city + "</b></div><div><span>" + tr("j.59") + "</span><b>" + (c.done ? tr("j.60") : tr("j.61")) + "</b></div></div>" +
      "<div class=^nt^><b>" + tr("j.62") + "</b>" + c.note + "</div>");
    sendBtn = Morph($("sendReal"));
    var ta = $("reply");
    $("back").addEventListener("click", function(){ deskEl.setAttribute("data-m", "list"); });
    $("take").addEventListener("click", function(){ mine[c.id] = !mine[c.id]; this.classList.toggle("on", mine[c.id]); this.textContent = mine[c.id] ? tr("j.52") : tr("j.53"); });
    $("askAi").addEventListener("click", function(){
      if (!c.d) return;
      var n = 0; clearInterval(ta._t); ta.value = "";
      if (reduce){ ta.value = c.d; return; }
      ta._t = setInterval(function(){ n += 2; ta.value = c.d.slice(0, n); if (n >= c.d.length) clearInterval(ta._t); }, 18);
    });
    function doSend(){
      var v = ta.value.trim(); if (!v || c.done) return;
      clearInterval(ta._t); ta.value = ""; c.m.push(["out", v]); c.done = true; c.s = 0; mine[c.id] = true;
      var wl = dThread.querySelector(".waitline"); if (wl) wl.remove();
      var ln = el("div", "ln r"); var bb = el("div", "bb"); bb.textContent = v; ln.appendChild(bb); $("msgs").appendChild(ln);
      sendBtn.run(function(){
        var nx = convs.filter(function(x){ return !x.done; }).sort(function(a, b){ return b.s - a.s; })[0];
        cur = nx ? nx.id : -1; drawList(); drawThread();
      });
      drawList();
    }
    $("sendReal").addEventListener("click", doSend);
    ta.addEventListener("keydown", function(e){ if (e.key === "Enter" && !e.shiftKey){ e.preventDefault(); doSend(); } });
  }
  function open(id){ cur = id; drawList(); drawThread(); }
  Seg($("dTabs"));
  drawList(); drawThread();
  paintTimers();

  /* ---------- Поява заголовків ---------- */
  var rvs = all(".rv");
  if ("IntersectionObserver" in window && !reduce){
    var ob = new IntersectionObserver(function(es){ es.forEach(function(e){ if (e.isIntersecting){ e.target.classList.add("is"); ob.unobserve(e.target); } }); }, { rootMargin: "0px 0px -10% 0px" });
    rvs.forEach(function(x){ ob.observe(x); });
  } else rvs.forEach(function(x){ x.classList.add("is"); });

  /* ---------- Ціна ---------- */
  var yearly = false, ops = 6, sum = $("sum"), per = $("per"), shown = 60, target = 60, anim = 0;
  function paintSum(v){ sum.innerHTML = Math.round(v) + "<sup>$</sup>"; }
  function price(){
    if (ops >= 15){
      roll($("opN"), "15+"); sum.classList.add("ask"); sum.textContent = tr("j.63");
      per.textContent = tr("j.64"); return;
    }
    roll($("opN"), ops); sum.classList.remove("ask");
    target = (yearly ? 50 : 60) + Math.max(0, ops - 10) * 5;
    per.textContent = (yearly ? tr("j.65") + " " : tr("j.66") + " ") + (ops <= 10 ? tr("j.67") : tr("j.68") + " " + (ops - 10) + " " + tr("j.69"));
    cancelAnimationFrame(anim);
    if (reduce || sum.textContent.indexOf("$") < 0){ shown = target; paintSum(shown); return; }
    (function go(){ shown += (target - shown) * 0.22; if (Math.abs(target - shown) < 0.5) shown = target; paintSum(shown); if (shown !== target) anim = requestAnimationFrame(go); })();
  }
  Seg($("pSeg"), function(i){ yearly = i === 1; price(); });
  $("opM").addEventListener("click", function(){ ops = Math.max(1, ops - 1); price(); });
  $("opP").addEventListener("click", function(){ ops = Math.min(15, ops + 1); price(); });

  /* ---------- Питання і форма ---------- */
  all(".faq button").forEach(function(b){ b.addEventListener("click", function(){ b.setAttribute("aria-expanded", b.getAttribute("aria-expanded") === "true" ? "false" : "true"); }); });
  /* Заявка. Іде на сервер, а не в поштовий клієнт: лист із mailto
     губиться в половині випадків, а заявка має дійти. */
  var lead = Morph($("leadGo")), leadNote = "", leadBusy = false;
  function leadSay(text){ $("leadMsg").textContent = text; }
  $("entGo").addEventListener("click", function(){
    leadNote = tr("pr.eseed") + ops;
    $("start").scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "center" });
    setTimeout(function(){ $("lMail").focus(); }, 500);
  });
  $("leadForm").addEventListener("submit", function(e){
    e.preventDefault();
    if (leadBusy) return;
    var v = $("lMail").value.trim();
    if (!okMail(v)){ leadSay(tr("e.mail")); $("lMail").focus(); return; }
    leadBusy = true; lead.set("busy"); leadSay("");
    fetch("/leads", { method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ email: v, note: leadNote, locale: langGet() }) })
      .then(function(r){
        if (r.status === 429) throw new Error("rate");
        if (!r.ok) throw new Error("http");
        lead.set("done"); $("lMail").disabled = true; leadSay(tr("tr.okp"));
      })
      .catch(function(err){
        leadBusy = false; lead.set("idle");
        leadSay(String(err.message) === "rate" ? tr("e.rate") : tr("e.net"));
      });
  });
})();
</script>

</body>
</html>`;

export interface LandingDeps {
  pool: Pool;
  mailer: Mailer;
  /** Кому уходит письмо о новой заявке. */
  notifyTo: string;
  /** Ключ сайта нашего собственного чата: пусто — виджета на странице нет. */
  webchatKey?: string;
  log: (level: 'info' | 'warn', msg: string, extra?: Record<string, unknown>) => void;
  /** Куда ещё сообщить о заявке: группа в Telegram, пуш, почта команды. */
  onLead?: (lead: {
    id: string;
    name?: string | null;
    company?: string | null;
    email: string;
    phone?: string | null;
    note?: string | null;
  }) => void;
}

interface LeadBody {
  name?: string;
  company?: string;
  email?: string;
  phone?: string;
  channels?: string;
  note?: string;
  locale?: string;
}

/** Обрезка до разумной длины: поле формы не должно становиться каналом загрузки данных. */
function clip(v: unknown, max: number): string | null {
  if (typeof v !== 'string') return null;
  const s = v.trim().slice(0, max);
  return s.length ? s : null;
}

function validEmail(v: string): boolean {
  const at = v.indexOf('@');
  const dot = v.lastIndexOf('.');
  return at > 0 && dot > at + 1 && dot < v.length - 2 && !v.includes(' ') && v.length <= 254;
}

/**
 * Наш собственный чат на нашей же промо-странице.
 *
 * Тот же виджет, который мы предлагаем клиентам, и подключён он ровно
 * так же — одной строкой с ключом сайта. Смысл двойной: человеку с
 * вопросом не нужно искать почту, а мы первыми видим, если в виджете
 * что-то сломалось.
 *
 * Ключ приходит из окружения, а не лежит в коде: он привязан к
 * конкретному каналу конкретного арендатора, и его замена не должна
 * требовать правки исходников. Ключ публичный — он и так виден в
 * исходном коде страницы, — но проверяется на вид: случайная опечатка
 * в переменной не должна превращаться в кусок разметки.
 */
export function widgetTag(siteKey: string): string {
  const key = (siteKey ?? '').trim();
  if (!key || !/^wc[a-z0-9]{6,60}$/.test(key)) return '';
  return `<script src="/chat.js" data-key="${key}" async></script>`;
}

/**
 * Готовая промо-страница: разметка плюс наш чат.
 *
 * Собирать её нужно ровно здесь и только так. Страница отдаётся из двух
 * мест — по /promo и по корню на домене сайта, — и первая же попытка
 * приписать виджет к одному из них закончилась тем, что на самом
 * rozmovio.com чата не оказалось: корень отдавал исходную разметку в
 * обход вставки. Поэтому сырой LANDING_HTML остаётся материалом для
 * тестов, а наружу обе точки отдают результат этой функции.
 */
/* ══════════════ Страница с текстом, а не с пустыми узлами ══════════
 *
 * До этого страница приходила почти пустой: сто двадцать три узла без
 * текста и скрипт, который их наполняет. Google так умеет — вторым
 * проходом, с задержкой и без гарантий. Читалки ИИ — GPTBot, ClaudeBot,
 * PerplexityBot — JavaScript в большинстве своём не выполняют вовсе, и
 * видели страницу из полутора сотен символов: в ответах про такой
 * продукт не рассказывают, потому что рассказывать нечего.
 *
 * Теперь тот же словарь раскрывается на сервере. Скрипт на странице
 * остаётся — он переключает язык на лету, и переписывает текст тем же
 * самым значением, так что видимой разницы нет.
 */

const ESC: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' };
const esc = (v: string): string => v.replace(/[&<>"]/g, (c) => ESC[c] as string);

/** Заголовок вкладки и описание для поиска — у каждого языка свои. */
/**
 * Строка, после которой встаёт собранная голова.
 *
 * Взята из самой разметки, а не написана заново: разойдись они хоть
 * одним пробелом, замена молча не сработает и голова уедет в конец —
 * то есть ровно туда, откуда её и убирали. Ниже стоит проверка.
 */
const VIEWPORT = '<meta name="viewport" content="width=device-width, initial-scale=1">';

const META: Record<string, { title: string; desc: string; ogTitle: string; ogDesc: string }> = {
  uk: {
    title: 'Rozmovio — всі переписки з клієнтами в одному вікні',
    desc:
      'Telegram, Instagram Direct, Messenger, WhatsApp і чат на сайті в одній скриньці. ' +
      'Працює у браузері та вбудовується у Zoho CRM, Pipedrive чи Бітрікс24.',
    ogTitle: 'Rozmovio — одна скринька для всіх переписок з клієнтами',
    ogDesc: 'Месенджери і чат на сайті в одному вікні. У браузері або всередині вашої CRM. 14 днів безкоштовно.',
  },
  en: {
    title: 'Rozmovio — every customer chat in one window',
    desc:
      'Telegram, Instagram Direct, Messenger, WhatsApp and website chat in one shared inbox. ' +
      'Works in the browser and embeds into Zoho CRM, Pipedrive or Bitrix24.',
    ogTitle: 'Rozmovio — one inbox for every customer conversation',
    ogDesc: 'Messengers and website chat in one window. In the browser or inside your CRM. 14 days free.',
  },
};

/**
 * Что мы такое — машиночитаемо.
 *
 * Отсюда поисковик и ИИ берут факты: как называется, что делает,
 * сколько стоит. Без этого блока цену приходится вычитывать из
 * вёрстки, а её оттуда никто не вычитывает.
 */
function jsonLd(lang: string, origin: string): string {
  const m = META[lang] ?? (META['uk'] as { title: string; desc: string });
  const url = lang === 'en' ? `${origin}/en` : `${origin}/`;
  const data = [
    {
      '@context': 'https://schema.org',
      '@type': 'Organization',
      name: 'Rozmovio',
      url: `${origin}/`,
      logo: `${origin}/icon-512.png`,
      email: 'support@rozmovio.com',
      sameAs: [] as string[],
    },
    {
      '@context': 'https://schema.org',
      '@type': 'SoftwareApplication',
      name: 'Rozmovio',
      applicationCategory: 'BusinessApplication',
      operatingSystem: 'Web',
      url,
      description: m.desc,
      inLanguage: lang === 'en' ? 'en' : 'uk',
      offers: {
        '@type': 'Offer',
        price: '50',
        priceCurrency: 'USD',
        // Цена за месяц при оплате за год — ровно то, что написано на
        // карточке. Расходись они, поисковик показал бы чужую цифру.
        description: lang === 'en' ? 'per month, billed yearly' : 'за місяць при оплаті за рік',
        url: `${url}#price`,
      },
    },
  ];
  return `<script type="application/ld+json">${JSON.stringify(data).replace(/</g, '\\u003c')}</script>`;
}

/**
 * Сборка страницы на одном языке.
 *
 * Заполняются только пустые узлы: у тех, где текст уже написан руками,
 * забирать его нечем и незачем.
 */
export function landingPage(
  webchatKey: string,
  lang = 'uk',
  origin = 'https://www.rozmovio.com',
  appUrl = '',
): string {
  const dict = LAND_T[lang] ?? (LAND_T['uk'] as Record<string, string>);
  const m = META[lang] ?? (META['uk'] as (typeof META)['uk']);
  const url = lang === 'en' ? `${origin}/en` : `${origin}/`;

  let html = LANDING_HTML;

  /* 0. Вход в кабинет. Кабинет живёт на своём домене: вход через
        Facebook и Zoho возвращает человека именно туда, и сессия тоже
        там. Ссылка /app с промо-домена открыла бы тот же кабинет под
        чужим адресом — без сохранённого входа. Если адрес кабинета не
        задан или задан мусором, остаётся относительная ссылка. */
  if (/^https:[/][/][a-z0-9.-]+(:[0-9]+)?$/i.test(appUrl)) {
    html = html.replace('href="/app"', 'href="' + appUrl + '/app"');
  }

  // 1. Текст узлов.
  html = html.replace(
    /(<(\w+)\b[^>]*\bdata-t="([^"]+)"[^>]*>)<\/\2>/g,
    (all, open: string, tagName: string, key: string) => {
      const v = dict[key];
      return v === undefined ? all : `${open}${esc(v)}</${tagName}>`;
    },
  );

  // 2. Заглушки полей.
  html = html.replace(/<(input|textarea)\b([^>]*\bdata-tp="([^"]+)")([^>]*)>/g, (all, tagName: string, a: string, _k: string, b: string) => {
    const key = /data-tp="([^"]+)"/.exec(a)?.[1] ?? '';
    const v = dict[key];
    return v === undefined ? all : `<${tagName}${a}${b} placeholder="${esc(v)}">`;
  });

  /* 3. Язык. Признак data-srv стоит только у английской страницы: по
        нему скрипт понимает, что адрес /en открыли осознанно, и не
        переключает обратно по языку браузера. У украинской его нет —
        там прежнее правило по языку системы остаётся. */
  html = html.replace(
    '<html lang="uk">',
    lang === 'en' ? '<html lang="en" data-srv="en">' : '<html lang="uk">',
  );

  /* 4. Голова: свои заголовки, адреса и факты.

        Всё это встаёт первой же строкой после viewport, до стилей.
        Порядок здесь не косметика: тот, кто рисует карточку ссылки —
        Telegram, Viber, соцсеть — читает не весь документ, а первые
        несколько десятков килобайт. Стили на этой странице занимают
        около 38 КБ, и og:image, поставленный после них, до читателя
        просто не доезжает: ссылка выходит без картинки, хотя в HTML
        всё написано. */
  const head =
    `<title>${esc(m.title)}</title>` + NL +
    `<meta name="description" content="${esc(m.desc)}">` + NL +
    `<link rel="canonical" href="${url}">` + NL +
    `<link rel="alternate" hreflang="uk" href="${origin}/">` + NL +
    `<link rel="alternate" hreflang="en" href="${origin}/en">` + NL +
    `<link rel="alternate" hreflang="x-default" href="${origin}/">` + NL +
    `<meta property="og:title" content="${esc(m.ogTitle)}">` + NL +
    `<meta property="og:description" content="${esc(m.ogDesc)}">` + NL +
    `<meta property="og:type" content="website">` + NL +
    `<meta property="og:url" content="${url}">` + NL +
    `<meta property="og:site_name" content="Rozmovio">` + NL +
    `<meta property="og:locale" content="${lang === 'en' ? 'en_US' : 'uk_UA'}">` + NL +
    `<meta property="og:image" content="${origin}/og.png">` + NL +
    `<meta property="og:image:width" content="1200">` + NL +
    `<meta property="og:image:height" content="630">` + NL +
    `<meta name="twitter:card" content="summary_large_image">` + NL +
    jsonLd(lang, origin);

  html = html
    .replace(/<title>[^<]*<\/title>\n/, '')
    .replace(/<meta name="description"[^>]*>\n/, '')
    .replace(/<meta property="og:title"[^>]*>\n/, '')
    .replace(/<meta property="og:description"[^>]*>\n/, '')
    .replace(/<meta property="og:type"[^>]*>\n/, '')
    .replace(VIEWPORT, VIEWPORT + NL + head);

  const tag = widgetTag(webchatKey);
  return tag ? html.replace('</body>', tag + NL + '</body>') : html;
}

export function registerLanding(app: FastifyInstance, opts: LandingDeps): void {
  const page = landingPage(opts.webchatKey ?? '');

  const send = async (_req: unknown, reply: FastifyReply) =>
    reply
      .type('text/html; charset=utf-8')
      // Кэш на пять минут: страница публичная и одинаковая для всех,
      // но после правки текста не хочется ждать час.
      .header('cache-control', 'public, max-age=300')
      .send(page);

  app.get('/promo', send);

  /**
   * Заявка с промо-страницы.
   *
   * Публичный обработчик без авторизации, поэтому три ограничения:
   * длина полей, одна заявка с адреса в час и никакого вывода
   * присланного текста в ответ. Ответ всегда одинаковый — по нему
   * нельзя узнать, есть ли уже такой адрес в базе.
   */
  app.post<{ Body: LeadBody }>('/leads', async (req, reply) => {
    const body = req.body ?? {};
    const email = (clip(body.email, 254) ?? '').toLowerCase();
    if (!validEmail(email)) return reply.code(400).send({ error: 'bad_email' });

    const lead = {
      name: clip(body.name, 120),
      company: clip(body.company, 160),
      email,
      phone: clip(body.phone, 60),
      channels: clip(body.channels, 200),
      note: clip(body.note, 2000),
      locale: clip(body.locale, 8),
    };

    const fresh = await withSystem(opts.pool, 'заявка с промо-страницы', async (db) => {
      const { rows } = await db.query<{ id: string }>(
        `SELECT id FROM leads
          WHERE lower(email) = $1 AND created_at > now() - interval '1 hour'
          LIMIT 1`,
        [email],
      );
      if (rows.length) return null;

      const ip = (req.headers['x-forwarded-for'] ?? '').toString().split(',')[0]?.trim() || null;
      const inserted = await db.query<{ id: string }>(
        `INSERT INTO leads (name, email, phone, company, channels, note, locale, ip)
         VALUES ($1,$2,$3,$4,$5,$6,$7, nullif($8,'')::inet)
         RETURNING id`,
        [lead.name, lead.email, lead.phone, lead.company, lead.channels, lead.note, lead.locale, ip],
      );
      return inserted.rows[0]?.id ?? null;
    });

    if (!fresh) {
      opts.log('info', 'Повторная заявка с того же адреса в пределах часа');
      return reply.code(429).send({ error: 'too_soon' });
    }

    opts.log('info', 'Новая заявка с промо-страницы', { id: fresh, channels: lead.channels });

    // Письмо отправляем после записи и не роняем ответ, если почта
    // недоступна: заявка уже в базе, а человек не должен видеть ошибку
    // из-за чужого сбоя.
    const lines = [
      'Новая заявка с промо-страницы Rozmovio',
      '',
      'Имя: ' + (lead.name ?? '—'),
      'Компания: ' + (lead.company ?? '—'),
      'Почта: ' + lead.email,
      'Телефон: ' + (lead.phone ?? '—'),
      'Каналы: ' + (lead.channels ?? '—'),
      'Язык страницы: ' + (lead.locale ?? '—'),
      '',
      'Сообщение:',
      lead.note ?? '—',
    ].join(NL);

    opts.mailer
      .send({
        to: opts.notifyTo,
        subject: 'Rozmovio: заявка от ' + lead.email,
        text: lines,
        html: '<pre style="font:14px/1.6 ui-monospace,Menlo,monospace">' +
          lines.replace(/&/g, '&amp;').replace(/</g, '&lt;') + '</pre>',
      })
      .catch((err: unknown) =>
        opts.log('warn', 'Письмо о заявке не ушло', { error: String(err) }),
      );

    opts.onLead?.({
      id: fresh,
      name: lead.name ?? null,
      company: lead.company ?? null,
      email: lead.email,
      phone: lead.phone ?? null,
      note: lead.note ?? null,
    });

    return reply.code(201).send({ ok: true });
  });
}
