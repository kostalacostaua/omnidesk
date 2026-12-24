/**
 * Страницы витрины под отдельные запросы.
 *
 * Главная отвечает на вопрос «что это за сервис», и в поиске её находят
 * те, кто уже знает название. Человек, который ищет «месенджери в Zoho
 * CRM» или «чати Rozetka і Prom.ua в одному вікні», ищет ответ на свой
 * вопрос — и ему нужна страница ровно про это, со своим заголовком,
 * адресом и текстом.
 *
 * Страница собирается из главной: та же голова со стилями, та же
 * навигация, та же форма заявки и подвал. Меняется середина и скрипт.
 * Так новая страница не может разойтись с главной в оформлении, а
 * правка стилей главной доезжает сюда сама.
 *
 * Скрипт у этих страниц свой и короткий. Скрипт главной рисует
 * рабочее место и счётчик цены, которых здесь нет: без своих узлов он
 * остановился бы на первой строке и унёс бы с собой форму заявки.
 */
import { LAND_T, landingPage } from './landing.js';

const NL = String.fromCharCode(10);
const ESC: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' };
const esc = (v: string): string => v.replace(/[&<>"]/g, (c) => ESC[c] as string);

type Pair = [string, string];

export interface TopicText {
  /** Заголовок вкладки и сниппета. */
  title: string;
  desc: string;
  h1: string;
  lead: string;
  what: { h2: string; lead: string; tiles: Pair[] };
  how: { h2: string; lead: string; steps: Pair[] };
  faq: { h2: string; items: Pair[] };
  /** Ссылки на соседние страницы: подпись и текст ссылок. */
  more: { lead: string; home: string; other: string };
}

export type TopicLang = 'uk' | 'en';

export const TOPICS: Record<string, { other: string; t: Record<TopicLang, TopicText> }> = {
  'zoho-crm': {
    other: 'rozetka-prom',
    t: {
      uk: {
        title: 'Месенджери в Zoho CRM: WhatsApp, Telegram, Viber, Instagram — Rozmovio',
        desc:
          'WhatsApp, Telegram, Viber та Instagram у Zoho CRM. Листування видно в картці ліда чи контакту, ' +
          'нове звернення саме стає лідом, а відповідати можна не виходячи з CRM.',
        h1: 'Месенджери в Zoho CRM',
        lead:
          'WhatsApp, Telegram, Viber, Instagram і чат на сайті — у картці клієнта в Zoho CRM. ' +
          'Нове звернення саме стає лідом, а менеджер відповідає, не виходячи з CRM.',
        what: {
          h2: 'Що зʼявляється у вашій Zoho CRM',
          lead:
            'Rozmovio збирає повідомлення з усіх каналів в одну чергу й показує її там, де працює менеджер, — у Zoho.',
          tiles: [
            [
              'Листування в картці клієнта',
              'Відкриваєте ліда чи контакт у Zoho — поруч уся переписка з ним з усіх каналів. Відповісти можна там само, у картці.',
            ],
            [
              'Нове звернення стає лідом',
              'Клієнт написав уперше — у Zoho зʼявляється лід або контакт. Якщо людина з таким номером уже є в CRM, розмова привʼязується до неї, без дубля.',
            ],
            [
              'Уся скринька вкладкою в меню Zoho',
              'Rozmovio відкривається вкладкою у верхньому меню Zoho CRM: черга, відповіді, картка клієнта. Друге вікно тримати відкритим не треба.',
            ],
            [
              'Замовлення з розмови',
              'Оператор збирає замовлення з каталогу товарів Zoho просто в діалозі. У картці видно попередні замовлення клієнта: стадію і суму.',
            ],
            [
              'Одна черга на команду',
              'Видно, хто взяв розмову і хто з клієнтів чекає надто довго. Нотатки для колег клієнт не бачить.',
            ],
            [
              'Дзвінки WhatsApp і Telegram',
              'Клієнт дзвонить у месенджері — оператор відповідає у браузері. Запис про дзвінок лишається у стрічці розмови.',
            ],
          ],
        },
        how: {
          h2: 'Як підключити',
          lead: 'Без розробника і без встановлення з Marketplace.',
          steps: [
            [
              'Увійдіть через Zoho',
              'У кабінеті Rozmovio на сторінці інтеграцій натисніть «Увійти через Zoho» акаунтом своєї організації. Дата-центр — EU, US чи інший — обираєте там само.',
            ],
            [
              'Підключіть канали',
              'WhatsApp Business, Telegram, Viber, Instagram, Messenger, чат на сайті. Каналів може бути скільки завгодно, ціна від цього не залежить.',
            ],
            [
              'Додайте Rozmovio в Zoho',
              'Віджет у картку клієнта і вкладку в меню додаєте в налаштуваннях Zoho за покроковою інструкцією з кабінету.',
            ],
          ],
        },
        faq: {
          h2: 'Часті запитання',
          items: [
            [
              'Які месенджери можна підключити до Zoho CRM?',
              'WhatsApp Business, Telegram (бот і особистий номер), Viber для бізнесу, Instagram Direct, Facebook Messenger і чат на сайті, а також чати покупців Rozetka і Prom.ua.',
            ],
            [
              'Чи можна відповідати клієнту просто із Zoho CRM?',
              'Так. Відповідь пишете у віджеті в картці клієнта або у вкладці Rozmovio в меню Zoho, а клієнт отримує її у своєму месенджері від вашого акаунта.',
            ],
            [
              'Що буде з клієнтами, які вже є в CRM?',
              'Rozmovio шукає людину в Zoho за номером телефону — спершу серед контактів, потім серед лідів. Знайшов — привʼязує розмову до наявного запису, а не створює новий.',
            ],
            [
              'Чи працює це з Zoho в дата-центрі EU?',
              'Так. Під час підключення обираєте дата-центр своєї організації: EU, US, IN, AU та інші.',
            ],
            [
              'Скільки це коштує?',
              'Одна ціна на компанію: вона не залежить від кількості каналів, повідомлень чи клієнтів. Перші 14 днів безкоштовно і без картки.',
            ],
          ],
        },
        more: {
          lead: 'Ще про Rozmovio:',
          home: 'усі канали та ціна',
          other: 'чати Rozetka і Prom.ua в одному вікні',
        },
      },
      en: {
        title: 'Messengers in Zoho CRM: WhatsApp, Telegram, Viber, Instagram — Rozmovio',
        desc:
          'WhatsApp, Telegram, Viber and Instagram inside Zoho CRM. The conversation sits on the lead or contact record, ' +
          'a new enquiry becomes a lead by itself, and you reply without leaving the CRM.',
        h1: 'Messengers in Zoho CRM',
        lead:
          'WhatsApp, Telegram, Viber, Instagram and website chat on the customer record in Zoho CRM. ' +
          'A new enquiry becomes a lead by itself, and the manager replies without leaving the CRM.',
        what: {
          h2: 'What appears in your Zoho CRM',
          lead:
            'Rozmovio gathers messages from every channel into one queue and shows it where the manager already works — in Zoho.',
          tiles: [
            [
              'The conversation on the record',
              'Open a lead or contact in Zoho and the whole conversation from every channel is next to it. You can reply right there, on the record.',
            ],
            [
              'A new enquiry becomes a lead',
              'A customer writes for the first time and a lead or contact appears in Zoho. If a person with that phone number is already in the CRM, the conversation is linked to them, with no duplicate.',
            ],
            [
              'The whole inbox as a tab in Zoho',
              'Rozmovio opens as a tab in the top menu of Zoho CRM: the queue, replies and the customer card. No second window to keep open.',
            ],
            [
              'Orders from the conversation',
              'The operator builds an order from the Zoho product catalogue right in the dialogue. The card shows the customer’s previous orders with stage and amount.',
            ],
            [
              'One queue for the team',
              'You see who took a conversation and which customer has been waiting too long. Notes for colleagues stay hidden from the customer.',
            ],
            [
              'WhatsApp and Telegram calls',
              'The customer calls in the messenger and the operator answers in the browser. A record of the call stays in the conversation.',
            ],
          ],
        },
        how: {
          h2: 'How to connect',
          lead: 'No developer and nothing to install from the Marketplace.',
          steps: [
            [
              'Sign in with Zoho',
              'On the integrations page of the Rozmovio workspace, press “Sign in with Zoho” with your organisation’s account. You pick the data centre — EU, US or another — right there.',
            ],
            [
              'Connect your channels',
              'WhatsApp Business, Telegram, Viber, Instagram, Messenger, website chat. Connect as many as you need; the price does not depend on it.',
            ],
            [
              'Add Rozmovio to Zoho',
              'You add the widget to the customer record and the tab to the menu in Zoho settings, following the step-by-step guide in the workspace.',
            ],
          ],
        },
        faq: {
          h2: 'Frequently asked questions',
          items: [
            [
              'Which messengers can be connected to Zoho CRM?',
              'WhatsApp Business, Telegram (a bot and a personal number), Viber for business, Instagram Direct, Facebook Messenger and website chat, plus buyer chats from Rozetka and Prom.ua.',
            ],
            [
              'Can I reply to a customer from inside Zoho CRM?',
              'Yes. You write the reply in the widget on the customer record or in the Rozmovio tab in the Zoho menu, and the customer receives it in their messenger from your account.',
            ],
            [
              'What happens to customers who are already in the CRM?',
              'Rozmovio looks the person up in Zoho by phone number — contacts first, then leads. If found, the conversation is linked to the existing record instead of creating a new one.',
            ],
            [
              'Does it work with Zoho in the EU data centre?',
              'Yes. When connecting you choose your organisation’s data centre: EU, US, IN, AU and others.',
            ],
            [
              'How much does it cost?',
              'One price per company: it does not depend on the number of channels, messages or customers. The first 14 days are free, no card needed.',
            ],
          ],
        },
        more: {
          lead: 'More about Rozmovio:',
          home: 'all channels and pricing',
          other: 'Rozetka and Prom.ua chats in one window',
        },
      },
    },
  },

  'rozetka-prom': {
    other: 'zoho-crm',
    t: {
      uk: {
        title: 'Чати Rozetka і Prom.ua в одному вікні — Rozmovio',
        desc:
          'Повідомлення покупців з Rozetka та Prom.ua в одній скриньці з Instagram, Telegram і Viber. ' +
          'Видно замовлення, про яке пишуть, а відповідь іде покупцеві на маркетплейс.',
        h1: 'Чати Rozetka і Prom.ua в одному вікні',
        lead:
          'Питання покупців з маркетплейсів приходять у ту саму чергу, що й Instagram, Telegram та Viber. ' +
          'Відповідаєте з однієї скриньки — покупець отримує відповідь у Rozetka чи Prom.ua.',
        what: {
          h2: 'Маркетплейси поруч із месенджерами',
          lead:
            'Не треба тримати відкритими кабінети продавця і перевіряти їх по черзі: нове повідомлення саме зʼявляється в черзі.',
          tiles: [
            [
              'Чати Rozetka',
              'Питання покупців про замовлення й товари приходять у скриньку. Відповідь іде покупцеві в чат Rozetka.',
            ],
            [
              'Чати Prom.ua',
              'Повідомлення покупців разом із замовленням чи товаром, про який пишуть. Імʼя й телефон покупця — у картці.',
            ],
            [
              'Одна черга з месенджерами',
              'Маркетплейси стоять поруч з Instagram, WhatsApp, Telegram і Viber. Першим у черзі той, хто чекає найдовше.',
            ],
            [
              'Видно, хто відповідає',
              'Розмову бере один оператор, і решта команди це бачить. Двох різних відповідей одному покупцеві не буде.',
            ],
            [
              'Нова пошта в картці покупця',
              'Посилки клієнта за номером телефону, перевірка ТТН і створення накладної — поруч із розмовою.',
            ],
            [
              'Покупець потрапляє в CRM',
              'Звернення стає лідом у Zoho CRM, Бітрікс24 чи Pipedrive, а замовлення можна зібрати просто з діалогу.',
            ],
          ],
        },
        how: {
          h2: 'Як підключити',
          lead: 'Обидва маркетплейси підключаються в розділі «Канали» кабінету Rozmovio.',
          steps: [
            [
              'Rozetka',
              'У Rozetka немає ключа API, тому потрібні логін і пароль менеджера магазину. Пароль зберігається зашифрованим.',
            ],
            [
              'Prom.ua',
              'У кабінеті Prom.ua створіть API-токен із доступом до чату: Налаштування → Управління API-токенами. Вставте його в Rozmovio.',
            ],
            [
              'Повідомлення приходять самі',
              'Rozmovio перевіряє маркетплейси щохвилини. Нове повідомлення зʼявляється в черзі із затримкою до однієї-двох хвилин.',
            ],
          ],
        },
        faq: {
          h2: 'Часті запитання',
          items: [
            [
              'Чи побачить покупець, що йому відповіли не з кабінету маркетплейсу?',
              'Ні. Відповідь приходить у той самий чат Rozetka чи Prom.ua від імені вашого магазину.',
            ],
            [
              'Як швидко приходять повідомлення з Rozetka і Prom.ua?',
              'Маркетплейси не надсилають повідомлення самі, тож Rozmovio забирає їх щохвилини. Затримка — до однієї-двох хвилин.',
            ],
            [
              'Чи можна надсилати покупцям фото й файли?',
              'Поки що з Rozmovio в чати маркетплейсів іде тільки текст.',
            ],
            [
              'Які ще канали можна підключити?',
              'Instagram Direct, WhatsApp Business, Telegram, Viber для бізнесу, Facebook Messenger і чат на сайті. Усі вони в одній черзі з маркетплейсами.',
            ],
            [
              'Скільки це коштує?',
              'Одна ціна на компанію: вона не залежить від кількості каналів, повідомлень чи клієнтів. Перші 14 днів безкоштовно і без картки.',
            ],
          ],
        },
        more: {
          lead: 'Ще про Rozmovio:',
          home: 'усі канали та ціна',
          other: 'месенджери в Zoho CRM',
        },
      },
      en: {
        title: 'Rozetka and Prom.ua chats in one window — Rozmovio',
        desc:
          'Buyer messages from Rozetka and Prom.ua in one inbox with Instagram, Telegram and Viber. ' +
          'You see the order they are writing about, and the reply goes to the buyer on the marketplace.',
        h1: 'Rozetka and Prom.ua chats in one window',
        lead:
          'Buyer questions from the marketplaces arrive in the same queue as Instagram, Telegram and Viber. ' +
          'You reply from one inbox and the buyer gets the answer in Rozetka or Prom.ua.',
        what: {
          h2: 'Marketplaces next to your messengers',
          lead:
            'No need to keep seller accounts open and check them in turn: a new message shows up in the queue by itself.',
          tiles: [
            [
              'Rozetka chats',
              'Buyer questions about orders and products arrive in the inbox. The reply goes to the buyer in the Rozetka chat.',
            ],
            [
              'Prom.ua chats',
              'Buyer messages together with the order or product they are about. The buyer’s name and phone are on the card.',
            ],
            [
              'One queue with the messengers',
              'Marketplaces sit next to Instagram, WhatsApp, Telegram and Viber. First in the queue is whoever has waited longest.',
            ],
            [
              'You see who is replying',
              'One operator takes the conversation and the rest of the team sees it. A buyer never gets two different answers.',
            ],
            [
              'Nova Poshta on the buyer card',
              'The customer’s parcels by phone number, waybill tracking and creating a waybill — next to the conversation.',
            ],
            [
              'The buyer lands in your CRM',
              'The enquiry becomes a lead in Zoho CRM, Bitrix24 or Pipedrive, and an order can be built right from the dialogue.',
            ],
          ],
        },
        how: {
          h2: 'How to connect',
          lead: 'Both marketplaces are connected in the “Channels” section of the Rozmovio workspace.',
          steps: [
            [
              'Rozetka',
              'Rozetka has no API key, so the login and password of a shop manager are needed. The password is stored encrypted.',
            ],
            [
              'Prom.ua',
              'In the Prom.ua seller account create an API token with chat access: Settings → API token management. Paste it into Rozmovio.',
            ],
            [
              'Messages arrive by themselves',
              'Rozmovio checks the marketplaces every minute. A new message appears in the queue with a delay of up to one or two minutes.',
            ],
          ],
        },
        faq: {
          h2: 'Frequently asked questions',
          items: [
            [
              'Will the buyer notice that the reply did not come from the marketplace account?',
              'No. The reply arrives in the same Rozetka or Prom.ua chat on behalf of your shop.',
            ],
            [
              'How fast do messages from Rozetka and Prom.ua arrive?',
              'The marketplaces do not push messages, so Rozmovio fetches them every minute. The delay is up to one or two minutes.',
            ],
            [
              'Can I send photos and files to buyers?',
              'For now only text goes from Rozmovio to marketplace chats.',
            ],
            [
              'Which other channels can be connected?',
              'Instagram Direct, WhatsApp Business, Telegram, Viber for business, Facebook Messenger and website chat. They all share one queue with the marketplaces.',
            ],
            [
              'How much does it cost?',
              'One price per company: it does not depend on the number of channels, messages or customers. The first 14 days are free, no card needed.',
            ],
          ],
        },
        more: {
          lead: 'More about Rozmovio:',
          home: 'all channels and pricing',
          other: 'messengers in Zoho CRM',
        },
      },
    },
  },
};

export const TOPIC_SLUGS: string[] = Object.keys(TOPICS);

/** Адрес страницы: украинская в корне, английская под /en. */
export function topicPath(slug: string, lang: string): string {
  return lang === 'en' ? `/en/${slug}` : `/${slug}`;
}

/** Вопросы и ответы — машиночитаемо, тем же текстом, что на странице. */
function faqLd(t: TopicText): string {
  const data = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: t.faq.items.map(([q, a]) => ({
      '@type': 'Question',
      name: q,
      acceptedAnswer: { '@type': 'Answer', text: a },
    })),
  };
  return `<script type="application/ld+json">${JSON.stringify(data).replace(/</g, '\\u003c')}</script>`;
}

const tiles = (list: Pair[]): string =>
  list.map(([h, p]) => `    <div class="tile qa"><h3>${esc(h)}</h3><p>${esc(p)}</p></div>`).join(NL);

function body(slug: string, lang: TopicLang, t: TopicText, ui: Record<string, string>): string {
  const home = lang === 'en' ? '/en' : '/';
  const other = TOPICS[slug]!.other;
  return [
    '<header class="hero wrap" id="top">',
    `  <h1 class="h1"><bdi>${esc(t.h1)}</bdi></h1>`,
    `  <p>${esc(t.lead)}</p>`,
    `  <div class="cta"><a class="pill s" href="#start">${esc(ui['top.12'] ?? '')}</a>` +
      `<a class="pill t" href="${home}#desk">${esc(ui['top.13'] ?? '')}</a></div>`,
    `  <small>${esc(ui['top.14'] ?? '')}</small>`,
    '</header>',
    '',
    '<section class="sec wrap" id="what">',
    `  <h2>${esc(t.what.h2)}</h2>`,
    `  <p class="lead">${esc(t.what.lead)}</p>`,
    '  <div class="grid" style="grid-template-columns:repeat(auto-fill,minmax(340px,1fr))">',
    tiles(t.what.tiles),
    '  </div>',
    '</section>',
    '',
    '<section class="sec wrap" id="how">',
    `  <h2>${esc(t.how.h2)}</h2>`,
    `  <p class="lead">${esc(t.how.lead)}</p>`,
    '  <div class="grid nsteps" style="grid-template-columns:repeat(auto-fill,minmax(300px,1fr))">',
    tiles(t.how.steps),
    '  </div>',
    '</section>',
    '',
    '<section class="sec wrap" id="faq">',
    `  <h2>${esc(t.faq.h2)}</h2>`,
    '  <div class="grid" style="grid-template-columns:repeat(auto-fill,minmax(340px,1fr))">',
    tiles(t.faq.items),
    '  </div>',
    `  <p class="more">${esc(t.more.lead)} <a href="${home}">${esc(t.more.home)}</a> · ` +
      `<a href="${topicPath(other, lang)}">${esc(t.more.other)}</a></p>`,
    '</section>',
    '',
    '',
  ].join(NL);
}

/** Оформление того, чего на главной нет: номера шагов. */
const TOPIC_CSS =
  '.nsteps{counter-reset:st}' +
  '.nsteps .qa h3{display:flex;align-items:center;gap:10px}' +
  '.nsteps .qa h3:before{counter-increment:st;content:counter(st);flex:none;display:grid;place-items:center;' +
  'width:28px;height:28px;border-radius:50%;background:var(--ink);color:var(--bg);font-size:13px;letter-spacing:0}';

/**
 * Скрипт страницы: тема, язык и форма заявки.
 *
 * Язык здесь определяет адрес, а не память браузера: у каждой языковой
 * версии свой URL, и кнопка языка ведёт на соседний. Выбор при этом
 * запоминается тем же ключом, что и на главной, — она его учтёт.
 */
function script(slug: string, lang: TopicLang, ui: Record<string, string>, aria: Record<string, string>): string {
  const data = {
    lang,
    slug,
    urls: { uk: topicPath(slug, 'uk'), en: topicPath(slug, 'en') },
    m: { mail: ui['e.mail'] ?? '', ok: ui['tr.okp'] ?? '', rate: ui['e.rate'] ?? '', net: ui['e.net'] ?? '' },
    aria,
  };
  return [
    '(function(){',
    '  var D = ' + JSON.stringify(data).replace(/</g, '\\u003c') + ';',
    '  function $(id){ return document.getElementById(id); }',
    '  var doc = document.documentElement;',
    '  var al = document.querySelectorAll("[data-ta]");',
    '  for (var a = 0; a < al.length; a++){ var k = al[a].getAttribute("data-ta"); if (D.aria[k]) al[a].setAttribute("aria-label", D.aria[k]); }',
    '  function isDark(){ var v = doc.getAttribute("data-theme"); if (v === "dark") return true; if (v === "light") return false; return window.matchMedia("(prefers-color-scheme: dark)").matches; }',
    '  function paintTheme(){ $("thT").setAttribute("data-d", isDark() ? "1" : "0"); }',
    '  $("thT").addEventListener("click", function(){ themeSet(isDark() ? "light" : "dark"); paintTheme(); });',
    '  if (window.MutationObserver) new MutationObserver(paintTheme).observe(doc, { attributes: true, attributeFilter: ["data-theme"] });',
    '  paintTheme();',
    '  var lb = document.querySelectorAll("[data-lang-btn]");',
    '  for (var i = 0; i < lb.length; i++){',
    '    lb[i].setAttribute("aria-pressed", String(lb[i].getAttribute("data-lang-btn") === D.lang));',
    '    lb[i].onclick = function(){',
    '      var v = this.getAttribute("data-lang-btn");',
    '      if (v === D.lang || !D.urls[v]) return;',
    '      try { localStorage.setItem("rz.lang", v); } catch(e){}',
    '      location.href = D.urls[v];',
    '    };',
    '  }',
    '  var btn = $("leadGo"), sp = btn.querySelectorAll("span"), w = {};',
    '  function measure(){ w.idle = sp[0].offsetWidth; w.busy = sp[1].offsetWidth; w.done = sp[2].offsetWidth; btn.style.width = w[btn.getAttribute("data-s")] + "px"; }',
    '  function state(s){ btn.setAttribute("data-s", s); btn.style.width = w[s] + "px"; }',
    '  measure(); window.addEventListener("resize", measure);',
    '  if (document.fonts && document.fonts.ready) document.fonts.ready.then(measure);',
    '  function say(text){ $("leadMsg").textContent = text; }',
    '  function okMail(v){ var at = v.indexOf("@"), dot = v.lastIndexOf("."); return at > 0 && dot > at + 1 && dot < v.length - 2 && v.indexOf(" ") < 0; }',
    '  var busy = false;',
    '  $("leadForm").addEventListener("submit", function(e){',
    '    e.preventDefault();',
    '    if (busy) return;',
    '    var v = $("lMail").value.trim();',
    '    if (!okMail(v)){ say(D.m.mail); $("lMail").focus(); return; }',
    '    busy = true; state("busy"); say("");',
    '    fetch("/leads", { method: "POST", headers: { "content-type": "application/json" },',
    '      body: JSON.stringify({ email: v, note: "page: " + D.slug, locale: D.lang, website: $("lSite").value }) })',
    '      .then(function(r){',
    '        if (r.status === 429) throw new Error("rate");',
    '        if (!r.ok) throw new Error("http");',
    '        state("done"); $("lMail").disabled = true; say(D.m.ok);',
    '      })',
    '      .catch(function(err){ busy = false; state("idle"); say(String(err.message) === "rate" ? D.m.rate : D.m.net); });',
    '  });',
    '})();',
  ].join(NL);
}

const HERO = '<header class="hero wrap" id="top">';
const START = '<section class="tile solid fin" id="start">';
const MAIN_SCRIPT = '<script>' + NL + '(function(){';

/** Замена без подстановок: в тексте может встретиться знак доллара. */
function swap(html: string, re: RegExp, value: string): string {
  if (!re.test(html)) throw new Error('topic page: no match for ' + String(re));
  return html.replace(re, () => value);
}

export function topicPage(
  slug: string,
  lang: TopicLang,
  webchatKey = '',
  origin = 'https://www.rozmovio.com',
  appUrl = '',
): string {
  const topic = TOPICS[slug];
  if (!topic) throw new Error('unknown topic: ' + slug);
  const t = topic.t[lang];
  const ui = LAND_T[lang] ?? (LAND_T['uk'] as Record<string, string>);
  const home = lang === 'en' ? '/en' : '/';
  const url = origin + topicPath(slug, lang);

  let html = landingPage(webchatKey, lang, origin, appUrl);

  // 1. Голова: свой заголовок, свой адрес, свои вопросы и ответы.
  html = swap(html, /<title>[^<]*<\/title>/, `<title>${esc(t.title)}</title>`);
  html = swap(html, /<meta name="description" content="[^"]*">/, `<meta name="description" content="${esc(t.desc)}">`);
  html = swap(html, /<link rel="canonical" href="[^"]*">/, `<link rel="canonical" href="${url}">`);
  html = swap(html, /<link rel="alternate" hreflang="uk" href="[^"]*">/, `<link rel="alternate" hreflang="uk" href="${origin + topicPath(slug, 'uk')}">`);
  html = swap(html, /<link rel="alternate" hreflang="en" href="[^"]*">/, `<link rel="alternate" hreflang="en" href="${origin + topicPath(slug, 'en')}">`);
  html = swap(html, /<link rel="alternate" hreflang="x-default" href="[^"]*">/, `<link rel="alternate" hreflang="x-default" href="${origin + topicPath(slug, 'uk')}">`);
  html = swap(html, /<meta property="og:title" content="[^"]*">/, `<meta property="og:title" content="${esc(t.title)}">`);
  html = swap(html, /<meta property="og:description" content="[^"]*">/, `<meta property="og:description" content="${esc(t.desc)}">`);
  html = swap(html, /<meta property="og:url" content="[^"]*">/, `<meta property="og:url" content="${url}">`);
  html = swap(html, /<script type="application\/ld\+json">[\s\S]*?<\/script>/, faqLd(t));
  html = swap(html, /<\/style>/, TOPIC_CSS + '</style>');

  // 2. Середина: от шапки до формы заявки.
  const a = html.indexOf(HERO);
  const startAt = html.indexOf(START);
  const b = startAt < 0 ? -1 : html.lastIndexOf('<div class="wrap">', startAt);
  if (a < 0 || b < a) throw new Error('topic page: landing layout changed');

  /* 3. Навигация. Разделы, на которые она ведёт, остались на главной:
        ссылки внутри страницы становятся ссылками на главную. Кнопка
        «Спробувати» ведёт к форме — она есть и здесь. */
  let top = html.slice(0, a).replace('href="#top"', `href="${home}"`);
  for (const id of ['desk', 'channels', 'integr', 'trust', 'price']) {
    top = top.replace(`href="#${id}"`, `href="${home}#${id}"`);
  }

  html = top + body(slug, lang, t, ui) + html.slice(b);

  // 4. Скрипт главной меняется на короткий свой.
  const s0 = html.indexOf(MAIN_SCRIPT);
  const s1 = s0 < 0 ? -1 : html.indexOf('</script>', s0);
  if (s1 < 0) throw new Error('topic page: landing script not found');
  const aria: Record<string, string> = {};
  for (const m of html.matchAll(/data-ta="([^"]+)"/g)) {
    const k = m[1] as string;
    if (ui[k] !== undefined) aria[k] = ui[k] as string;
  }
  html = html.slice(0, s0) + '<script>' + NL + script(slug, lang, ui, aria) + NL + html.slice(s1);

  return html;
}
