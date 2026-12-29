/**
 * Рабочее место оператора.
 *
 * Раскладка повторяет то, к чему люди привыкли в SendPulse и подобных
 * сервисах, и это осознанно: оператор не должен переучиваться, переходя
 * на новый инструмент. Слева узкая панель разделов, затем список диалогов
 * с фильтрами, посередине переписка, справа карточка клиента.
 *
 * Страница по-прежнему без сборщика и в одном файле. Плата за это —
 * одно правило, которое нельзя нарушать: ВНУТРИ ЭТОЙ СТРОКИ НЕЛЬЗЯ
 * ИСПОЛЬЗОВАТЬ ОБРАТНЫЕ СЛЭШИ. Она проходит через обработку escape-
 * последовательностей TypeScript, и написанное как "перевод строки"
 * превратится в настоящий перенос посреди строкового литерала.
 * Компилятор этого не заметит: для него тут просто текст. Поэтому
 * вместо перевода строки используется константа NL, а вместо
 * регулярных выражений — строковые проверки. За соблюдением следит
 * scripts/check-ui.mjs, который разбирает уже собранный результат.
 *
 * Токен живёт в sessionStorage, а не в cookie: виджет будет работать
 * внутри iframe Zoho, а сторонние cookie там режет Safari.
 */

/**
 * Метка сборки. Нужна ровно для одного вопроса, который возникает
 * каждый раз: «браузер показывает старое — это кэш или контейнер?».
 * Видна в исходнике страницы и в логе запуска api.
 */
import { BRAND_CSS, EMOJI_CSS, EMOJI_JS, THEME_JS } from './theme.js';
import { I18N_JS } from './i18n.js';

export const UI_BUILD = '2026-09-22-5';

export const INBOX_HTML = `<!DOCTYPE html>
<html lang="ru">
<head>
<meta charset="utf-8">
<meta name="omnidesk-build" content="${UI_BUILD}">
<!-- Щипок и двойное касание не увеличивают кабинет.

     Это не забота о красоте: увеличенный экран здесь ломается. Лента,
     список и рейл прокручиваются каждый сам по себе, страница
     закреплена — и приблизив её, человек получает кусок интерфейса
     без возможности вернуться: обратно масштаб сам не сходится, а
     жеста «уменьшить» на закреплённой странице нет. Читать мелкое тут
     нечего: всё, что важно, и так набрано не меньше 13 точек. -->
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover">
<!-- Кабинет из поиска закрыт. За формой входа нет ни одной страницы,
     которую имело бы смысл показать в выдаче, а домен app.rozmovio.com
     в результатах рядом с витриной только путает: человек попадает на
     вход вместо рассказа о продукте. -->
<meta name="robots" content="noindex,nofollow">
<meta name="theme-color" content="#F5F6F3">
<!-- Значок и режим приложения на телефоне. На iOS раздел «Поделиться →
     На экран Домой» после этого открывает инбокс без адресной строки. -->
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="mobile-web-app-capable" content="yes">
<!-- default, а не black-translucent: при translucent приложение
     занимает и полосу статуса, и логотип уезжает под «остров». -->
<meta name="apple-mobile-web-app-status-bar-style" content="default">
<meta name="apple-mobile-web-app-title" content="Rozmovio">
<link rel="manifest" href="/manifest.webmanifest">
<link rel="apple-touch-icon" sizes="180x180" href="/icon-180.png">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Onest:wght@400;500;600;700&family=Unbounded:wght@500;600;700&family=JetBrains+Mono:wght@500&display=swap" rel="stylesheet">
<title>Rozmovio</title>
<link rel="icon" type="image/svg+xml" href="/favicon.svg">
<script data-theme-boot>${THEME_JS}${EMOJI_JS}${I18N_JS}</script>
<style>
  /* ═══ Оформление ═══
     Токены, теги и готовые блоки живут в theme.ts — одном месте на весь
     продукт: и рабочее место, и промо-страница берут их оттуда. Здесь
     ниже — только то, что есть исключительно в рабочем месте: раскладка
     из четырёх колонок, список диалогов, переписка, панель разделов. */
  ${BRAND_CSS}
  .qrwrap{display:flex;gap:20px;align-items:center;flex-wrap:wrap;margin:14px 0 4px;
    padding:16px;border:1px solid var(--line);border-radius:12px;background:var(--bg)}
  /* Именно .qrwrap .qr, а не просто .qr: тот же класс носит строка в
     списке шаблонов, и без этой оговорки каждый шаблон превращался в
     белый квадрат 220×220 — на телефоне из-за этого в панели помещался
     ровно один шаблон, а между ними зияла пустота. */
  .qrwrap .qr{width:220px;height:220px;background:#fff;border-radius:10px;padding:8px;flex:none}
  .qrwrap .qr svg{width:100%;height:100%;display:block}
  .steps{margin:0;padding-left:18px;line-height:1.9;font-size:13px}

  /* ─── Вход ─────────────────────────────────────────────────────── */
  #gate{display:flex;align-items:center;justify-content:center;height:100vh;padding:20px}
  #gate .box{background:var(--panel);border:1px solid var(--line);border-radius:10px;
    padding:26px;max-width:400px;width:100%}
  #gate .mark{width:32px;height:32px;border-radius:7px;background:var(--accent);
    color:var(--on-accent);display:flex;align-items:center;justify-content:center;
    font-weight:700;font-size:12px;letter-spacing:-.03em;margin-bottom:16px}
  #gate h1{margin:0 0 5px;font-size:18px;letter-spacing:-.02em;font-weight:700}
  #gate p{margin:0 0 16px;color:var(--t2);font-size:12.5px;line-height:1.55}
  #gate code{background:var(--panel2);padding:2px 5px;border-radius:4px;font-size:11.5px;
    font-family:ui-monospace,Menlo,monospace;display:block;margin-top:8px;word-break:break-all}
  #gate .alt{margin-top:14px;font-size:12px;color:var(--t3);text-align:center}
  #gate .alt a{color:var(--link);cursor:pointer;text-decoration:none;font-weight:600}
  #code{letter-spacing:.32em;font-size:19px;text-align:center;
    font-family:ui-monospace,Menlo,monospace}

  /* ─── Каркас ───────────────────────────────────────────────────── */
  /* 100vh на iOS — это высота БЕЗ адресной строки: поле ответа
     уезжает под неё, и человек видит переписку, но не видит, куда
     писать. dvh считает видимую часть, а при открытой клавиатуре
     высоту доставляет visualViewport (см. fitHeight). */
  #app{display:none;grid-template-columns:84px 350px minmax(0,1fr) 310px;height:100vh;height:100dvh}
  #app.no-card{grid-template-columns:84px 350px minmax(0,1fr)}
  #app[data-view="bots"]{grid-template-columns:84px minmax(0,1fr)}
  #app[data-view="bots"] #list,#app[data-view="bots"] #thread,
  #app[data-view="bots"] #card{display:none}
  #app[data-view="chats"] #bots{display:none}
  #app.no-card #card{display:none}
  /* Карточка клиента на узком экране.
     Места для третьей колонки нет, но карточка нужна не меньше: в ней
     телефон, метки, заметки, CRM и заказ. Поэтому она не пропадает, а
     выезжает поверх переписки по нажатию на имя клиента — там же, где
     на широком экране она и стоит, справа. */
  #cardVeil,#cardX{display:none}
  @media(max-width:1180px){#app{grid-template-columns:84px 330px minmax(0,1fr)}
    #app #card{display:none}
    /* Кнопка «Клієнт» прячет третью колонку, а третьей колонки здесь
       уже нет: карточка выезжает поверх переписки по нажатию на имя.
       Кнопка, которая ничего не делает, хуже отсутствующей — и место
       в шапке списка тут дороже всего. */
    #cardBtn{display:none}
    /* Прокрутка внутри выехавшей карточки.
       На телефоне страница закреплена целиком, и карточка — тоже
       закреплённый слой поверх неё. Safari такому слою прокрутку
       пальцем сам не даёт: ему нужно сказать, что здесь прокрутка
       своя и наружу она не передаётся. Без этого карточка длиннее
       экрана просто обрывается, и до нижней половины не добраться. */
    #app.card-open #card{display:block;position:fixed;top:0;right:0;bottom:0;
      width:min(390px,100%);z-index:88;background:var(--solid);
      border-left:1px solid var(--line);box-shadow:var(--lift2);
      animation:cardIn var(--calm) var(--ease);
      overflow-y:auto;-webkit-overflow-scrolling:touch;
      overscroll-behavior:contain;touch-action:pan-y;
      /* Полоса статуса сверху и черта жеста снизу: в приложении на
         домашнем экране они не нулевые, и без отступа первая строка
         уходит под «остров», а последняя — под черту. */
      padding-top:calc(13px + env(safe-area-inset-top));
      padding-bottom:calc(26px + env(safe-area-inset-bottom))}
    #app.card-open #cardVeil{display:block;position:fixed;inset:0;z-index:87;
      background:rgba(11,16,34,.4);-webkit-backdrop-filter:blur(4px);backdrop-filter:blur(4px)}
    #app.card-open #cardX{display:flex;position:fixed;
      top:calc(10px + env(safe-area-inset-top));right:10px;z-index:89;
      width:32px;height:32px;align-items:center;justify-content:center;font-size:20px;
      line-height:1;padding:0;border-radius:var(--rf);background:var(--panel2);
      border:1px solid var(--line);color:var(--t2)}
    /* Имя в шапке — это и есть кнопка. Отдельная иконка рядом заняла бы
       место, которого на телефоне нет, а по имени попадают пальцем. */
    .thead .who{cursor:pointer}}
  @keyframes cardIn{from{transform:translateX(16px);opacity:0}to{transform:none;opacity:1}}
  @media(prefers-reduced-motion:reduce){#app.card-open #card{animation:none}}
  /* ─── Рейл на телефоне ────────────────────────────────────────────
     Постоянной колонки нет. Шестьдесят шесть точек из трёхсот
     девяноста — это шестая часть ширины, занятая навсегда восемью
     кнопками, из которых за смену нажимают одну. Переписке они стоили
     полтора слова в каждой строке.

     Рейл выезжает по ☰ поверх экрана и закрывается сразу, как раздел
     выбран: это не вторая колонка, а разовое действие. Закрыть можно
     тремя способами — выбрав раздел, коснувшись затемнения и клавишей
     Escape: на телефоне промахиваются, и выход должен быть везде.

     Подписи в выехавшем рейле идут строкой справа от значка, а не под
     ним: места теперь хватает, а колонка из восьми переносов по два
     слова читается хуже простого списка. */
  /* Умолчание для широкого экрана стоит до медиазапроса, а не после:
     сила у правил одинаковая, и стоявшее ниже победило бы — кнопка
     разделов не показывалась бы и на телефоне. */
  #railVeil{display:none}
  .burg{display:none;width:34px;height:34px;padding:0;flex:none;
    align-items:center;justify-content:center;border-radius:8px;
    background:transparent;border:0;box-shadow:none;color:var(--t2)}
  .burg svg{width:20px;height:20px;stroke:currentColor;fill:none;stroke-width:1.8;
    stroke-linecap:round}
  .burg:hover{background:var(--hover);color:var(--t1)}

  @media(max-width:820px){
    /* Ширина сетки задаётся не здесь, а ниже, в разделе «Телефон»:
       правила, которые её ставят, лежат в файле дальше этого места и
       при их весе отсюда их не перебить. Там же и объяснение. */
    #app.thread-open #list{display:none}
    #app:not(.thread-open) #thread{display:none}

    /* Селектор двойной не случайно: основное описание рейла стоит в
       файле ниже и при равной силе побеждало бы — рейл оставался
       колонкой по центру, а подписи жались к середине. */
    #app #rail{position:fixed;top:0;left:0;bottom:0;z-index:92;width:min(252px,78vw);
      align-items:stretch;padding:calc(14px + env(safe-area-inset-top)) 10px
        calc(14px + env(safe-area-inset-bottom));gap:2px;
      border-right:1px solid var(--glass-line);box-shadow:var(--lift2);
      transform:translateX(-100%);visibility:hidden;
      transition:transform var(--calm) var(--ease),visibility var(--calm)}
    #app.rail-open #rail{transform:none;visibility:visible}
    @media(prefers-reduced-motion:reduce){#app #rail{transition:none}}
    #app #rail .logo{align-self:flex-start;margin:0 0 14px 10px}
    /* Нижние значки — тема, звук, выход — в строку, а не столбиком:
       в выехавшем рейле ширина есть, а высоту забирать незачем. */
    #app #rail .grow{min-height:14px}
    #app #rail .rmini{width:44px;flex:none}
    #app #railStrip{display:flex;gap:2px;align-items:center}
    #app.rail-open #railVeil{display:block;position:fixed;inset:0;z-index:91;
      background:rgba(11,16,34,.4);-webkit-backdrop-filter:blur(3px);backdrop-filter:blur(3px)}

    /* Кнопка ☰ стоит в шапке списка и в шапке раздела — там, где на
       телефоне вообще есть шапка. В переписке её нет: оттуда выходят
       стрелкой «назад», и две кнопки выхода рядом сбивают с толку. */
    .burg{display:inline-flex}}

  /* ─── Панель разделов ──────────────────────────────────────────────
     Прокручивается. У владельца разделов на два больше, и на телефоне
     нижние — «Профіль» и «Вийти» — уезжали за край экрана: выйти из
     кабинета было нечем. Полоса прокрутки скрыта: она тут шириной в
     палец и закрывала бы подписи. */
  #rail{background:var(--rail);border-right:1px solid var(--glass-line);display:flex;
    -webkit-backdrop-filter:var(--blur);backdrop-filter:var(--blur);
    flex-direction:column;align-items:center;padding:12px 0;gap:2px;
    overflow-y:auto;overscroll-behavior:contain;scrollbar-width:none}
  #rail::-webkit-scrollbar{display:none}
  #rail .logo{width:30px;height:30px;display:flex;align-items:center;justify-content:center;
    margin-bottom:14px}
  #rail .logo svg{width:28px;height:28px;display:block}
  .rbtn{background:transparent;border:0;color:var(--railT);width:54px;padding:9px 0;
    flex:none;border-radius:var(--r2);
    border-radius:6px;font-size:10px;font-weight:600;display:flex;flex-direction:column;
    align-items:center;gap:5px;cursor:pointer;line-height:1.2;position:relative}
  .rbtn svg{width:19px;height:19px;stroke:currentColor;fill:none;stroke-width:1.6;
    stroke-linecap:round;stroke-linejoin:round}
  .rbtn{box-shadow:none;transition:background-color .13s ease,color .13s ease,transform .06s ease}
  .rbtn:hover{color:var(--t1);background:var(--hover)}
  .rbtn:active{transform:scale(.94)}
  .rbtn.on{color:var(--railOn);background:var(--railOnBg);
    box-shadow:var(--sheen-soft),0 6px 16px -10px rgba(11,16,34,.4)}
  .rbtn.live{color:var(--good)}
  .rbtn .cnt{position:absolute;top:3px;right:6px;min-width:16px;height:16px;border-radius:8px;
    background:var(--crit);color:#fff;font-size:9.5px;font-weight:700;display:flex;
    align-items:center;justify-content:center;padding:0 4px;font-variant-numeric:tabular-nums}
  /* Распорка прижимает нижние кнопки к низу, пока место есть. Когда
     места нет, она исчезает, а не съедает кнопки. */
  #rail .grow{flex:1 1 0;min-height:0}

  /* Кнопка «назад» нужна только там, где список и переписка
     не помещаются рядом. На широком экране она лишняя. */
  .thead .back{display:none;flex:none}
  @media(max-width:820px){.thead .back{display:inline-flex}}

  #toast{position:fixed;left:50%;bottom:22px;transform:translate(-50%,12px);opacity:0;
    pointer-events:none;background:var(--accent);color:var(--on-accent);padding:10px 14px;
    border-radius:8px;font-size:12.5px;font-weight:600;max-width:min(520px,calc(100% - 32px));
    box-shadow:0 10px 30px rgba(0,0,0,.2);z-index:95;transition:opacity .18s ease,transform .18s ease}
  #toast.on{opacity:1;transform:translate(-50%,0)}

  /* ─── Список диалогов ──────────────────────────────────────────── */
  #list{background:var(--glass);border-right:1px solid var(--glass-line);
    -webkit-backdrop-filter:var(--blur);backdrop-filter:var(--blur);
    box-shadow:var(--sheen-soft);
    display:flex;flex-direction:column;min-height:0}
  .lhead{padding:12px 14px 0;flex:none;border-bottom:1px solid var(--line)}
  .lhead .top{display:flex;justify-content:space-between;align-items:center;gap:8px}
  .lhead b{font-size:14.5px;letter-spacing:-.015em;font-weight:700}
  /* Фильтров стало четыре, и в одну строку они помещаются только
     обрезанными до «Усі к...». Две строки по два — единственное, что
     оставляет названия читаемыми в узкой колонке списка. */
  .filters{display:flex;gap:6px;margin-top:10px;flex-wrap:wrap}
  .filters select{padding:6px 8px;font-size:12px;border-radius:6px;background:var(--panel);
    flex:1 1 calc(50% - 3px);min-width:0}
  .search{margin-top:8px}
  .search input{padding:7px 10px;font-size:12.5px;border-radius:6px}
  .lhead .tabs{margin-top:11px}
  #convs{overflow-y:auto;flex:1;min-height:0}
  .conv{padding:10px 14px;border-bottom:1px solid var(--line);cursor:pointer;
    display:flex;gap:10px;transition:background-color .1s ease}
  .conv:active{background:var(--panel2)}
  .conv:hover{background:var(--hover)}
  .conv.on{background:var(--hover);box-shadow:inset 2px 0 0 var(--accent)}
  .conv .body{min-width:0;flex:1}
  .conv .r1{display:flex;justify-content:space-between;gap:8px;align-items:baseline}
  .conv .nm{font-weight:600;font-size:13px;overflow:hidden;text-overflow:ellipsis;
    white-space:nowrap}
  .conv.unread .nm{font-weight:700}
  .conv .tm{font-size:10.5px;color:var(--t3);white-space:nowrap;font-variant-numeric:tabular-nums}
  .conv .pv{font-size:12px;color:var(--t3);overflow:hidden;text-overflow:ellipsis;
    white-space:nowrap;margin-top:2px}
  .conv .r3{display:flex;gap:5px;align-items:center;margin-top:6px;flex-wrap:wrap}
  .chip.who{background:var(--panel2);color:var(--t2)}
  .conv .badge{margin-left:auto}
  .dot{width:7px;height:7px;border-radius:50%;flex:none}
  .dot.open{background:var(--crit)}
  .dot.closed{background:var(--t3)}

  /* ─── Переписка ────────────────────────────────────────────────── */
  #thread{display:flex;flex-direction:column;min-height:0;min-width:0}
  .thead{padding:10px 14px;border-bottom:1px solid var(--glass-line);background:var(--glass);
    -webkit-backdrop-filter:var(--blur);backdrop-filter:var(--blur);display:flex;
    justify-content:space-between;align-items:center;gap:12px;flex:none;background:var(--panel)}
  .thead .who{display:flex;gap:10px;align-items:center;min-width:0}
  .thead .nm{font-weight:700;font-size:14px;letter-spacing:-.015em;overflow:hidden;
    text-overflow:ellipsis;white-space:nowrap}
  .thead .sub{font-size:11px;color:var(--t3);margin-top:1px;overflow:hidden;
    text-overflow:ellipsis;white-space:nowrap}
  .thead .acts{display:flex;gap:6px;flex:none}
  #msgs{flex:1;overflow-y:auto;padding:18px 16px;display:flex;flex-direction:column;
    gap:7px;min-height:0}
  .mwrap{display:flex;flex-direction:column;max-width:min(540px,76%)}
  .mwrap.out{align-self:flex-end;align-items:flex-end}
  .mwrap.in{align-self:flex-start;align-items:flex-start}
  .m{max-width:100%;padding:8px 12px;border-radius:9px;font-size:13px;line-height:1.5;
    word-wrap:break-word;white-space:pre-wrap}
  .m.in{background:var(--glass);border:1px solid var(--glass-line);
    -webkit-backdrop-filter:var(--blur);backdrop-filter:var(--blur);
    box-shadow:var(--sheen-soft);border-bottom-left-radius:6px}
  /* Своя реплика — тоже стекло, только подкрашенное: сквозь неё так же
     видно подложку, и она не выглядит наклейкой поверх экрана. */
  .m.out{background:var(--accent);color:var(--on-accent);border-bottom-right-radius:6px;
    box-shadow:inset 0 1px 0 rgba(255,255,255,.35),0 10px 26px -14px var(--glow)}
  .m.bot{background:#4a3f8f;color:#fff}
  .m.failed{background:var(--crit);color:#fff}
  .m .meta{font-size:10px;opacity:.7;margin-top:3px;display:flex;gap:5px;align-items:center;
    font-variant-numeric:tabular-nums}
  .quote{border-left:2px solid currentColor;padding:2px 0 2px 8px;margin:0 0 5px;
    font-size:11.5px;opacity:.72;line-height:1.35;max-height:42px;overflow:hidden}
  .quote b{display:block;font-size:10.5px;opacity:.9}
  .rx{display:flex;gap:3px;margin-top:3px;flex-wrap:wrap}
  .rx .r{background:var(--panel);border:1px solid var(--line);border-radius:10px;
    padding:0 6px;font-size:12.5px;line-height:1.6}
  .rx .r.mine{background:var(--panel2);border-color:var(--line2)}
  .mtools{display:flex;gap:3px;margin-top:2px;opacity:0;transition:opacity .12s}
  .mwrap:hover .mtools{opacity:1}
  .mtools button{background:transparent;border:1px solid var(--line);color:var(--t3);
    border-radius:5px;padding:1px 7px;font-size:11px;font-weight:600}
  .mtools button{box-shadow:none;transition:opacity .12s ease,color .12s ease,background-color .12s ease}
  .mtools button:hover{color:var(--t1);background:var(--hover);border-color:var(--t3)}
  .picker{position:fixed;background:var(--panel);border:1px solid var(--line2);
    border-radius:9px;padding:5px;display:flex;gap:1px;z-index:60;
    box-shadow:0 10px 30px rgba(0,0,0,.18)}
  .picker.emo button{background:transparent;border:0;font-size:18px;padding:3px 5px;
    border-radius:6px;line-height:1;color:inherit}
  .picker.emo button{box-shadow:none;transition:transform .08s ease,background-color .12s ease}
  .picker.emo button:hover{background:var(--hover);transform:scale(1.18)}
  .picker.emo button:active{transform:scale(.95)}
  .att{margin:-2px 0 6px;display:block}
  .att img{max-width:100%;max-height:320px;border-radius:6px;display:block;cursor:zoom-in}
  .att video{max-width:100%;max-height:320px;border-radius:6px;display:block}
  .att audio{width:250px;max-width:100%;display:block}
  .att .trs{margin-top:6px;max-width:320px;font-size:13.5px;line-height:1.45;white-space:pre-wrap;overflow-wrap:anywhere}
  .att .trs.dim{color:var(--t3);font-size:12.5px}
  .att .trb{margin-top:6px}
  .icob.rec{background:var(--crit);color:#fff}
  .recbar{display:flex;align-items:center;gap:10px;padding:8px 2px;font-size:13.5px}
  .recbar .dot{width:9px;height:9px;border-radius:50%;background:var(--crit);animation:recp 1.1s ease-in-out infinite}
  .recbar .t{font-variant-numeric:tabular-nums;font-weight:600;min-width:38px}
  @keyframes recp{50%{opacity:.25}}
  .fileprev audio{height:34px;max-width:230px}
  .att .file{display:flex;align-items:center;gap:9px;padding:8px 10px;border-radius:6px;
    background:rgba(127,127,127,.14);text-decoration:none;color:inherit;font-size:12.5px}
  .att .file .ic{font-size:16px;line-height:1}
  .att .file .nm{font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .att .wait{font-size:11.5px;opacity:.7;font-style:italic;padding:6px 0}
  .lightbox{position:fixed;inset:0;background:rgba(0,0,0,.88);display:flex;align-items:center;
    justify-content:center;z-index:99;cursor:zoom-out;padding:24px}
  .lightbox img{max-width:100%;max-height:100%;border-radius:4px}
  /* Поле ответа — карточка поверх ленты, а не полоса под ней. Тень у
     него единственная в рабочей области: это то, что лежит сверху и
     принадлежит рукам, а не чтению. */
  .composer{border-top:0;background:transparent;box-shadow:none;padding:0 24px 20px;flex:none}
  .cbox{background:var(--solid);border:1px solid var(--line2);border-radius:16px;
    box-shadow:var(--lift)}
  .cbox.note-on{background:var(--note-bg);border-color:var(--note-line)}
  .cchips{display:flex;gap:6px;padding:10px 12px 0;flex-wrap:wrap}
  .cchip{height:28px;padding:0 10px;border:0;border-radius:8px;background:var(--panel2);
    color:var(--t2);font-size:12px;font-weight:500;box-shadow:none;max-width:210px;
    display:inline-flex;align-items:center;gap:6px;overflow:hidden;white-space:nowrap}
  .cchip span{overflow:hidden;text-overflow:ellipsis}
  .cchip:hover{background:var(--hover);color:var(--t1)}
  /* Фиолетовый только у ШИ — по нему видно, что ответ сочинён, а не
     взят из шаблона. */
  .cchip.ai{background:var(--ai-soft);color:var(--ai);font-weight:600}
  .cchip svg{width:13px;height:13px;flex:none;stroke:currentColor;fill:none;stroke-width:1.75;
    stroke-linecap:round;stroke-linejoin:round}
  .composer textarea,.composer textarea:hover,.composer textarea:focus{display:block;width:100%;
    box-sizing:border-box;min-height:64px;max-height:180px;border:0;background:transparent;
    box-shadow:none;border-radius:0;padding:12px 16px;font-size:14px;line-height:1.5;resize:none}
  .crow{display:flex;align-items:center;gap:2px;padding:0 10px 10px}
  /* Полоса для ошибки отправки держала под кнопками десять точек
     пустоты всё время, пока ошибки нет, — то есть всегда. Появится
     ошибка — полоса вернётся вместе с ней. */
  #sendErr:empty{display:none}
  /* Значки в нижнем ряду — без рамок: рамка вокруг каждого делала из
     ряда пять одинаковых кнопок, среди которых не видно синей. */
  .crow .icob{width:34px;height:34px;border:0;background:transparent;color:var(--t2);
    border-radius:8px;box-shadow:none}
  .crow .icob:hover{background:var(--hover);color:var(--t1)}
  .crow .icob svg{width:18px;height:18px}
  .crow .vr{width:1px;height:18px;background:var(--line2);margin:0 6px;flex:none}
  .crow .grow{flex:1 1 0}
  .chint{font-size:12px;color:var(--t3);margin-right:10px;white-space:nowrap}
  .csend{height:36px;padding:0 16px;border-radius:10px;font-size:14px;font-weight:600;
    display:inline-flex;align-items:center;gap:8px;flex:none}
  .csend svg{width:16px;height:16px;stroke:currentColor;fill:none;stroke-width:1.75;
    stroke-linecap:round;stroke-linejoin:round}
  .cnote{height:30px;padding:0 10px;border:0;border-radius:8px;background:transparent;
    color:var(--t2);font-size:12px;font-weight:500;box-shadow:none;
    display:inline-flex;align-items:center;gap:6px;flex:none}
  .cnote svg{width:14px;height:14px;stroke:currentColor;fill:none;stroke-width:1.75;
    stroke-linecap:round;stroke-linejoin:round}
  .cnote:hover{background:var(--hover);color:var(--t1)}
  .cnote.on{background:var(--note-line);color:#7A5A00}
  @media(max-width:820px){
    .composer{padding:0 10px 10px}
    .chint{display:none}}
  .blocked{background:var(--warn-bg);border:1px solid var(--line);border-radius:7px;
    padding:10px 12px;font-size:12.5px;color:var(--t2);line-height:1.5}
  .icob{width:34px;height:34px;padding:0;display:flex;align-items:center;justify-content:center;
    flex:none;background:var(--panel);border:1px solid var(--line2);border-radius:6px}
  .icob svg{width:16px;height:16px;stroke:var(--t2);fill:none;stroke-width:1.7;
    stroke-linecap:round;stroke-linejoin:round}
  .icob{box-shadow:none;transition:background-color .13s ease,border-color .13s ease,transform .06s ease}
  .icob:hover{background:var(--hover);border-color:var(--t3)}
  .icob:active{transform:translateY(1px)}
  .icob:hover svg{stroke:var(--t1)}
  /* Панель смайлов — общее оформление с виджетом. */
  ${EMOJI_CSS}

  /* Файл, приложенный к шаблону. */
  .fchips{display:flex;gap:6px;flex-wrap:wrap;margin-top:7px}
  .fchip{display:inline-flex;align-items:center;gap:6px;font-size:11.5px;padding:3px 8px;
    border-radius:var(--rf);background:var(--panel2);color:var(--t2);max-width:100%}
  .fchip a{color:var(--link);font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .fchip .x{cursor:pointer;color:var(--t3);font-weight:700}
  .fchip .x:hover{color:var(--crit)}

  /* ─── Сценарии ─────────────────────────────────────────────────
     Цепочка рисуется вертикально и соединяется линией: порядок шагов
     здесь — главное, что должно читаться с первого взгляда. */
  .sc.off{opacity:.62}
  .sc-h{display:flex;gap:12px;align-items:flex-start;justify-content:space-between}
  .sc-h .s{font-size:12px;color:var(--t3);margin-top:3px}
  .sc-steps{display:flex;gap:5px;flex-wrap:wrap;margin:12px 0}
  .sc-f{display:flex;gap:12px;align-items:center;justify-content:space-between;
    padding-top:10px;border-top:1px solid var(--line);font-size:11.5px;flex-wrap:wrap}

  .chain{display:flex;flex-direction:column}
  .st-link{width:2px;height:14px;background:var(--line2);margin-left:22px;flex:none}
  .step{border:1px solid var(--line);border-radius:var(--r2);background:var(--bg);overflow:hidden}
  .st-h{display:flex;align-items:center;gap:8px;padding:8px 10px;background:var(--panel2);
    border-bottom:1px solid var(--line);font-size:12.5px}
  .st-h .n{width:20px;height:20px;border-radius:50%;background:var(--accent-soft);
    color:var(--accent);font-size:11px;font-weight:700;display:flex;align-items:center;
    justify-content:center;flex:none}
  .st-h .ic{font-size:14px;line-height:1}
  .st-h button{padding:2px 7px;font-size:12px;line-height:1.2}
  .st-b{padding:10px}
  .st-b .row2{display:flex;gap:8px}
  .addrow{display:flex;gap:6px;flex-wrap:wrap;margin-top:12px;padding-top:12px;
    border-top:1px dashed var(--line2)}

  /* Кнопки действий внутри карточки настроек. Без этого правила они
     слипались в углу: у .acts стиль был только в шапке чата и в плитке
     канала, а в карточке — никакого. */
  .card .acts{display:flex;gap:9px;align-items:center;flex-wrap:wrap;margin-top:14px}
  .card .acts button{margin:0}

  /* Выбор цвета. Квадрат самого цвета вместо списка «Колір 1…12»:
     номер цвета не значит ничего, а цвет виден сразу. */
  .swatch{width:34px;height:34px;padding:0;border-radius:9px;border:2px solid transparent;
    box-shadow:var(--shadow);flex:none}
  .pal{display:grid;grid-template-columns:repeat(6,1fr);gap:6px;padding:8px}
  .pal button{width:30px;height:30px;padding:0;border-radius:8px;border:2px solid transparent;
    box-shadow:none}
  .pal button.on{border-color:var(--t1);transform:scale(1.06)}

  /* Фильтр с галочками: несколько значений сразу, а не одно. */
  .fbtn{background:var(--panel);border:1px solid var(--line);color:var(--t1);
    padding:6px 8px;font-size:12px;border-radius:6px;flex:1 1 calc(50% - 3px);min-width:0;
    box-shadow:none;text-align:left;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .fbtn.on{border-color:var(--brand1);color:var(--brand1);font-weight:600}
  /* Окошко непрозрачное: сквозь список с галочками не должно
     просвечивать то, что под ним, — иначе подписи нечитаемы. */
  .picker.fpick,.picker.pal{background:var(--solid);backdrop-filter:none;
    -webkit-backdrop-filter:none}
  .fpick{display:block;padding:6px;max-height:320px;overflow-y:auto;min-width:210px}
  .fopt{display:flex;align-items:center;gap:8px;padding:6px 8px;border-radius:7px;
    font-size:13px;cursor:pointer}
  .fopt:hover{background:var(--hover)}
  /* Поля ввода в этом интерфейсе растянуты на всю ширину, и галочка
     без этой строки съедала строку целиком, выталкивая подпись за край
     окошка. */
  .fopt input[type=checkbox]{width:16px;height:16px;flex:none;margin:0;padding:0}
  .fopt span{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .fpick .fact{border-top:1px solid var(--line);margin-top:4px;padding-top:6px;text-align:right}
  .fpick .fact button{font-size:12px;padding:5px 10px}

  /* Папка в списке шаблонов — заголовок группы, а не строка списка:
     её нельзя открыть или выбрать, в неё можно только положить. */
  .qfd{display:flex;align-items:center;gap:9px;padding:12px 0 6px;flex-wrap:wrap}
  .qfd .nm{font-weight:600;font-size:13.5px}
  .qfd .dim{font-size:12px}
  .mvsel{padding:4px 7px;font-size:12px;border-radius:7px;max-width:150px;
    background:var(--panel);border:1px solid var(--line);color:var(--t1)}
  .tplbox .qfdl{padding:6px 11px 3px;font-size:11px;font-weight:600;
    color:var(--t3)}
  .tplbox{border:1px solid var(--line);border-radius:7px;margin-bottom:8px;
    max-height:180px;overflow-y:auto;background:var(--panel)}
  .tplbox .qr{padding:8px 11px;cursor:pointer;border-bottom:1px solid var(--line);font-size:12.5px}
  .tplbox .qr:last-child{border-bottom:0}
  .tplbox .qr:hover{background:var(--hover)}
  .tplbox .qr b{color:var(--link);font-family:ui-monospace,Menlo,monospace;font-size:11.5px}
  .tplbox .qr .x{color:var(--t3);display:block;margin-top:2px;overflow:hidden;
    text-overflow:ellipsis;white-space:nowrap}
  .replybar,.fileprev{display:flex;justify-content:space-between;align-items:center;gap:10px;
    background:var(--panel2);border-radius:7px;padding:7px 10px;margin-bottom:8px;font-size:12px}
  .replybar .t,.fileprev .t{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;
    color:var(--t2)}
  .replybar .c,.fileprev .c{cursor:pointer;color:var(--t3);font-size:15px;line-height:1}
  /* Миниатюра вставленной картинки. Имя слева от неё сжимается, она
     сама — нет: ради неё строку и показывают. */
  .fileprev .th{width:38px;height:38px;flex:none;border-radius:6px;object-fit:cover;
    background:var(--panel)}
  .fileprev .t{flex:1 1 auto;min-width:0}
  /* Файл тянут на поле ответа — поле говорит, что готово его принять. */
  .cbox.drop{border-color:var(--accent);box-shadow:0 0 0 3px var(--ai-soft)}

  /* ─── Карточка клиента ─────────────────────────────────────────── */
  #card{border-left:1px solid var(--line);background:var(--panel);overflow-y:auto;padding:13px 14px}
  /* Заголовок раздела в карточке: капсом и вразрядку он читается как
     чужой шаблон, а не как наш. Отличать его от текста хватает цвета
     и веса. */
  #card h4{margin:16px 0 8px;font-size:12px;color:var(--t3);font-weight:700}
  #card h4:first-child{margin-top:0}
  #card .fld{margin-bottom:7px}
  #card .fld label{font-size:10.5px;color:var(--t3);display:block;margin-bottom:3px}
  #card input{padding:6px 9px;font-size:12.5px;border-radius:6px}
  .tags{display:flex;gap:5px;flex-wrap:wrap}
  .tag{background:var(--panel2);color:var(--t2);border-radius:4px;padding:2px 7px;
    font-size:11px;font-weight:600;display:flex;gap:5px;align-items:center}
  .tag .x{cursor:pointer;opacity:.55;font-weight:400}
  .tag .x:hover{opacity:1}
  .note{border-left:2px solid var(--accent);padding:5px 0 5px 9px;margin-bottom:8px;font-size:12px}
  .note .who{font-size:10.5px;color:var(--t3);margin-top:2px}
  .kv2{font-size:12px;display:grid;grid-template-columns:auto 1fr;gap:4px 10px}
  .kv2 .k{color:var(--t3)}

  /* ─── Чат-боты ─────────────────────────────────────────────────── */
  #bots{overflow-y:auto;padding:20px 22px;min-width:0}
  #bots h2{margin:0 0 4px;font-size:17px;letter-spacing:-.02em;font-weight:700}
  #bots .lead{color:var(--t2);font-size:12.5px;margin:0 0 14px;max-width:640px;line-height:1.6}
  .card{border:1px solid var(--line);border-radius:9px;padding:14px 16px;margin-bottom:11px;
    background:var(--panel);max-width:820px}
  .card h3{margin:0 0 10px;font-size:12.5px;letter-spacing:-.01em;font-weight:700}
  .row2{display:flex;gap:8px;align-items:center;flex-wrap:wrap}
  .row2>input,.row2>select,.row2>textarea{flex:1;min-width:150px}
  /* Подпись слева от поля: в узкой колонке настроек она переносится
     вниз вместе с полем, потому и фиксированная ширина, а не таблица. */
  .lbl{font-size:11.5px;color:var(--t3);width:104px;flex:none;align-self:center}
  .item{display:flex;justify-content:space-between;gap:12px;align-items:flex-start;
    padding:10px 0;border-bottom:1px solid var(--line)}
  .item:last-child{border-bottom:0;padding-bottom:0}
  .item .t{font-weight:600;font-size:13px;display:flex;gap:7px;align-items:center;flex-wrap:wrap}
  .item .s{font-size:11.5px;color:var(--t3);margin-top:3px;line-height:1.5}
  /* Спокойное состояние — слово и цвет, без подложки: цветная плашка
     напротив «працює» ничего не сообщает, а взгляд забирает. Подложка
     осталась у того, что требует действия. */
  .pill{font-size:11px;font-weight:600;padding:2px 0;color:var(--good)}
  .pill.warn{background:var(--warn-bg);color:var(--warn);padding:2px 8px;border-radius:var(--rf)}
  .pill.crit{background:var(--crit-bg);color:var(--crit);padding:2px 8px;border-radius:var(--rf)}
  .pill.soon{background:transparent;color:var(--t3);padding:2px 0}
  .hint{font-size:11.5px;color:var(--t3);line-height:1.55;margin-top:8px}

  /* ─── Настройки ────────────────────────────────────────────────── */
  #settings{display:none;position:fixed;inset:0;background:rgba(0,0,0,.4);z-index:80;
    align-items:center;justify-content:center;padding:24px}
  #settings.on{display:flex}
  #settings .sheet{background:var(--bg);border:1px solid var(--line);border-radius:10px;
    width:min(860px,100%);max-height:100%;display:flex;flex-direction:column;overflow:hidden}
  .shead{padding:12px 16px;border-bottom:1px solid var(--line);display:flex;
    justify-content:space-between;align-items:center;background:var(--panel);flex:none;
    font-weight:700}
  .stabs{display:flex;gap:16px;padding:0 16px;border-bottom:1px solid var(--line);
    background:var(--panel);flex-wrap:wrap;flex:none}
  .stab{background:transparent;border:0;color:var(--t3);font-weight:600;padding:10px 0;
    font-size:12.5px;border-bottom:2px solid transparent;margin-bottom:-1px;border-radius:0}
  .stab{box-shadow:none;transition:color .13s ease,border-color .13s ease}
  .stab:hover{background:transparent;color:var(--t2);border-color:var(--line2)}
  .stab:active{transform:none}
  .stab.on{color:var(--t1);border-color:var(--accent)}
  .sbody{padding:16px;overflow-y:auto;min-height:240px;flex:1}
  /* Профиль: шапка, строки данных и числа. Не таблица и не карточки
     в ряд — обычное представление, в котором правится то, что можно
     править, и видно, что править нельзя. */
  /* Карточка интеграции. Одинаковая для всех CRM: разный размер
     читается как разная важность. */
  .int{margin-bottom:12px}
  .int-h{display:flex;align-items:center;gap:12px}
  .int-t{font-size:15px;font-weight:600;letter-spacing:-.015em}
  .int-s{font-size:12.5px;color:var(--t3);line-height:1.55}
  .int-b{margin-top:14px;padding-top:14px;border-top:1px solid var(--line)}
  .int-a{margin-top:14px;display:flex;align-items:center;gap:12px;flex-wrap:wrap}
  .int-a .err,.int-a .ok{margin-top:0}
  .int-row{display:flex;align-items:center;gap:12px;padding:6px 0}
  .int-n{font-size:13.5px;font-weight:600}
  .int-rb{display:flex;gap:6px;margin-left:auto;flex:none}
  .chico.zoho{background:#2563EB}
  .chico.bitrix{background:#0B7FD4;font-size:11px}
  .chico.pipedrive{background:#2B2B2B}
  /* Витрина CRM.
     Карточки со всеми полями сразу давали полотно, в котором поля одной
     CRM соседствовали с полями другой, а настройки Zoho — с настройками
     всех. Плитка — это вход: знак, имя, состояние. Настройку открывает
     своя страница, и на ней видно только её. */
  .tiles{display:grid;grid-template-columns:repeat(auto-fill,minmax(178px,1fr));gap:12px}
  .tile{padding:16px;cursor:pointer;margin-bottom:0;display:flex;flex-direction:column;
    transition:transform .16s cubic-bezier(.2,.8,.3,1),border-color .16s}
  .tile:hover{transform:translateY(-2px)}
  .tile:active{transform:translateY(0)}
  .tile:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
  .tile .chico{width:44px;height:44px;border-radius:14px}
  .tile-n{margin-top:12px;font-size:14.5px;font-weight:600;letter-spacing:-.015em}
  .tile-s{margin-top:3px;font-size:12px;color:var(--t3);line-height:1.5}
  /* Состояние прижато к низу: строки описания разной длины, и без
     этого точки стоят на разной высоте — взгляд ищет их по очереди
     вместо того, чтобы пройти по ряду. */
  /* Состояние — словом и цветом. Точка перед словом «підключено»
     ничего к нему не добавляет. */
  .tile-st{margin-top:auto;padding-top:11px;font-size:11.5px;color:var(--t3)}
  .tile-st.on{color:var(--good)}
  .tile-st.warn{color:var(--warn)}
  .pg-back{margin-bottom:14px}
  /* Ссылка, открывающая спрятанный кусок настройки: не кнопка — за ней
     не действие, а «покажи остальное». */
  .lnk{color:var(--link);cursor:pointer;text-decoration:underline;font-weight:600}
  /* Полоска «показан один диалог»: состояние списка, в которое можно
     попасть из отчёта, обязано быть видно и сниматься одним щелчком. */
  .drill{display:flex;align-items:center;gap:8px;margin-top:9px;padding:7px 10px;
    border-radius:9px;background:var(--panel2);font-size:12px;color:var(--t2)}
  .drill button{padding:3px 9px;font-size:11.5px;box-shadow:none}

  /* Отчёты. Полоса отбора и столбики по дням — всё, что здесь своего;
     таблицы берут вид у матрицы доступов. */
  .rpbar{display:flex;gap:7px;align-items:center;flex-wrap:wrap;margin-bottom:14px}
  .rpbar .grow{flex:1}
  .rpbar button.on{border-color:var(--brand1);color:var(--brand1);font-weight:600}
  .rptabs{margin-bottom:14px}
  /* Полоска в строке таблицы: она отвечает на «кто больше» быстрее,
     чем колонка чисел, и не занимает отдельного графика. */
  .sbar{display:block;height:7px;border-radius:4px;background:var(--panel2);overflow:hidden}
  .sbar i{display:block;height:100%;background:var(--brand1);border-radius:4px;min-width:2px}
  /* Выполнение плана: цвет отвечает на «успеваем или нет» раньше, чем
     человек прочитает числа. */
  .plan{height:4px;border-radius:3px;background:var(--panel2);margin-top:4px;overflow:hidden}
  .plan i{display:block;height:100%;border-radius:3px;min-width:2px}
  .plan i.ok{background:var(--good-dot)}
  .plan i.mid{background:var(--warn-dot)}
  .plan i.bad{background:var(--crit)}
  .bars{display:flex;gap:8px;align-items:flex-end;overflow-x:auto;padding-bottom:4px}
  /* Не .col: это имя уже занято общим правилом с колонкой по
     вертикали, и столбики от него вставали друг под друга. */
  .bar{display:flex;flex-direction:column;align-items:center;gap:5px;flex:0 0 38px}
  .bar .bcol{display:flex;flex-direction:row;gap:3px;align-items:flex-end;height:110px;
    width:100%;justify-content:center}
  .bar i{width:13px;border-radius:3px 3px 0 0;min-height:2px;display:block}
  /* Два цвета и никакой легенды внутри столбика: подпись под графиком
     объясняет их один раз, а не двадцать. */
  .bar i.in,b.in{background:var(--brand1);color:var(--brand1)}
  .bar i.out,b.out{background:var(--good-dot);color:var(--good-dot)}
  .bar span{font-size:10px;color:var(--t3);white-space:nowrap}

  /* Матрица доступов: люди по строкам, каналы и папки по столбцам.
     Первый столбец не уезжает при прокрутке вбок — без имени строка
     галочек не значит ничего. */
  .mtxwrap{overflow-x:auto;margin-top:6px}
  .mtx{border-collapse:separate;border-spacing:0;font-size:12.5px;min-width:100%}
  .mtx th,.mtx td{padding:8px 10px;text-align:center;white-space:nowrap;
    border-bottom:1px solid var(--line)}
  .mtx th{font-weight:600;color:var(--t2);font-size:11.5px;vertical-align:bottom}
  .mtx th:first-child,.mtx td:first-child{text-align:left;position:sticky;left:0;
    background:var(--solid);z-index:2;min-width:190px}
  .mtx tbody tr:hover td{background:var(--hover)}
  .mtx tbody tr:hover td:first-child{background:var(--hover)}
  .mtx input{width:17px;height:17px;margin:0;padding:0}
  /* Галочка «по умолчанию всё» отличается от поставленной руками:
     иначе строка «видит всё» и строка «выбрано всё» выглядят одинаково,
     а ведут себя по-разному, когда появится новый канал. */
  .mtx input.all{opacity:.45}
  .mtx .who{display:flex;align-items:center;gap:7px}
  .mtx .who b{font-weight:600}
  .prof{display:flex;align-items:center;gap:14px;padding:16px 18px;margin-bottom:14px;
    background:var(--panel);border:1px solid var(--line);border-radius:var(--r2)}
  .prof-av{width:56px;height:56px;border-radius:50%;flex:none;display:flex;
    align-items:center;justify-content:center;color:#fff;font-weight:700;font-size:20px;
    background-size:cover;background-position:center}
  .prof-nm{font-size:20px;font-weight:600;letter-spacing:-.02em}
  .prof-sub{font-size:12.5px;color:var(--t3);margin-top:2px}
  .prow{display:flex;align-items:flex-start;gap:14px;padding:11px 0;
    border-bottom:1px solid var(--line)}
  .prow:last-of-type{border-bottom:0}
  .prow .pk{width:150px;flex:none;color:var(--t3);font-size:12.5px;padding-top:2px}
  .prow .pv{flex:1;min-width:0;font-size:13.5px}
  .prow>button{flex:none}
  .nums{display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:10px}
  .numbox{background:var(--panel);border:1px solid var(--line);border-radius:var(--r2);
    padding:14px 16px}
  .numbox .n{font-size:24px;font-weight:700;letter-spacing:-.02em;font-variant-numeric:tabular-nums}
  .numbox .l{font-size:12px;color:var(--t3);margin-top:2px}
  .prow .pacts{display:flex;gap:6px;flex:none;flex-wrap:wrap}
  /* На телефоне строка раскладывается в три этажа: подпись, значение с
     пояснением, кнопки. Значение занимает всю ширину нарочно — рядом с
     кнопкой ему остаётся полсотни пикселей, и пояснение под ним
     переносится по одному слову в строку. */
  @media(max-width:620px){
    .prow{flex-wrap:wrap;gap:4px 10px}
    .prow .pk{width:100%}
    .prow .pv{flex:1 1 100%}
  }
  .kv{display:grid;grid-template-columns:170px 1fr;gap:7px 14px;font-size:12.5px}
  .kv .k{color:var(--t3)}
  .kv code{font-family:ui-monospace,Menlo,monospace;font-size:11.5px;
    background:var(--panel2);padding:1px 5px;border-radius:4px}

  /* ═══ Оформление ════════════════════════════════════════════════
     Второй слой поверх базовых правил: те же классы, но другая
     поверхность. Цвет живёт в знаке и в одном акценте, движение
     короткое и без отскоков.

     Почему слоем, а не правкой по месту: базовые правила описывают
     раскладку и поведение, этот блок — только вид. Так видно,
     что именно относится к оформлению, и его можно заменить целиком.

     Фон ровный. Раньше под кабинетом лежали три цветных пятна —
     синее сверху слева, фиолетовое справа, синее снизу. На пустой
     странице это выглядело нарядно, а в работе мешало: карточка на
     светлом пятне и та же карточка на тёмном — разной яркости, и
     глаз всё время подозревает, что одна из них чем-то отличается.
     Поверхностей в кабинете три — рейл, белые колонки и поле, где
     читают; пятна были четвёртой, ничего не значащей. */

  body{background:var(--bg)}

  .glass{background:var(--panel);backdrop-filter:var(--blur);-webkit-backdrop-filter:var(--blur)}

  /* ─── Поля и кнопки ───────────────────────────────────────────── */
  textarea,input,select{background:var(--panel);border-color:var(--line2);border-radius:11px;
    padding:10px 12px;backdrop-filter:var(--blur);-webkit-backdrop-filter:var(--blur);
    transition:border-color .16s ease,box-shadow .16s ease,background-color .16s ease}
  textarea:hover,input:hover,select:hover{border-color:var(--line2);background:var(--solid)}
  textarea:focus,input:focus,select:focus{border-color:var(--accent);background:var(--solid);
    box-shadow:0 0 0 4px var(--ring)}
  input::placeholder,textarea::placeholder{color:var(--t3)}

  button{border-radius:11px;padding:9px 15px;letter-spacing:-.01em;box-shadow:var(--shadow);
    transition:background-color .16s ease,border-color .16s ease,color .16s ease,
      box-shadow .2s ease,transform .08s cubic-bezier(.2,.8,.3,1),opacity .16s ease}
  button:hover{box-shadow:var(--lift)}
  button:active{transform:translateY(1px) scale(.99)}
  button.ghost{background:var(--panel);border-color:var(--line2);
    backdrop-filter:var(--blur);-webkit-backdrop-filter:var(--blur)}
  button.ghost:hover{background:var(--solid);border-color:var(--line2);color:var(--t1)}
  .mini{border-radius:9px;padding:6px 11px}

  /* ─── Вход ─────────────────────────────────────────────────────── */
  #gate{padding:24px}
  #gate .box{width:100%;max-width:418px;padding:30px 30px 26px;border-radius:24px;
    background:var(--panel);border:1px solid var(--line);
    backdrop-filter:var(--blur);-webkit-backdrop-filter:var(--blur);
    box-shadow:var(--lift);animation:gateIn .5s cubic-bezier(.2,.8,.3,1) both}
  @keyframes gateIn{from{opacity:0;transform:translateY(14px) scale(.985)}to{opacity:1;transform:none}}
  #gate .mark{width:46px;height:46px;border-radius:0;background:none;margin:0 0 18px;
    display:block;box-shadow:none}
  #gate .mark svg{width:46px;height:46px;display:block}
  #gate h1{font-size:27px;font-weight:600;letter-spacing:-.03em;margin:0 0 6px}
  #gate p{font-size:13.5px;color:var(--t2);margin:0 0 18px;line-height:1.55}
  #gate input{height:46px;font-size:14px;border-radius:13px}
  #gate button{width:100%;height:46px;font-size:14px;border-radius:13px}
  #gate .row2{display:flex;gap:8px}
  #gate .alt{margin-top:16px;font-size:12.5px}
  #gate .foot{margin-top:22px;padding-top:16px;border-top:1px solid var(--line);
    font-size:11.5px;color:var(--t3);line-height:1.6;text-align:center}
  #gate .step{animation:stepIn .32s cubic-bezier(.2,.8,.3,1) both}
  @keyframes stepIn{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}
  #code{letter-spacing:.34em;font-size:22px;font-weight:700;height:56px;text-align:center}

  /* ─── Каркас ───────────────────────────────────────────────────── */
  #app{gap:0;padding:0}
  /* Рейл — единственная тёмная поверхность кабинета. Он держит левый
     край экрана и не спорит с белыми колонками за внимание: разделов
     восемь, и восемь подсвеченных плашек рядом с перепиской читались
     бы как восемь предложений что-то нажать.
     Поэтому наведение и выбор здесь — прозрачный белый, а не синий:
     синий в кабинете означает «нажми», а раздел, в котором стоишь,
     нажимать уже не надо. */
  /* Черта справа нужна только тёмной теме: там рабочая область почти
     того же цвета, что и рейл, и без неё край экрана расплывается.
     На светлой она приходится на стык тёмного с белым и не видна. */
  #rail{background:var(--rail);border-right:1px solid var(--line);
    padding:18px 0 14px;gap:4px}
  #rail .logo{width:28px;height:28px;margin-bottom:18px}
  #rail .logo svg{width:28px;height:28px}
  .rbtn{width:60px;padding:9px 0 7px;border-radius:12px;gap:4px;letter-spacing:0;
    font-size:11px;font-weight:500;color:var(--railT);
    transition:background-color .16s ease,color .16s ease}
  .rbtn svg{width:20px;height:20px;stroke-width:1.75}
  .rbtn:hover{background:rgba(255,255,255,.07);color:var(--railOn)}
  .rbtn.on{background:var(--railOnBg);color:var(--railOn);box-shadow:none}
  .rbtn.on svg{stroke:currentColor}
  /* Непрочитанное — оранжевое, и оранжевый в кабинете больше нигде не
     значит ничего другого: «на тебя ждут». Цифра тёмная, потому что
     белая в десять точек на оранжевом не читается. */
  .rbtn .cnt{top:4px;right:8px;background:var(--attention);color:var(--rail);
    font-size:10px;font-weight:700;box-shadow:none}
  /* Нижний ряд — не разделы, а переключатели своего рабочего места:
     тема, звук, выход. Подпись им не нужна — они не место, куда
     переходят, а действие, которое делают; название читается из
     подсказки, а место в рейле стоит дорого. */
  .rmini{width:40px;height:40px;padding:0;border-radius:10px;gap:0;
    align-items:center;justify-content:center}
  .rmini svg{width:20px;height:20px}
  /* Звук включён — колокольчик белый, выключен — перечёркнутый и
     серый. Зелёный здесь был третьим значением цвета в кабинете, где
     цвет и так занят: синий — «нажми», оранжевый — «ждут». */
  .rmini.live{color:var(--railOn)}
  /* Аватар в самом низу — это «я»: свой профиль, своя организация,
     свои настройки. Кольцо цвета рейла отделяет его от фона, не рисуя
     вокруг рамки; у выбранного оно белое — тот же признак, что и
     заливка у разделов, только по кругу. */
  .rav{margin-top:8px;width:34px;height:34px;flex:none;padding:0;border:0;
    border-radius:50%;background:var(--accent);color:var(--on-accent);font-size:13px;
    font-weight:600;letter-spacing:-.01em;display:grid;place-items:center;
    cursor:pointer;box-shadow:0 0 0 2px var(--rail),0 0 0 3px var(--line2)}
  .rav:hover{box-shadow:0 0 0 2px var(--rail),0 0 0 3px rgba(255,255,255,.34)}
  .rav.on{box-shadow:0 0 0 2px var(--rail),0 0 0 3px var(--railOn)}

  #list{background:var(--panel);border-right:1px solid var(--line);
    backdrop-filter:var(--blur);-webkit-backdrop-filter:var(--blur)}
  .lhead{padding:16px 16px 0;border-bottom:1px solid var(--line)}
  .lhead{padding:20px 20px 0;border-bottom:0;display:flex;flex-direction:column;gap:14px}
  .lhead b{font-size:22px;font-weight:700;letter-spacing:-.02em}
  .lacts{display:flex;gap:4px;flex:none}
  /* Квадратная кнопка со значком. Подпись у неё в aria-label и в
     подсказке: в шапке списка место дороже слова, а этих кнопок две и
     обе открывают то, что и так видно сразу после нажатия. */
  .iq{width:34px;height:34px;padding:0;border-radius:9px;display:grid;place-items:center;
    background:var(--solid);border:1px solid var(--line2);color:var(--t2);box-shadow:none}
  .iq svg{width:16px;height:16px;stroke:currentColor;fill:none;stroke-width:1.75;
    stroke-linecap:round;stroke-linejoin:round}
  .iq:hover{background:var(--hover);color:var(--t1)}
  .iq.on{background:var(--accent-soft);border-color:var(--accent);color:var(--accent)}
  /* «Написати першим» — тёмная, а не синяя: синяя кнопка на экране
     одна, и она в шапке разговора. Здесь это вход в отдельное дело, а
     не главное действие списка. */
  .iq.dark{background:var(--accent);border-color:var(--accent);color:var(--on-accent)}
  .iq.dark:hover{background:var(--accent-h);border-color:var(--accent-h);color:var(--on-accent)}

  /* Окно «написати першим»: три поля и одна кнопка. Подпись слева,
     поле справа — та же пара, что и в карточке клиента, чтобы человек
     не учился второй раскладке ради трёх строк. */
  #nSheet .nhead{display:flex;justify-content:space-between;align-items:center;
    margin-bottom:18px}
  #nSheet .nhead b{font-size:19px;font-weight:700;letter-spacing:-.02em}
  #nSheet .fld2{display:flex;align-items:center;gap:12px;margin-bottom:10px}
  #nSheet .fld2 label{width:84px;flex:none;font-size:13px;color:var(--t3)}
  #nSheet .fld2 input,#nSheet .fld2 select{flex:1 1 0;min-width:0;height:38px;font-size:14px}
  #nSheet .hint{margin-top:12px}
  #nSheet button#nGo{width:100%;height:42px;font-size:14px;font-weight:600}

  /* Поиск. Рамки нет, пока в поле не пишут: она делит шапку на пять
     одинаковых прямоугольников, из которых ни один не главный. */
  .lsearch{height:38px;border-radius:10px;background:var(--panel2);display:flex;
    align-items:center;gap:8px;padding:0 12px;color:var(--t3);
    border:1px solid transparent;cursor:text}
  .lsearch:focus-within{background:var(--solid);border-color:var(--accent);
    box-shadow:0 0 0 4px var(--ring)}
  .lsearch svg{width:16px;height:16px;flex:none;stroke:currentColor;fill:none;
    stroke-width:1.75;stroke-linecap:round;stroke-linejoin:round}
  .lsearch input,.lsearch input:hover,.lsearch input:focus{flex:1 1 0;min-width:0;border:0;
    background:transparent;padding:0;height:36px;font-size:14px;color:var(--t1);
    box-shadow:none;border-radius:0;text-overflow:ellipsis}
  .kbd{font-family:var(--mono);font-size:11px;color:var(--t3);border:1px solid var(--line2);
    border-radius:5px;padding:1px 5px;flex:none;line-height:1.5}

  /* Зрізи — один переключатель, а не россыпь. Отдельные вкладки и
     отдельный фильтр «відповідальний» спрашивали об одном и том же
     двумя разными способами; переключатель говорит, что срез один и
     выбран ровно один. */
  .seg{display:flex;padding:3px;gap:2px;border-radius:10px;background:var(--panel2)}
  .seg button{flex:1 1 0;min-width:0;height:30px;padding:0 6px;border:0;border-radius:8px;
    background:transparent;color:var(--t2);font-size:13px;font-weight:500;white-space:nowrap;
    display:inline-flex;align-items:center;justify-content:center;gap:5px;box-shadow:none}
  .seg button:hover{color:var(--t1)}
  .seg button .n{font-size:12px;color:var(--t3);font-variant-numeric:tabular-nums}
  .seg button.on{background:var(--solid);color:var(--t1);font-weight:600;
    box-shadow:var(--shadow),0 0 0 1px var(--line)}
  .seg button.on .n{color:var(--accent);font-weight:600}
  /* Пока ищут, срез не выбран ни один: поиск идёт по всем диалогам, и
     подсвеченная вкладка обещала бы, что закрытых в выдаче нет. */
  .seg.q button.on{background:transparent;color:var(--t2);font-weight:500;box-shadow:none}
  .seg.q button.on .n{color:var(--t3);font-weight:500}

  /* Фильтры свёрнуты. Их четыре, они нужны не каждый день, и
     развёрнутыми они забирали у списка две строки навсегда. Свёрнутый
     фильтр с выбранным значением — это невидимый срез, поэтому панель
     сама раскрывается, как только в ней что-то выбрано. */
  .filters{display:none;gap:6px;margin:0;flex-wrap:wrap}
  .filters.on{display:flex}
  .fbtn{border-radius:9px;padding:7px 9px;font-size:12.5px;background:var(--panel2);
    border-color:transparent}
  .fbtn.on{background:var(--accent-soft);border-color:var(--accent);color:var(--accent)}

  #convs{border-top:1px solid var(--line)}
  .conv{padding:14px 20px;gap:12px;border-bottom:1px solid var(--line);
    transition:background-color .16s ease,box-shadow .16s ease}
  .conv:hover{background:var(--hover)}
  .conv.on{background:var(--selected);box-shadow:inset 3px 0 0 var(--accent)}
  /* Аватар светлый, буквы тёмные того же тона. Плотный цветной кружок
     в каждой строке спорил с синим — цветом действия; светлый остаётся
     приметой человека и не просит нажать. */
  .av{width:42px;height:42px;border-radius:50%;font-weight:600;
    color:#fff;border:0;font-size:14px;letter-spacing:-.01em;
    /* Фото приезжает своего размера — у Telegram это 640 на 640, у
       Instagram бывает больше. Без этих трёх строк браузер кладёт его
       в кружок как есть, и в 42 пикселях видно случайный кусок щеки.
       Размер задаётся после сокращения background: сокращение сбрасывает
       его в auto, и порядок здесь не косметический. */
    background-size:cover;background-position:center;background-repeat:no-repeat}
  .avwrap{width:38px;height:38px;box-sizing:border-box}
  /* Значок сети сидит в углу аватарки и почти целиком снаружи: сдвинь
     его внутрь на пару точек — и он ляжет на вторую букву инициалов. */
  .chico.sm{width:18px;height:18px;right:-3px;bottom:-3px;border-width:2px}

  /* ─── Канал карточкой ──────────────────────────────────────────── */
  /* Одинаковые карточки в ряд: канал — это не запись в списке, а вещь,
     у которой есть имя, состояние и выключатель. */
  .chgrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(296px,1fr));gap:16px}
  .chcard{background:var(--solid);border:1px solid var(--line);border-radius:16px;padding:20px;
    display:flex;flex-direction:column;gap:18px}
  .chcard .top{display:flex;gap:14px;align-items:flex-start}
  .chcard .chico{width:44px;height:44px;border-radius:12px}
  .chcard .chico svg{width:22px;height:22px}
  .chcard .nm{font-size:15px;font-weight:700;letter-spacing:-.01em;overflow:hidden;
    text-overflow:ellipsis;white-space:nowrap}
  .chcard .sub{font-size:13px;color:var(--t3);margin-top:2px;overflow:hidden;
    text-overflow:ellipsis;white-space:nowrap}
  .chcard .foot{display:flex;align-items:center;justify-content:space-between;gap:10px;
    padding-top:14px;border-top:1px solid var(--line)}
  .chcard .st{display:inline-flex;align-items:center;gap:6px;font-size:13px;font-weight:500;
    color:var(--t2);min-width:0}
  .chcard .st.ok{color:var(--good)}
  .chcard .st.bad{color:var(--warn)}
  .chcard .st .d{width:7px;height:7px;border-radius:50%;background:var(--t3);flex:none}
  .chcard .st.ok .d{background:var(--good-dot)}
  .chcard .st.bad .d{background:var(--warn-dot)}
  .chcard .go{background:transparent;border:0;box-shadow:none;padding:0;color:var(--accent);
    font-size:13px;font-weight:600;flex:none}
  .chcard .go:hover{background:transparent;color:var(--accent-h)}
  /* Выключатель, а не кнопка «Вимкнути»: у канала два состояния, и
     переключатель показывает оба сразу — кнопка показывала только то,
     что случится, и прочитать по ней текущее состояние было нельзя. */
  .sw{appearance:none;-webkit-appearance:none;width:36px;height:20px;flex:none;margin:2px 0 0;
    border-radius:10px;background:var(--line2);position:relative;cursor:pointer;
    transition:background-color .16s ease}
  .sw::after{content:'';position:absolute;top:2px;left:2px;width:16px;height:16px;
    border-radius:50%;background:#fff;box-shadow:0 1px 2px rgba(14,21,48,.3);
    transition:transform .16s cubic-bezier(.2,.8,.3,1)}
  .sw:checked{background:var(--accent)}
  .sw:checked::after{transform:translateX(16px)}
  .sw:disabled{opacity:.5;cursor:default}
  /* Сводка над сеткой: сколько всего и сколько из них работает. */
  .chsum{display:flex;align-items:center;gap:8px;font-size:13px;flex-wrap:wrap}
  .chsum .sep{color:var(--t3)}
  .chsum b{font-weight:600}
  .chsum .ok{color:var(--good);font-weight:500}
  .chsum .bad{color:var(--warn);font-weight:500}

  /* ─── Отчёты ───────────────────────────────────────────────────── */
  /* Период — переключатель, а не три кнопки: выбран всегда ровно один,
     и три одинаковые кнопки этого не показывали. Тёмный, а не синий:
     синяя кнопка на экране одна, и на отчётах это «Вивантажити CSV»
     ровно настолько же, насколько ничто. */
  .rpbar{gap:8px;margin-bottom:0}
  .rpseg{display:inline-flex;padding:3px;border-radius:10px;background:var(--solid);
    border:1px solid var(--line2);flex:none}
  .rpseg button{height:30px;padding:0 12px;border:0;border-radius:7px;background:transparent;
    color:var(--t2);font-size:13px;font-weight:500;box-shadow:none;white-space:nowrap}
  .rpseg button:hover{color:var(--t1);background:var(--hover)}
  .rpseg button.on{background:var(--accent);color:var(--on-accent);font-weight:600}
  .rpbar .fbtn{height:38px;border-radius:10px;background:var(--solid);
    border:1px solid var(--line2);font-size:13px;font-weight:500;color:var(--t2)}
  .rpbar .fbtn.on{background:var(--accent-soft);border-color:var(--accent);color:var(--accent)}
  .rpbar button.mini{height:38px;border-radius:10px;font-size:13px;font-weight:600}
  /* Вкладки отчёта — подчёркиванием, а не плашками: это разделы одного
     отчёта, а не четыре кнопки, среди которых надо выбрать. */
  .rptabs{gap:28px;margin:0 0 4px;border-bottom:1px solid var(--line2)}
  .rptabs .tab{padding:0 0 12px;border:0;border-bottom:2px solid transparent;margin-bottom:-1px;
    background:transparent;border-radius:0;font-size:14px;font-weight:500;color:var(--t3)}
  .rptabs .tab:hover{background:transparent;color:var(--t1)}
  .rptabs .tab.on{background:transparent;color:var(--t1);font-weight:600;border-color:var(--rail)}
  /* Число крупное и под подписью, а не над ней: подпись читают первой,
     чтобы понять, что это за число, и обратный порядок заставлял
     возвращаться глазом. */
  .nums{gap:16px}
  .numbox{background:var(--solid);border:1px solid var(--line);border-radius:16px;
    padding:20px 22px;display:flex;flex-direction:column;gap:6px}
  .numbox .l{order:1;margin:0;font-size:13px;font-weight:500;color:var(--t2)}
  .numbox .n{order:2;font-size:36px;font-weight:700;letter-spacing:-.03em;line-height:1.05}
  /* Сравнение с прошлым периодом стоит под числом, а не рядом: рядом
     оно читается как часть самого числа. Цвет говорит «лучше или
     хуже», а не «больше или меньше»: у времени ожидания рост — это
     плохо, и зелёная стрелка вверх здесь соврала бы. */
  .numbox .dlt{order:3;font-size:12px;font-weight:600;line-height:1}
  .numbox .dlt.up{color:var(--good)}
  .numbox .dlt.down{color:var(--crit)}
  .numbox .dlt.new{color:var(--t3);font-weight:500}
  /* Внутри раздела числа мельче: там они поясняют, а не объявляют. */
  /* Числа внутри раздела — одна рамка с чертами между, а не четыре
     карточки в карточке. Это одна мысль, разложенная на четыре
     стороны: медиана, среднее, девять из десяти и доля. */
  .card .nums{gap:0;grid-template-columns:repeat(auto-fit,minmax(150px,1fr))}
  .card .numbox{background:transparent;border:0;border-radius:0;padding:0 22px}
  .card .numbox:first-child{padding-left:0}
  .card .numbox + .numbox{border-left:1px solid var(--line)}
  .card .numbox .n{font-size:26px}

  /* ─── Одинаковые поверхности на всех страницах ─────────────────── */
  /* Карточка — белая с рамкой и без тени. Тень в кабинете означает «это
     лежит поверх»: окно, поповер, поле ответа. У карточки, которая
     лежит в странице, она обещала слой, которого нет. */
  .card,.tile{border-radius:16px;box-shadow:none;border-color:var(--line);
    background:var(--solid)}
  .tile.click:hover{box-shadow:none;transform:none;border-color:var(--line2);
    background:var(--hover)}
  /* Название страницы — как в макетах: чуть мельче и жирнее. Тонкие 30
     точек читались заголовком статьи, а это рабочий экран. */
  .pg-head h2{font-size:28px;font-weight:700;letter-spacing:-.025em}
  .pg-head p{font-size:14px}
  /* Подпись раздела — одна на весь кабинет: заглавные вразрядку. Так же
     подписаны разделы в карточке клиента, и второй способ подписывать
     то же самое был бы просто вторым способом. */
  .pg-sec h3{font-size:11px;font-weight:700;letter-spacing:.07em;text-transform:uppercase;
    color:var(--t3);margin:0 0 14px}
  /* Переключатель страниц настроек — те же вкладки, что и в отчётах:
     подчёркивание тёмным, 14 точек, одинаковый отступ. Разные вкладки
     на соседних экранах человек читает как разные вещи. */
  .setnav{gap:28px;margin-bottom:22px;border-bottom:1px solid var(--line2)}
  .snav{font-size:14px;font-weight:500;padding:0 0 12px;margin-bottom:-1px;color:var(--t3)}
  .snav:hover{border-color:transparent;color:var(--t1)}
  .snav.on{font-weight:600;border-color:var(--rail);color:var(--t1)}
  @media(max-width:760px){
    .card .numbox{padding:0}
    .card .numbox + .numbox{border-left:0;margin-top:14px}}
  .chico.sm svg{width:10px;height:10px}
  .conv .nm{font-size:14px;font-weight:600}
  .conv.unread .nm{font-weight:700}
  .conv .tm{font-size:12px;color:var(--t3)}
  .conv.unread .tm{color:var(--accent);font-weight:600}
  .conv .pv{font-size:13px;color:var(--t2);line-height:1.45;margin-top:3px}
  .conv.unread .pv{color:var(--t1);font-weight:500}
  .conv .r2{display:flex;gap:8px;align-items:flex-start}
  .conv .r2 .pv{flex:1 1 0;min-width:0}
  .conv .r3{margin-top:7px}
  /* Счётчик синий, а не красный: непрочитанное — это работа, а не
     поломка. Красный в списке из двадцати строк читается как двадцать
     аварий. */
  .badge{min-width:20px;height:20px;padding:0 6px;border-radius:10px;background:var(--accent);
    color:var(--on-accent);font-size:11px;font-weight:700;display:inline-flex;align-items:center;
    justify-content:center;flex:none;font-variant-numeric:tabular-nums}
  /* Сколько ждут. Заменяет счётчик, когда ждут дольше четверти часа:
     к этому времени «сколько сообщений» человеку уже неинтересно —
     интересно, насколько он опоздал. */
  .waited{display:inline-flex;gap:4px;align-items:center;height:20px;padding:0 8px;flex:none;
    border-radius:999px;background:var(--warn-bg);color:var(--warn);font-size:11.5px;
    font-weight:600;white-space:nowrap}
  .waited svg{width:12px;height:12px;stroke:currentColor;fill:none;stroke-width:2;
    stroke-linecap:round;stroke-linejoin:round}
  .chip{border-radius:7px;padding:2px 7px;background:var(--panel2);color:var(--t2)}
  /* Свой статус — единственная цветная метка в строке, и цвет у неё
     заданный человеком. Белый текст поэтому жёстко: палитра подобрана
     тёмной, и на светлой теме он остаётся читаемым. */
  .chip.st{color:#fff;font-weight:600}
  .sdot{display:inline-block;width:9px;height:9px;border-radius:3px;flex:none}

  /* ─── Переписка ────────────────────────────────────────────────── */
  /* Лента — на фоне рабочей области, а список и карточка на белом:
     так видно, где читают, а где работают руками. */
  #thread{background:var(--bg)}
  .thead{background:var(--solid);border-bottom:1px solid var(--line);
    height:72px;padding:0 24px;gap:10px}
  .thead .nm{font-size:16px;font-weight:700;letter-spacing:-.015em}
  .thead .who{flex:1 1 0}
  .thead .sub{display:flex;align-items:center;gap:6px;font-size:13px;color:var(--t3);margin-top:2px}
  /* Значок сети в подписи — тот же, что на аватарке в списке, только
     мельче: одна примета канала на весь кабинет. */
  .chico.xs{width:14px;height:14px;border-radius:50%;flex:none}
  .chico.xs svg{width:8px;height:8px}
  .thead .acts{gap:8px;align-items:center}
  /* На широком экране обёртки как будто нет: её дети становятся
     такими же кнопками строки, что и остальные. Порядок задан
     числами, а не разметкой, — в разметке они лежат группой, потому
     что на телефоне уезжают под «…» одним куском. */
  .thead .amore{display:contents}
  .thead .acts #aWho{order:1}
  .thead .acts #aSt{order:2}
  .thead .acts #aBot{order:3}
  .thead .acts #aClose{order:4}
  .thead .acts #aTake{order:5}
  /* Подпись у галочки написана в разметке, но в строке не видна: там
     значок узнаётся по соседям, а слово заняло бы место синей кнопки.
     Она понадобится в списке «Ще», где значок остался бы безымянным
     квадратом. */
  .thead .acts .iq span{display:none}
  .thead .acts button.mini,.thead .acts .asel{height:36px;border-radius:9px;
    font-size:13px;font-weight:500;padding:0 12px}
  .thead .acts button.mini{display:inline-flex;align-items:center;gap:8px}
  /* Кнопка «…» носит и класс mini, поэтому прячется таким же тяжёлым
     селектором и строкой ниже: правило полегче она перебивала, и «…»
     висела на широком экране, где прятать нечего. */
  .thead .acts button.amorebtn{display:none;order:6}
  .thead .acts button svg{width:15px;height:15px;flex:none;stroke:currentColor;fill:none;
    stroke-width:1.75;stroke-linecap:round;stroke-linejoin:round}
  /* Одна синяя кнопка на экран — «Взяти собі». Всё остальное в шапке
     белое с рамкой: это переключатели состояния, а не то, ради чего
     человек сюда пришёл. */
  .thead .acts button.take{font-weight:600;padding:0 16px}
  .thead .acts .iq{width:36px;height:36px;flex:none}
  /* Точка у бота — состояние, а не украшение, и стоит рядом со словом:
     цвет сам по себе в этом кабинете ничего не значит. */
  .bdot{width:7px;height:7px;border-radius:50%;background:var(--t3);flex:none}
  .bdot.live{background:var(--good-dot)}
  .thead .sep{width:3px;height:3px;border-radius:50%;background:var(--t3);flex:none}
  .thead .open{color:var(--good);font-weight:500}

  #msgs{padding:24px 40px;gap:8px}
  /* День. Лента без него — сплошная простыня, в которой «вчора о 18:40»
     и «сьогодні о 18:40» стоят вплотную и выглядят как одна минута. */
  .dsep{align-self:center;font-size:12px;font-weight:500;color:var(--t3);
    margin:12px 0 4px;flex:none}
  .dsep:first-child{margin-top:0}
  /* Пост над веткой комментариев. Прижат к ширине ленты и не похож на
     реплику: без пузыря, без стороны — это не чья-то фраза, а то, на
     что все отвечают. Текст подрезан: под длинным постом обсуждение
     начиналось бы на втором экране. */
  .postcard{align-self:stretch;display:flex;gap:10px;flex:none;margin:0 0 10px;
    padding:10px;border:1px solid var(--line);border-radius:12px;background:var(--panel2)}
  .postcard img{width:64px;height:64px;object-fit:cover;border-radius:8px;flex:none}
  .postcard .pc{min-width:0;display:flex;flex-direction:column;gap:3px}
  .postcard .pch{font-size:11px;font-weight:600;color:var(--t3);
    text-transform:uppercase;letter-spacing:.03em}
  .postcard .pct{font-size:13px;color:var(--t1);white-space:pre-wrap;
    overflow:hidden;display:-webkit-box;-webkit-line-clamp:4;-webkit-box-orient:vertical}
  .postcard a{font-size:12px;color:var(--link)}
  .mwrap{max-width:min(460px,76%)}
  /* Серия сообщений подряд: угол к отправителю поджат не только снизу,
     но и сверху у всех, кроме первого. Так три реплики подряд читаются
     как одна очередь, а не как три отдельных выкрика. */
  .mwrap.tail.out .m{border-top-right-radius:6px}
  .mwrap.tail.in .m{border-top-left-radius:6px}
  /* «Відповісти» и «Реакція» показываются по наведению — и до сих пор
     держали под каждым пузырём двадцать точек пустоты, даже будучи
     невидимыми. Из-за этого сообщения подряд стояли так же далеко, как
     сообщения через час, и очередь реплик не читалась очередью.
     Теперь кнопки лежат сбоку от пузыря и места в ленте не занимают. */
  /* Заметка команды — не реплика: она не слева и не справа, потому что
     ни одна из сторон её не говорила. Жёлтый — тот же, что у заметок в
     карточке клиента: одна бумажка на весь кабинет. */
  .note{align-self:center;width:100%;max-width:520px;background:var(--note-bg);
    border:1px solid var(--note-line);border-radius:12px;padding:10px 14px;
    font-size:13.5px;line-height:1.5;color:var(--t1);white-space:pre-wrap;
    word-wrap:break-word}
  /* Отметка о звонке — та же карточка, что и заметка, только холоднее:
     заметка это чьи-то слова, а звонок — событие, и жёлтый «кто-то
     написал от руки» здесь обманывал бы. */
  .note.call{background:var(--bg2);border-color:var(--line)}
  .note.call .nh{color:var(--t2)}
  /* Полоска «чим скінчився дзвінок» живёт над полем ответа и не
     двигает переписку: она в той же рамке, что и ответ на сообщение. */
  .callbar{display:flex;gap:6px;align-items:center;flex-wrap:wrap;
    padding:0 2px 8px;font-size:12.5px}
  .callbar .t{color:var(--t2);margin-right:2px}
  .callbar .c{margin-left:auto;cursor:pointer;color:var(--t3);padding:0 6px;line-height:1}
  .callbar .c:hover{color:var(--t1)}
  .note .nh{display:flex;gap:6px;align-items:center;font-size:11px;font-weight:600;
    color:var(--t3);margin-bottom:4px}
  .note .nh svg{width:12px;height:12px;stroke:currentColor;fill:none;stroke-width:2;
    stroke-linecap:round;stroke-linejoin:round}

  .mwrap{position:relative}
  .mtools{position:absolute;top:6px;margin:0;gap:4px;white-space:nowrap}
  .mwrap.out .mtools{right:100%;margin-right:8px}
  .mwrap.in .mtools{left:100%;margin-left:8px}
  /* Пузырь: угол к отправителю поджат. Это единственное, чем
     сообщение показывает направление, — цвет тут второй признак, а не
     первый: на чёрно-белом экране лента обязана читаться так же. */
  .m{border-radius:18px;padding:10px 14px;font-size:14px;line-height:1.5;box-shadow:none}
  .m .meta{font-size:11px;opacity:1;color:var(--t3);margin-top:4px}
  .m.out .meta{color:#C9D5FF;justify-content:flex-end}
  .m.bot .meta{color:#C9D5FF}
  .m.in{background:var(--solid);border:1px solid var(--line);border-bottom-left-radius:6px;
    box-shadow:none}
  .m.out{background:var(--accent);color:var(--on-accent);border:0;border-bottom-right-radius:6px;
    box-shadow:none}
  /* Бот — тот же исходящий, только бледнее: это наш ответ, просто не
     от человека. Отдельный фиолетовый делал из него третью сторону
     разговора, которой в разговоре нет. */
  .m.bot{background:var(--accent);color:var(--on-accent);opacity:.88}
  .m.failed{background:var(--crit);color:#fff}
  /* ─── Движение ─────────────────────────────────────────────────── */
  /* Правило одно: движется то, что изменилось, и ровно настолько,
     чтобы глаз успел проследить. Отсюда признак fresh: лента и список
     перерисовываются целиком на каждом опросе, и анимация, висящая
     прямо на классе элемента, означала бы, что раз в три секунды
     вспыхивает всё подряд. Признак ставит разметке только те узлы,
     которых в прошлый раз не было. */
  .mwrap.fresh{animation:rise .26s cubic-bezier(.2,.8,.3,1)}
  .mwrap.in.fresh{animation-name:riseIn}
  .mwrap.out.fresh{animation-name:riseOut}
  @keyframes rise{from{opacity:0;transform:translateY(8px) scale(.985)}to{opacity:1;transform:none}}
  /* Своё сообщение приезжает справа, чужое слева — с той стороны, где
     оно и живёт. Это дешевле подписи: сторону видно раньше, чем текст. */
  @keyframes riseIn{from{opacity:0;transform:translate(-10px,8px) scale(.985)}to{opacity:1;transform:none}}
  @keyframes riseOut{from{opacity:0;transform:translate(10px,8px) scale(.985)}to{opacity:1;transform:none}}

  /* Смена диалога — одно движение на всю ленту, а не сорок отдельных:
     человек переключил разговор, а не получил сорок писем разом. */
  #msgs.swap{animation:swapIn .22s cubic-bezier(.2,.8,.3,1)}
  #page .pg{animation:swapIn .24s cubic-bezier(.2,.8,.3,1)}
  @keyframes swapIn{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:none}}

  /* Список чатов переставляется, а не возникает заново. Строка,
     уехавшая наверх из-за нового сообщения, доезжает туда на глазах:
     иначе непонятно, что именно изменилось и почему всё съехало. */
  .conv.flip{transition:transform .34s cubic-bezier(.2,.8,.3,1)}
  .conv.enter{animation:convIn .28s cubic-bezier(.2,.8,.3,1)}
  @keyframes convIn{from{opacity:0;transform:translateY(-10px)}to{opacity:1;transform:none}}
  .badge.pop{animation:pop .34s cubic-bezier(.2,.8,.3,1)}
  @keyframes pop{0%{transform:scale(.4);opacity:0}60%{transform:scale(1.18)}
    100%{transform:none;opacity:1}}

  /* Нажатие. Кнопка обязана ответить пальцу раньше, чем ответит сервер;
     шестьдесят миллисекунд здесь делают интерфейс не быстрее, а живым. */
  button:active:not(:disabled){transform:scale(.97)}
  .rx .r{border-radius:12px;background:var(--panel);border:1px solid var(--line)}
  .mtools button{border-radius:9px}
  .picker{border-radius:14px;box-shadow:var(--lift);background:var(--panel);
    backdrop-filter:var(--blur);-webkit-backdrop-filter:var(--blur)}
  .att img,.att video{border-radius:14px}
  .att .file{border-radius:12px}

  .composer{background:var(--panel);border-top:1px solid var(--line);padding:12px 16px;
    backdrop-filter:var(--blur);-webkit-backdrop-filter:var(--blur)}
  .composer textarea{border-radius:14px;min-height:42px;padding:11px 13px}
  .icob{width:38px;height:38px;border-radius:12px;background:var(--panel);border-color:var(--line2)}
  .icob:hover{background:var(--solid)}
  .blocked{border-radius:12px;background:var(--warn-bg);border-color:var(--line)}
  .replybar,.fileprev,.tplbox{border-radius:12px}

  /* ─── Карточка клиента и настройки ─────────────────────────────── */
  /* Карточка клиента — не форма, а справка. Разделы отбиты линиями и
     подписаны заглавными: так видно, где кончается контакт и начинается
     CRM, не читая содержимого. */
  #card{padding:0}
  #card .chead{padding:24px;display:flex;flex-direction:column;align-items:center;gap:4px;
    border-bottom:1px solid var(--line);text-align:center}
  #card .chead .av{width:64px;height:64px;font-size:22px;border-radius:50%;margin-bottom:6px}
  #card .chead .cnm{font-size:17px;font-weight:700;letter-spacing:-.015em}
  #card .chead .csub{font-size:13px;color:var(--t3)}
  #card .sec{padding:20px 24px;border-bottom:1px solid var(--line);
    display:flex;flex-direction:column;gap:12px}
  #card .sec:last-child{border-bottom:0;padding-bottom:32px}
  #card .sh{font-size:11px;font-weight:700;letter-spacing:.07em;text-transform:uppercase;
    color:var(--t3)}
  /* Пара «название — значение» в строку. Значение редактируется прямо
     здесь: отдельная форма ради телефона — это переход туда и обратно
     ради двенадцати цифр. */
  #card .fld{display:flex;align-items:center;justify-content:space-between;gap:12px;margin:0}
  #card .fld label{margin:0;font-size:13px;color:var(--t3);flex:none;display:block}
  #card .fld input,#card .fld input:hover{padding:2px 6px;border:0;background:transparent;
    box-shadow:none;border-radius:6px;font-size:13px;text-align:right;height:26px;
    flex:1 1 0;min-width:0;color:var(--t1)}
  #card .fld input:hover{background:var(--hover)}
  #card .fld input:focus{background:var(--panel2);box-shadow:none;border:0}
  /* Пустое значение предлагает себя заполнить, а не молчит серым. */
  #card .fld input::placeholder{color:var(--accent);opacity:1}
  #card .fld input#cPh{font-family:var(--mono);font-size:12px}
  /* Блок CRM — чужие данные: они не наши и здесь не меняются. Своя
     подложка отделяет их от полей, которые править можно. */
  #card .kv2{font-size:13px;gap:8px 12px;background:var(--panel3);border-radius:12px;
    padding:14px}
  #card .kv2:empty{display:none}
  #card .tag{height:26px;padding:0 10px;border-radius:999px;background:var(--accent-soft);
    color:var(--accent);font-size:12px;font-weight:500}
  /* Кнопки в карточке — по левому краю и по содержимому: растянутая на
     всю колонку «Зберегти» выглядела главным действием экрана, хотя
     это правка почты. */
  #card .sec button{align-self:flex-start}
  #card .sec .row2 button{align-self:auto}
  /* «+ мітка» пунктиром: это не кнопка действия, а место, куда можно
     дописать. Поле ввода появляется по нажатию — постоянное поле в
     разделе, где обычно ничего не меняют, забирало строку зря. */
  .tagadd{height:26px;padding:0 10px;border-radius:999px;background:transparent;
    border:1px dashed var(--line2);color:var(--t2);font-size:12px;font-weight:500;
    box-shadow:none;align-self:flex-start}
  .tagadd:hover{border-color:var(--accent);color:var(--accent);background:transparent}
  #card .note{align-self:stretch;max-width:none;font-size:13px;line-height:1.55;
    color:var(--t2)}
  #card .note .who{margin-top:6px}
  #card{background:var(--panel);border-left:1px solid var(--line);
    backdrop-filter:var(--blur);-webkit-backdrop-filter:var(--blur)}
  .card{background:var(--panel);border:1px solid var(--line);border-radius:18px;
    box-shadow:var(--shadow);backdrop-filter:var(--blur);-webkit-backdrop-filter:var(--blur)}
  .modal{border-radius:22px;box-shadow:var(--lift);background:var(--panel);
    backdrop-filter:var(--blur);-webkit-backdrop-filter:var(--blur)}
  /* ─── Окно заказа ──────────────────────────────────────────────── */
  /* Каталог и собранный заказ рядом: выбирают глядя на то, что уже
     набрано. Узкая колонка карточки для этого мала, поэтому окно
     шире обычного, а на телефоне колонки просто встают друг под
     друга. */
  .sheet.wide{max-width:900px}
  .orow{display:flex;justify-content:space-between;align-items:center;gap:10px}
  /* Две равные половины: каталог и само заказанное. Плавающие колонки
     разной ширины читались как случайная верстка — при широком окне
     правая половина отъезжала от левой на треть экрана. */
  .ocols{display:grid;grid-template-columns:1fr 1fr;gap:18px;margin-top:12px}
  @media(max-width:780px){.ocols{grid-template-columns:1fr}}
  .ocol{min-width:0}
  /* Подпись половины: без неё правая колонка начиналась строкой
     «нажмите товар слева» и выглядела подсказкой, а не разделом. */
  .ocol-t{font-size:11.5px;font-weight:600;color:var(--t2);margin:0 0 7px}
  .olist{max-height:44vh;overflow-y:auto;
    border:1px solid var(--line);border-radius:12px}
  /* Заказанное — в такой же рамке, что и каталог: две половины одного
     действия должны выглядеть как две половины, а не как список и
     россыпь полей под ним. */
  .ocart{border:1px solid var(--line);border-radius:12px;padding:9px 11px;
    background:var(--panel2)}
  .ocart .empty{padding:22px 4px;text-align:center;font-size:12.5px}
  .osum{display:flex;justify-content:space-between;align-items:baseline;gap:10px;
    margin-top:10px;padding-top:9px;border-top:1px solid var(--line);font-size:12.5px}
  .osum b{font-size:14px}
  .oitem{display:flex;gap:10px;align-items:center;padding:7px 10px;cursor:pointer;
    font-size:12.5px;border-bottom:1px solid var(--line)}
  .oitem:last-child{border-bottom:0}
  .oitem:hover{background:var(--hover)}
  .oitem .on,.oline .on{flex:1;min-width:0;overflow:hidden;
    text-overflow:ellipsis;white-space:nowrap}
  .oline{display:flex;gap:6px;align-items:center;margin-top:5px;font-size:12.5px}
  .ochk{display:flex;gap:7px;align-items:center;margin-top:7px;font-size:12.5px}
  .ochk input[type=checkbox]{width:16px;height:16px;flex:none;margin:0;padding:0}
  .req{color:var(--crit)}

  /* Настройка заказа: отметки полей идут в две колонки — их бывает
     тридцать, и один столбец превращает карточку в простыню. */
  .osf{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:0 14px;
    margin-top:6px;max-height:280px;overflow-y:auto}
  .osp{padding:8px 0;border-bottom:1px solid var(--line)}
  .osp:last-child{border-bottom:0}
  .osc{display:flex;gap:12px;flex-wrap:wrap}
  .osc .fld{flex:1 1 180px;min-width:0}

  .stab{border-radius:10px 10px 0 0;padding:10px 12px}
  .stab.on{color:var(--accent);border-color:var(--accent);background:var(--accent-soft)}
  .item{border-radius:12px}
  #toast{border-radius:14px;box-shadow:var(--lift);backdrop-filter:var(--blur);
    -webkit-backdrop-filter:var(--blur)}
  .qrwrap{border-radius:18px;background:var(--panel);border-color:var(--line)}
  .pill,.badge{border-radius:999px}

  /* Человек, попросивший систему не двигаться, просил об этом всерьёз:
     у части людей движение на экране вызывает тошноту и головокружение.
     Поэтому не список исключений, а одно правило на всё — иначе каждая
     новая анимация проезжает мимо него незамеченной. */
  @media(prefers-reduced-motion:reduce){
    *,*::before,*::after{animation-duration:.01ms !important;
      animation-iteration-count:1 !important;transition-duration:.01ms !important;
      scroll-behavior:auto !important}
  }

  /* ─── Разделы ──────────────────────────────────────────────────── */
  /* Каналы, сценарии, шаблоны и команда — полноценные страницы,
     а не вкладки в окне поверх чатов: в них живёт настройка продукта,
     и работать в модальном окне с этим неудобно. */
  #page{display:none;overflow-y:auto;min-width:0}
  #app:not([data-view="chats"]) #list,
  #app:not([data-view="chats"]) #thread,
  #app:not([data-view="chats"]) #card{display:none}
  #app:not([data-view="chats"]){grid-template-columns:84px minmax(0,1fr)}
  #app:not([data-view="chats"]) #page{display:block}
  /* Колонка уже прежней: строка длиной во весь экран читается плохо,
     а на широком мониторе содержимое расползалось по краям. */
  .pg{max-width:900px;margin:0 auto;padding:38px 28px 70px}
  /* Страницы-сетки — каналы, отчёты — живут во всю ширину: колонка в
     900 точек нужна тексту, а не плиткам, и на широком мониторе она
     оставляла справа пустое поле шириной в ещё одну страницу. */
  .pg.wide{max-width:1180px;padding:36px 48px 72px}
  @media(max-width:760px){.pg.wide{padding:20px 16px 50px}}
  .pg-head{display:flex;justify-content:space-between;align-items:flex-end;gap:16px;
    margin-bottom:22px;flex-wrap:wrap}
  /* Кнопка разделов и заголовок — одна строка. На широком экране
     кнопки нет, и обёртка ничего не меняет. */
  .pg-ttl{display:flex;align-items:flex-start;gap:8px;min-width:0}
  .pg-ttl .burg{margin-top:2px}
  .pg-head h2{margin:0;font-size:30px;font-weight:600;letter-spacing:-.028em;line-height:1.15;
    font-family:var(--font-display,var(--font))}
  /* Строка описания короче колонки: длинная строка читается хуже, а
     обрывок в две с половиной строки выглядел неряшливо. */
  .pg-head p{margin:8px 0 0;color:var(--t2);font-size:13.5px;max-width:52ch;line-height:1.6}
  .pg-sec{margin-top:30px}
  /* Подпись раздела, а не ещё один заголовок: капслок мелким кеглем
     отделяет разделы, не перебивая название страницы. */
  .pg-sec h3{margin:0 0 12px;font-size:12.5px;
    color:var(--t3);font-weight:600}
  .grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(310px,1fr));gap:14px}
  .tile{background:var(--panel);border:1px solid var(--line);border-radius:18px;padding:16px;
    backdrop-filter:var(--blur);-webkit-backdrop-filter:var(--blur);box-shadow:var(--shadow);
    display:flex;flex-direction:column;gap:10px;
    transition:box-shadow .2s ease,transform .12s cubic-bezier(.2,.8,.3,1),border-color .2s ease}
  .tile.click{cursor:pointer}
  .tile.click:hover{box-shadow:var(--lift);transform:translateY(-2px);border-color:var(--line2)}
  .tile .t1{display:flex;gap:11px;align-items:center;min-width:0}
  .tile .ttl{font-weight:600;font-size:14.5px;letter-spacing:-.015em;overflow:hidden;
    text-overflow:ellipsis;white-space:nowrap}
  .tile .sub{color:var(--t3);font-size:12px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .tile .acts{display:flex;gap:7px;margin-top:auto;padding-top:4px;flex-wrap:wrap}
  .tile .stat{display:flex;gap:18px;font-size:12px;color:var(--t2)}
  .tile .stat b{display:block;font-size:19px;font-weight:700;color:var(--t1);
    font-variant-numeric:tabular-nums;font-family:var(--font-display,var(--font))}
  .chico{width:38px;height:38px;border-radius:12px;flex:none;display:flex;align-items:center;
    justify-content:center;color:#fff;font-weight:700;font-size:12px}
  /* Метка канала — плоский цвет сети, а не её логотип и не градиент.
     Градиент в значке 18 точек виден как грязь, а рисовать чужой знак
     мы права не имеем: узнаётся цвет плюс простая иконка. */
  .chico.telegram_bot,.chico.telegram_user,
  .chico.telegram_business{background:#229ED9}
  .chico.instagram{background:#D6246E}
  .chico.messenger{background:#0866FF}
  .chico.whatsapp,.chico.whatsapp_cloud,
  .chico.whatsapp_user{background:#179A55}
  .chico.viber_business,.chico.viber_user{background:#7360F2}
  .chico.rozetka{background:#00A046}
  .chico.prom{background:#7B04DF}
  .chico.webchat{background:#14B8A6;font-size:9px}
  .chico.custom{background:#4B5563;font-size:10px}
  .chico.messenger_comments{background:#0866FF}
  .chico.instagram_comments{background:#D6246E}
  .chico.email{background:#64748B;font-size:15px}
  .chico svg{width:21px;height:21px;display:block}

  /* Тот же значок на аватарке в списке и в шапке диалога. Классы те же,
     что у плитки канала: цвет сети задан один раз и не разъедется. */
  /* Обёртке нужны собственные размеры и свой край: в строке списка она
     флекс-ребёнок и без этого растянулась бы на всю высоту строки —
     значок уехал бы вниз, к меткам, вместо угла аватарки. */
  /* Размер обёртки не задаётся здесь заново. Он стоял тут — 38 точек
     против 42 у самой аватарки, — и значок канала, который считает
     свой угол от обёртки, уезжал на четыре точки внутрь круга и
     ложился прямо на вторую букву инициалов. «ВК» читалось как «В».
     Обёртка обязана быть ровно по аватарке, какого бы та ни была
     размера: в карточке клиента она вдвое больше. */
  .avwrap{position:relative;flex:none;align-self:flex-start;line-height:0;
    display:inline-flex}
  .chico.sm{position:absolute;right:-3px;bottom:-3px;width:17px;height:17px;
    border-radius:50%;border:2px solid var(--panel);box-sizing:content-box}
  .chico.sm svg{width:11px;height:11px}
  .thead .avwrap .chico.sm{border-color:var(--panel)}
  /* Записи DNS: четыре колонки, значение переносится. На узком экране
     строка становится в столбик — копировать всё равно придётся руками. */
  .mlrec{display:flex;flex-direction:column;gap:6px}
  .mlrow{display:grid;grid-template-columns:70px 130px minmax(0,1fr) 80px;gap:8px;
    align-items:start;font-size:12px;padding:7px 9px;border:1px solid var(--line);
    border-radius:10px;background:var(--panel2)}
  .mlrow .t{font-weight:700}
  /* Цены тарифа: название и три валюты. Класс у строки свой, а не общий
     prow: тот же prow уже занят строками профиля, и одинаковое имя на
     две разные сетки означало, что профиль на телефоне складывался в
     колонку шириной в одно слово, а кнопки выезжали за экран. */
  .pricerow{display:grid;grid-template-columns:110px repeat(3,minmax(0,1fr));gap:8px;
    align-items:center;padding:6px 9px;border:1px solid var(--line);border-radius:10px;
    background:var(--panel2)}
  /* Строка тарифа кликабельна целиком: выбирают тариф, а не галочку.
     Имя не .plan: так уже называется полоска заполнения, и общее имя
     задавало строке её высоту в четыре пикселя. */
  .prow.tariff{cursor:pointer;border-radius:10px;padding-left:8px;padding-right:8px}
  .prow.tariff:hover{background:var(--hover)}
  .prow.tariff.on{background:var(--railOnBg)}
  .prow.tariff .pick{flex:none;width:22px;text-align:center;color:var(--accent);font-weight:700}
  .prow.tariff .pk .s{font-size:11px;color:var(--t3);font-weight:400;margin-top:2px}
  /* Стена оплаты. Поверх всего и со своей прокруткой: под ней живой
     кабинет, но работать в нём нельзя, и подглядывать в него незачем. */
  #wall{position:fixed;inset:0;z-index:90;background:var(--bg);overflow:auto;padding:40px 16px}
  .wallbox{max-width:640px;margin:0 auto}
  .wallbox h2{font-size:22px;margin:0 0 6px}
  .wallbox p{margin:0 0 16px;font-size:13.5px}
  .pricerow .t{font-weight:700;font-size:12.5px}
  .pricerow .t .s{font-weight:400;font-size:11px;color:var(--t3);margin-top:2px}
  .pricerow input{font-size:12.5px;padding:6px 8px}
  @media(max-width:700px){ .pricerow{grid-template-columns:1fr 1fr} }
  .mlrow code{font-size:11.5px;word-break:break-all;white-space:normal}
  @media (max-width:700px){ .mlrow{grid-template-columns:1fr} }
  /* Комментарий в ленте: под каким постом он написан и ушёл ли ответ
     в личные. Мелко и рядом с текстом — это пометка, а не сообщение. */
  .cmt{font-size:11px;opacity:.72;margin-bottom:4px}
  .cmt a{color:inherit;text-decoration:underline}

  /* ── Графики ──────────────────────────────────────────────────
     Тонкие метки, скруглённый верх столбца, зазор в два пиксела между
     соседними, приглушённая сетка. Подпись значений — не на каждом
     столбце, а в подсказке: числа на каждом пикселе читать невозможно. */
  .viz{position:relative;padding-top:6px}
  .vbars{display:flex;align-items:flex-end;gap:5px;height:172px;position:relative;z-index:1}
  .vday{flex:1;display:flex;flex-direction:column;align-items:center;gap:5px;min-width:0;cursor:default}
  .vcol{display:flex;align-items:flex-end;gap:2px;height:150px;width:100%;justify-content:center}
  .vcol i{width:9px;max-width:42%;border-radius:4px 4px 0 0;display:block;min-height:2px;
    transition:opacity .12s ease}
  .vcol i.a{background:var(--viz1)}
  .vcol i.b{background:var(--viz2)}
  .vday:hover .vcol i{opacity:.7}
  .vday span{font-size:10px;color:var(--t3);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;
    max-width:100%}
  .vgrid{position:absolute;left:0;right:0;top:6px;bottom:22px;z-index:0}
  .vgrid u{position:absolute;left:0;right:0;border-top:1px solid var(--line);opacity:.7}
  .vgrid u b{position:absolute;left:0;top:-8px;font-size:10px;color:var(--t3);font-weight:400;
    background:transparent}
  .vlegend{display:flex;flex-wrap:wrap;gap:16px;font-size:12px;color:var(--t2);margin-top:10px}
  .vlegend i{width:10px;height:10px;border-radius:3px;display:inline-block;margin-right:6px;
    vertical-align:-1px}
  /* Распределение: ряд подписан словами, а число стоит рядом со
     столбцом — без него длину пришлось бы измерять глазом. */
  .vrow{display:grid;grid-template-columns:132px minmax(0,1fr) 52px;gap:10px;align-items:center;
    font-size:12.5px;margin-top:7px;color:var(--t2)}
  .vrow .f{height:10px;border-radius:5px;background:var(--panel2);overflow:hidden}
  .vrow .f i{display:block;height:100%;border-radius:5px;background:var(--viz1);min-width:2px}
  .vrow .n{text-align:right;color:var(--t1);font-weight:600;font-variant-numeric:tabular-nums}
  /* Тепловая карта: один тон, от светлого к тёмному. Радуги здесь быть
     не может — величина одна, и цвет обязан читаться как «больше». */
  .vheat{display:grid;grid-template-columns:36px repeat(24,minmax(0,1fr));gap:2px;align-items:center}
  .vheat .h{font-size:10px;color:var(--t3)}
  .vheat .c{height:15px;border-radius:3px;background:var(--heat0)}
  .vheat .c.s1{background:var(--heat1)} .vheat .c.s2{background:var(--heat2)}
  .vheat .c.s3{background:var(--heat3)} .vheat .c.s4{background:var(--heat4)}
  .vheat .c.s5{background:var(--heat5)}
  .vscale{display:flex;align-items:center;gap:4px;font-size:11px;color:var(--t3);margin-top:10px}
  .vscale i{width:22px;height:10px;border-radius:3px;display:inline-block}
  .vtip{position:fixed;z-index:400;pointer-events:none;background:var(--solid);
    border:1px solid var(--line2);border-radius:9px;padding:7px 10px;font-size:12px;color:var(--t1);
    box-shadow:var(--lift);white-space:pre-line;max-width:260px}
  /* Полоса «вы под клиентом». Висит поверх всего и не двигает вёрстку:
     забыть, от чьего имени пишешь, — самая дорогая ошибка в этой панели. */
  #impbar{position:fixed;left:50%;transform:translateX(-50%);bottom:14px;z-index:300;
    display:flex;align-items:center;gap:10px;padding:8px 14px;border-radius:999px;
    background:var(--crit);color:#fff;font-size:12.5px;font-weight:600;
    box-shadow:0 8px 24px rgba(0,0,0,.25)}
  #impbar button{background:rgba(255,255,255,.18);color:#fff;border:0}
  /* Выбор страниц Facebook: галочки рядом с подписью, а не во всю
     ширину. Общее правило input{width:100%} растягивает их и уносит
     текст на строку ниже — здесь оно не к месту. */
  #metaBody label{display:inline-flex;align-items:center;gap:5px;white-space:nowrap}
  #metaBody input[type=checkbox]{width:16px;height:16px;flex:none;margin:0}
  /* Выбор ответственного стоит среди кнопок шапки чата и не должен
     выглядеть чужеродно: тот же рост, та же сдержанность. */
  /* Расписание: семь одинаковых строк, и главное в них — чтобы день,
     выключенный или круглосуточный, было видно сразу, без вчитывания. */
  .whdays{display:flex;flex-direction:column;gap:6px;margin:10px 0}
  .whrow{display:flex;align-items:center;gap:10px;flex-wrap:wrap}
  .whrow .ntev{min-width:130px}
  .whrow input[type=time]{max-width:120px}
  .whrow input[type=time]:disabled{opacity:.45}
  .asel{max-width:170px;padding:5px 8px;font-size:12.5px;border-radius:8px;
    background:var(--panel);border:1px solid var(--line);color:var(--t1)}
  /* Окно с ключами своего канала. Отдельное, а не общая модалка: здесь
     три длинные строки, которые человек будет выделять и копировать, и
     им нужна ширина, а не аккуратность. */
  .cuwrap{position:fixed;inset:0;z-index:70;display:flex;align-items:center;
    justify-content:center;padding:20px;background:rgba(11,16,34,.5)}
  .cubox{background:var(--panel);border:1px solid var(--line);border-radius:18px;
    box-shadow:var(--lift);padding:20px;max-width:620px;width:100%;
    max-height:86vh;overflow-y:auto}
  .cubox h3{margin:0 0 4px}
  .cubox .lbl{margin-top:12px;width:auto}
  /* Настройки виджета и его превью стоят рядом: подобрать цвет, глядя
     только на поле выбора цвета, нельзя. На узком экране превью уходит
     вниз — иначе не останется места ни тому, ни другому. */
  .tmlist{display:flex;flex-direction:column;gap:2px;margin-top:10px}
  .tmrow{display:flex;align-items:center;gap:10px;padding:7px 8px;border-radius:8px;
    cursor:pointer;font-size:13.5px}
  .tmrow:hover{background:var(--hover)}
  .tmrow input{width:auto;margin:0}
  .tmrole{color:var(--t3);font-size:12px}
  .tmnote{color:var(--t3);font-size:12px;margin-left:auto}
  .wcedit{display:grid;grid-template-columns:minmax(0,1fr) 300px;gap:14px;align-items:start}
  @media(max-width:900px){.wcedit{grid-template-columns:minmax(0,1fr)}}
  .wcprev{display:flex;flex-direction:column;gap:8px}
  .wcphone{border:1px solid var(--line);border-radius:18px;overflow:hidden;background:var(--panel);
    height:420px;box-shadow:var(--shadow)}
  .wcphone iframe{width:100%;height:100%;border:0;display:block}
  /* Показ самой кнопки: цвет и способ появления иначе подбираются
     вслепую — на чужом сайте, куда ещё надо доехать. */
  .wcdemo{border:1px solid var(--line);border-radius:14px;background:var(--panel2);
    height:110px;display:flex;align-items:center;justify-content:center;position:relative}
  .wcbtn{width:56px;height:56px;border:0;border-radius:50%;cursor:pointer;padding:0;
    display:flex;align-items:center;justify-content:center;color:#fff;
    box-shadow:0 10px 30px rgba(11,16,34,.28)}
  .wcbtn.left{margin-right:auto;margin-left:16px}
  .wcbtn.right{margin-left:auto;margin-right:16px}
  .wcbtn.fade{animation:wcfade .35s ease}
  .wcbtn.slide{animation:wcslide .35s ease}
  .wcbtn.pulse{animation:wcpulse 1.8s ease-out 3}
  @keyframes wcfade{from{opacity:0}to{opacity:1}}
  @keyframes wcslide{from{opacity:0;transform:translateY(24px)}to{opacity:1;transform:none}}
  @keyframes wcpulse{0%{box-shadow:0 0 0 0 rgba(47,107,255,.5)}
    70%{box-shadow:0 0 0 18px rgba(47,107,255,0)}100%{box-shadow:0 0 0 0 rgba(47,107,255,0)}}
  .wclogo{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
  .wclogo img{width:40px;height:40px;border-radius:10px;object-fit:contain;
    background:var(--panel2);border:1px solid var(--line);padding:3px}
  .snip{background:var(--panel2);border:1px solid var(--line);border-radius:10px;padding:10px 12px;
    font:12px/1.5 ui-monospace,Menlo,monospace;white-space:pre-wrap;word-break:break-all;margin:10px 0 0}
  .ntevs{display:flex;flex-wrap:wrap;gap:6px 14px;margin:2px 0 4px}
  /* Строка про каналы отделена от событий чертой: это вторая
     подписка, а не продолжение первой. */
  .ntch-h{margin-top:9px;padding-top:9px;border-top:1px solid var(--line);
    font-size:12.5px;color:var(--t2)}
  .ntev{display:flex;align-items:center;gap:6px;font-size:12.5px;color:var(--t2);cursor:pointer}
  .ntev input{width:auto;margin:0}
  .chico.soon{background:var(--panel2);color:var(--t3)}
  .pill{font-size:11px;font-weight:600;padding:3px 0;
    background:transparent;color:var(--t3);white-space:nowrap}
  .pill.ok,.pill.good{background:transparent;color:var(--good);padding:3px 0}
  .pill.warn{background:var(--warn-bg);color:var(--warn);padding:3px 9px;border-radius:999px}
  .pill.crit{background:var(--crit-bg);color:var(--crit);padding:3px 9px;border-radius:999px}
  .back-link{background:transparent;border:0;color:var(--t3);font-weight:600;font-size:12.5px;
    padding:0;box-shadow:none;margin-bottom:10px}
  .back-link:hover{background:transparent;color:var(--t1);box-shadow:none}
  @media(max-width:760px){
    .pg{padding:20px 16px 50px}
  }

  /* ─── Телефон ───────────────────────────────────────────────────
     Не «адаптив ради адаптива»: на 390 точках ширины поле ответа в
     одной строке с четырьмя кнопками сжимается до сотни пикселей —
     человек не видит, что печатает. Поэтому на телефоне поле стоит
     отдельной строкой во всю ширину, а кнопки уходят под него.

     Шапка переписки там же переносится: имя клиента и кнопки не
     помещаются в одну строку, и до этого имя просто пропадало —
     сжималось до нуля, потому что кнопки не сжимаются. */
  @media(max-width:820px){
    /* ── Одна колонка ────────────────────────────────────────────
       Ширину сетки задают четыре правила: основное, no-card, раздел
       «Сценарії» и общее для всех разделов, кроме чатов. Три из них
       весят больше простого селектора по идентификатору — класс и
       признак тяжелее, — а четвёртое лежит в файле дальше, чем
       описание выдвижного рейла. Поэтому правило стоит именно здесь,
       в самом конце, и перечисляет их все.

       Пока их не перебили, на «Грошах», «Власнику» и «Інтеграціях»
       страница попадала в колонку шириной с прежний рейл — семьдесят
       шесть точек на весь экран, остальное пустое. Рейла там давно
       нет, а колонка под него осталась. */
    #app,#app.no-card,#app[data-view],#app:not([data-view="chats"]){
      grid-template-columns:minmax(0,1fr)}

    /* Страница на телефоне не прокручивается: прокручиваются ленты
       внутри неё. Без этого Safari, показывая поле ввода, уводит весь
       документ вверх — и поле уезжает под клавиатуру вместе с ним. */
    html,body{height:100%;overflow:hidden;overscroll-behavior:none}
    /* Ничто не ездит вбок. Экран уводило вправо-влево движение пальца
       по любой полосе, которая прокручивается горизонтально: шапка
       диалога, срезы, фильтры. Прокрутка внутри полосы остаётся,
       наружу она больше не передаётся, а сама страница вбок не
       двигается вовсе. */
    html,body{overflow-x:hidden;overscroll-behavior-x:none;touch-action:pan-y}
    /* Строка сетки обязана считаться от высоты окна, а не от
       содержимого: иначе переписка «выталкивает» поле ответа за
       нижний край, и высота, выставленная под клавиатуру, ничего не
       меняет — поле просто оказывается за пределами экрана. */
    #app{position:fixed;top:0;left:0;width:100%;
      grid-template-rows:minmax(0,1fr);overflow:hidden;
      /* Безопасные зоны телефона: сверху полоса статуса и «остров»,
         снизу — черта жеста. В браузере они нулевые, в приложении на
         домашнем экране — нет, и без этого отступа логотип оказывался
         под «островом». */
      padding-top:env(safe-area-inset-top);box-sizing:border-box;max-width:100%}
    #convs,#page,#bots{padding-bottom:env(safe-area-inset-bottom)}
    /* Лента вбок не прокручивается вовсе: всё, что шире экрана, —
       это картинка или длинная ссылка, и её место в пределах пузыря,
       а не за краем. */
    #msgs{overflow-x:hidden;overscroll-behavior:contain}
    /* «Відповісти» и «Реакція» стояли сбоку от пузыря и выходили за
       край экрана на девятнадцать точек в обе стороны — это и был тот
       самый ход ленты вправо-влево.

       Наведения пальцем не бывает, поэтому кнопки открываются
       касанием самого сообщения и закрываются повторным — как
       долгое нажатие в мессенджере, только без ожидания. Показывать
       их у всех сразу нельзя: под каждой репликой стояло бы
       «Відповісти», и лента превращалась в столбик одинаковых
       кнопок, среди которых не видно переписки. */
    .mtools{position:static;margin:3px 0 0;flex-wrap:wrap;display:none}
    .mwrap.act .mtools{display:flex;opacity:1}
    .mwrap.out .mtools{margin-right:0;justify-content:flex-end}
    .mwrap.in .mtools{margin-left:0}
    /* Отступ сверху: первое сообщение упиралось в размытую полосу
       шапки и читалось наполовину сквозь неё. */
    #msgs{padding:20px 12px 12px}
    .mwrap{max-width:86%}
    /* Все полосы, которые ездят вбок, держат движение в себе. */
    .seg,.filters,.setnav,.rptabs{overscroll-behavior-x:contain}
    /* Подсказка о сочетании клавиш на телефоне — обещание того, чего
       там нет: клавиатуры с Ctrl. Место в строке поиска она занимала
       настоящее. */
    .kbd{display:none}
    /* Автоувеличение при фокусе. Safari приближает экран, когда поле
       мельче шестнадцати точек, и обратно уже не отдаляет — человек
       остаётся с куском интерфейса. Касается любого поля, а не только
       поля ответа: поиск по чатам и настройки те же шестнадцать. */
    input,textarea,select{font-size:16px}
    /* Вход — исключение: с открытой клавиатурой форма выше экрана,
       и закреплённая страница спрятала бы поле ввода кода. */
    #gate{height:100dvh;overflow-y:auto;align-items:flex-start;padding-top:8vh}

    /* В выехавшем рейле подпись идёт строкой справа от значка:
       ширина есть, а столбик из восьми переносов по два слова
       читался хуже обычного списка. */
    #app .rbtn{width:auto;flex-direction:row;justify-content:flex-start;gap:12px;
      font-size:14px;font-weight:500;padding:11px 12px;border-radius:10px;
      white-space:nowrap;line-height:1.2;min-height:44px}
    #app .rbtn svg{width:20px;height:20px}
    #app .rbtn .cnt{position:static;margin-left:auto}
    #app .rmini{width:44px;padding:0;justify-content:center}

    /* ── Шапка переписки ──────────────────────────────────────────
       Раньше здесь стояла высота в 72 точки, а содержимое переносом
       занимало 101: двадцать девять точек шапки лежали поверх ленты,
       и время первого сообщения печаталось прямо по имени клиента.
       Высота теперь считается по содержимому.

       Две строки вместо трёх: «назад», имя и канал — первая, кнопки
       и списки — вторая. Имя стоит рядом со стрелкой, как в любом
       мессенджере, а не под кнопками. */
    .thead{height:auto;min-height:0;flex-wrap:wrap;row-gap:7px;padding:9px 10px;
      align-items:center}
    .thead .back{order:1;flex:none}
    .thead .who{order:2;flex:1 1 0;min-width:0}
    .thead .nm{font-size:15px}
    /* Канал и номер — одной строкой с многоточием. Перенос забирал у
       ленты ещё строку, а номер целиком тут никому не нужен: он есть
       в карточке. */
    .thead .sub{font-size:11.5px;display:flex;white-space:nowrap}
    .thead .sub>span{overflow:hidden;text-overflow:ellipsis}
    /* Действия прокручиваются вбок, а не переносятся: перенос забирал
       у переписки третью строку. Прокрутка не передаётся наружу —
       иначе движение пальца по этой полосе уводило вбок весь экран. */
    .thead .acts{order:3;flex:1 1 100%;min-width:0;justify-content:flex-start;
      overflow-x:auto;overflow-y:hidden;scrollbar-width:none;
      overscroll-behavior-x:contain;-webkit-overflow-scrolling:touch}
    .thead .acts::-webkit-scrollbar{display:none}
    .thead .acts button.mini,.thead .acts .asel{height:34px;font-size:12.5px}
    /* Пять действий в строку на 390 точках не встают, и «Взяти собі»
       уезжала за край. Снаружи остались два: взять диалог себе и
       поставить статус. Остальное — ответственный, бот, закрытие —
       под «…» списком, где у каждого есть подпись и ширина. */
    .thead{position:relative}
    .thead .amore{display:none;position:absolute;right:10px;top:100%;z-index:60;
      flex-direction:column;align-items:stretch;gap:6px;
      min-width:min(232px,calc(100vw - 32px));padding:8px;
      background:var(--solid);border:1px solid var(--line);border-radius:12px;
      box-shadow:var(--lift2)}
    .thead.more-on .amore{display:flex}
    .thead .amore .asel,.thead .amore button.mini{width:100%;min-width:0;height:38px}
    .thead .amore button.mini{justify-content:flex-start}
    /* В списке у галочки появляется имя: значок узнаётся среди
       соседей по строке, а в столбце из трёх строк безымянный
       квадрат не читается ничем. */
    .thead .amore .iq{width:100%;gap:8px}
    .thead .amore .iq span{display:inline}
    .thead .acts button.amorebtn{display:inline-flex;flex:none}
    /* Списки в этой строке ужимались до одной стрелки, и «відповідальний»
       с «статусом» становились двумя одинаковыми уголками. Раз строка
       всё равно прокручивается, пусть лучше она будет длиннее. */
    .thead .acts .asel{flex:none;min-width:128px}

    /* ── Поле ответа ──────────────────────────────────────────────
       Занимало 219 точек из 844 — четверть экрана под кнопки, пока
       переписке, ради которой сюда пришли, оставалось чуть больше
       половины. Три шаблона ушли: на телефоне их вызывают косой
       чертой прямо в тексте, а кнопка «Шаблони» в нижнем ряду
       открывает весь список. Предложение ШІ осталось — это не
       ярлык, а работа, которую иначе руками не сделать. */
    /* ── Подбородок ──────────────────────────────────────────────
       Под карточкой поля оставалась пустая полоса: сначала отступ
       самого поля, потом безопасная зона под чертой жеста, потом
       скруглённый край карточки — и всё это ниже последней кнопки.
       На домашнем экране набегало под семьдесят точек серого ни для
       чего.

       Поле стало полосой во всю ширину, как в любом мессенджере:
       отступов вокруг нет, нижние углы не скруглены, а безопасная
       зона ушла внутрь — под нижний ряд кнопок. Черта жеста лежит
       теперь на самой полосе, а не на пустоте под ней. */
    .composer{padding:0}
    .composer .cbox{border-radius:0;border-left:0;border-right:0;border-bottom:0;
      box-shadow:none}
    .composer .cchips .cchip:not(.ai){display:none}
    .composer .row{flex-wrap:wrap;gap:6px}
    .composer .row textarea{order:-1;flex:1 1 100%;width:100%}
    .composer .row #send{margin-left:auto}
    /* 16 пикселей — не про вкус. При меньшем размере Safari на iOS
       увеличивает страницу при фокусе в поле, и вёрстка разъезжается
       уже необратимо: обратно он её не уменьшает. */
    /* Наведение и фокус перечислены не для красоты: основное правило
       задаёт высоту тремя селекторами сразу, и один из них сильнее
       простого. Оставь его без пары — и поле, стоило коснуться его
       пальцем, вырастало обратно до прежней высоты. */
    .composer textarea,.composer textarea:hover,.composer textarea:focus,
    .composer input{font-size:16px}
    .composer textarea,.composer textarea:hover,.composer textarea:focus{
      min-height:42px;max-height:26vh}
    /* Подбородок: между нижним рядом кнопок и краем экрана лежало
       двадцать шесть точек пустоты, и поле выглядело приподнятым
       над краем без причины. */
    .composer .cchips{padding:8px 12px 0}
    /* Нижний ряд не переносится и не обрезается. «Надіслати» уезжала
       за правый край: пять кнопок и подпись «Нотатка для команди» в
       390 точек не встают. Подпись у заметки на телефоне прячется —
       перо рядом с четырьмя такими же значками узнаётся, а место она
       занимала больше, чем главная кнопка. */
    .composer .crow{padding:0 10px calc(6px + env(safe-area-inset-bottom));
      flex-wrap:nowrap;gap:0}
    .composer .cnote{padding:0 8px}
    .composer .cnote span{display:none}
    .composer .cnote.on span{display:inline}
    .composer .csend{flex:none}

    /* Список шаблонов занимал треть экрана и почти весь был пустым. */
    .tplbox{max-height:152px}
    .tplbox .qr{padding:7px 10px;font-size:13px}
    .tplbox .qr .x{margin-top:1px;font-size:12px}
    .emobox{max-height:34vh}

    /* 30 точек заголовка на телефоне съедают четверть экрана. */
    .pg{padding:18px 16px 60px}
    .pg-head{margin-bottom:16px}
    .pg-head h2{font-size:23px}
    .pg-head p{font-size:13px}

    /* Ровно две в ряд. Ширины страницы не хватает на две по порогу, и
       витрина вытягивалась в столбик — тот самый длинный список, от
       которого уходили. */
    .tiles{grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}
    .tile{padding:13px}
    .tile .chico{width:38px;height:38px}

  }

  /* Переключатель страниц настроек. Подчёркивание, а не кнопки:
     это навигация внутри раздела, и спорить с заголовком страницы ей
     незачем. На телефоне прокручивается вбок — четыре слова в 390
     точек не помещаются, а перенос забрал бы вторую строку. */
  .setnav{display:flex;gap:18px;margin-bottom:14px;border-bottom:1px solid var(--line);
    overflow-x:auto;scrollbar-width:none}
  .setnav::-webkit-scrollbar{display:none}
  .snav{background:transparent;border:0;border-bottom:2px solid transparent;box-shadow:none;
    color:var(--t3);font-size:13px;font-weight:600;padding:0 0 10px;border-radius:0;
    white-space:nowrap;flex:none;letter-spacing:-.008em;
    transition:color var(--quick) ease,border-color var(--quick) ease}
  .snav:hover{background:transparent;color:var(--t1);border-color:var(--line2)}
  .snav:active{transform:none}
  .snav.on{color:var(--t1);border-color:var(--accent)}

  /* ── Кнопка поддержки ───────────────────────────────────────────
     Круглая кнопка в углу — та же, что наш виджет ставит на сайтах
     клиентов. Она узнаётся без подписи: человек видел её на сотне
     чужих сайтов и знает, что под ней живой человек.

     В разделе переписки на телефоне её нет: там внизу поле ответа,
     и кнопка легла бы прямо на него. */
  #supBtn{position:fixed;right:18px;bottom:18px;width:50px;height:50px;border-radius:50%;
    background:var(--accent);color:var(--on-accent);border:0;padding:0;z-index:94;
    display:flex;align-items:center;justify-content:center;cursor:pointer;
    box-shadow:var(--sheen),0 12px 28px -10px var(--glow);
    transition:transform var(--quick) var(--ease),background-color var(--quick) ease}
  #supBtn svg{width:23px;height:23px;stroke:currentColor;fill:none;stroke-width:1.7;
    stroke-linecap:round;stroke-linejoin:round}
  #supBtn:hover{background:var(--accent-h);transform:translateY(-2px)}
  #supBtn:active{transform:translateY(0)}
  #supBtn.off{display:none}
  #supBtn .cnt{position:absolute;top:-2px;right:-2px;min-width:18px;height:18px;
    border-radius:9px;background:var(--crit);color:#fff;font-size:10px;font-weight:700;
    display:flex;align-items:center;justify-content:center;padding:0 5px;
    box-shadow:0 0 0 2px var(--bg)}

  /* ── Поддержка ──────────────────────────────────────────────────
     Переписка с нами живёт поверх кабинета, а не отдельной страницей:
     вопрос возникает в тот момент, когда человек на что-то смотрит, и
     уводить его с этого места означает потерять и вопрос, и место. */
  #sup{position:fixed;right:18px;bottom:18px;width:368px;height:min(560px,78vh);
    z-index:96;display:none;flex-direction:column;overflow:hidden;
    background:var(--glass);border:1px solid var(--glass-line);border-radius:var(--r4);
    -webkit-backdrop-filter:var(--blur);backdrop-filter:var(--blur);
    box-shadow:var(--sheen),var(--lift2);
    animation:pop var(--calm) var(--ease)}
  #sup.on{display:flex}
  @media(prefers-reduced-motion:reduce){#sup{animation:none}}
  #sup .sh{display:flex;align-items:center;gap:9px;padding:12px 12px 12px 14px;
    border-bottom:1px solid var(--line);flex:none}
  #sup .sh b{font-size:13.5px;letter-spacing:-.012em}
  #sup .sh .s{font-size:11.5px;color:var(--t3);display:block;font-weight:400}
  /* Крестик размером с палец: 12 точек символа — это цель, в которую
     на телефоне не попадают, и окно кажется незакрываемым. */
  /* Закрытие подписано словом, а не крестиком в двенадцать точек:
     в крестик на телефоне не попадают, и окно кажется незакрываемым. */
  #sup .sh .x{margin-left:auto;flex:none;min-height:36px}
  #sup .sb{flex:1;overflow-y:auto;padding:12px 14px;display:flex;flex-direction:column;gap:7px}
  /* Свои сообщения справа, наши слева — так же, как в самой скриньке:
     человек уже знает эту раскладку, ей незачем быть другой. */
  #sup .sm{max-width:82%;padding:8px 11px;border-radius:var(--r2);font-size:13px;
    line-height:1.5;white-space:pre-wrap;word-wrap:break-word}
  #sup .sm.mine{align-self:flex-end;background:var(--accent);color:var(--on-accent);
    border-bottom-right-radius:4px}
  #sup .sm.them{align-self:flex-start;background:var(--solid);border:1px solid var(--line);
    border-bottom-left-radius:4px}
  #sup .sm .t{display:block;font-size:10.5px;opacity:.65;margin-top:3px}
  #sup .sf{flex:none;border-top:1px solid var(--line);padding:10px 12px;display:flex;gap:7px;
    align-items:flex-end}
  #sup .sf textarea{min-height:40px;max-height:120px}

  /* Телефон. Правила идут после основных намеренно: при одинаковой
     силе побеждает то, что ниже, и стоявшие выше они не применялись
     вовсе — окно оставалось шириной в 368 точек на экране в 390,
     и крестик наполовину уезжал за правый край.

     Рейл остаётся на виду: это второй выход, тем же значком, которым
     открыли. Верхний отступ — полоса статуса: в приложении с
     домашнего экрана она накрывает первые сорок точек, и крестик
     оказывался физически под часами. Закрыть окно было нечем, только
     перезапустить приложение.

     16 точек в поле ввода — по той же причине, что и в поле ответа:
     при меньшем размере Safari увеличивает страницу при фокусе и
     обратно её не уменьшает. */
  @media(max-width:820px){
    /* Поле ответа занимает низ экрана — кнопке там не место. Знак
       соседства, а не вложенности: кнопка лежит рядом с кабинетом, а
       не внутри него. */
    #app.thread-open ~ #supBtn{display:none}
    #sup{left:0;right:0;top:0;bottom:0;width:auto;height:auto;border-radius:0;
      padding-top:env(safe-area-inset-top)}
    #sup .sf{padding-bottom:calc(10px + env(safe-area-inset-bottom))}
    #sup .sf textarea{font-size:16px}
  }
  /* ═══ Плитки на полотне ═══════════════════════════════════════════
     Третий проход оформления. Стоит последним по той же причине, что
     и предыдущие: при равной силе побеждает нижнее правило.

     Что меняется. Колонки больше не делят один лист линиями: список,
     переписка и карточка клиента — три отдельные белые панели на
     тёплом холсте, с зазором и крупным скруглением. Строка списка —
     мягкая плашка, а не строка таблицы. Входящее сообщение серое на
     белом, своё — чёрное, в тёмной теме оттенок акцента. Всё, на что
     нажимают, круглое: кнопка — пилюля, значок — круг.

     Раскладка панелей задана только для широкого экрана: на телефоне
     кабинет занимает экран целиком, и скруглять там нечего. */

  /* Заголовки разделов набраны заголовочным шрифтом. Поджатие меньше,
     чем было у Onest: у Unbounded буквы широкие и стоят плотно сами. */
  .lhead b,.pg-head h2,#bots h2,#gate h1,#nSheet .nhead b{font-family:var(--font-display);
    font-weight:600;letter-spacing:-.03em}
  .lhead b{font-size:19px}
  .pg-head h2{font-size:clamp(22px,2.5vw,29px)}

  /* Кнопки и поля. Кнопка — пилюля без тени, на нажатие чуть
     сжимается и возвращается пружиной. Поле в фокусе обводится
     чернилами, а не цветом: цвет в этом кабинете занят смыслом. */
  button{border-radius:var(--rf);box-shadow:none;
    transition:background-color .16s ease,border-color .16s ease,color .16s ease,
      transform .45s var(--spring),opacity .16s ease}
  button:hover{box-shadow:none}
  button:active{transform:scale(.96)}
  .mini{border-radius:var(--rf)}
  textarea,input,select{border-radius:14px}
  textarea:focus,input:focus,select:focus{border-color:var(--t1);box-shadow:0 0 0 1px var(--t1)}
  @media(prefers-reduced-motion:reduce){button{transition:none}}

  /* Вход. Знак чёрный, как и в панели разделов. Шаг входа — не
     карточка в карточке: рамку ему давало общее правило .step,
     написанное для шагов сценария. */
  #gate .mark svg path{fill:var(--t1)}
  #gate .step{background:none;border:0;border-radius:0;overflow:visible}
  #gate input{border-radius:16px}
  #gate button{border-radius:var(--rf)}

  /* Панель разделов. Знак — чёрный скруглённый квадрат: раньше он был
     белым под тёмную колонку и на светлой пропадал. */
  #rail{border-right:0}
  #rail .logo{width:42px;height:42px;border-radius:14px;background:var(--accent);margin-bottom:14px}
  #rail .logo svg{width:22px;height:22px}
  #rail .logo svg path{fill:var(--on-accent)}
  .rbtn{width:62px;border-radius:16px;
    transition:background-color .25s ease,color .25s ease,transform .5s var(--spring)}
  .rbtn svg{transition:transform .6s var(--spring)}
  .rbtn:hover{background:transparent;color:var(--t1)}
  .rbtn.on{box-shadow:var(--lift)}
  .rbtn.on svg{transform:scale(1.08)}
  .rbtn .cnt{color:#2A0E02}

  /* Шапка списка: поиск и переключатель — пилюли, значки — круги. */
  .lsearch{border-radius:var(--rf);padding:0 14px}
  .lsearch:focus-within{border-color:transparent;box-shadow:0 0 0 2px var(--t1)}
  .seg{border-radius:var(--rf);padding:4px}
  .seg button{border-radius:var(--rf)}
  .seg button.on{box-shadow:var(--shadow)}
  .seg button.on .n{color:var(--t3)}
  .iq{border-radius:50%;border-color:transparent;background:var(--panel2)}
  .fbtn{border-radius:var(--rf)}

  /* Очередь. Счётчик ожидающих рядом с заголовком, две группы в
     списке и таймер в строке вместо времени последнего сообщения:
     оператору важно не «когда написали», а «сколько уже ждут». */
  .lhead .top{justify-content:flex-start}
  .lhead .lacts{margin-left:auto}
  .wchip{font-size:12.5px;font-weight:600;padding:5px 11px;border-radius:var(--rf);
    background:var(--panel2);white-space:nowrap;margin-left:10px;flex:none}
  .qgrp{padding:14px 20px 6px;font-size:12.5px;font-weight:600;color:var(--t2);
    display:flex;gap:8px}
  .qgrp span{color:var(--t3);font-variant-numeric:tabular-nums}
  .wt{min-width:4.2em;text-align:center;font-size:12.5px;font-weight:600;padding:4px 10px;
    border-radius:var(--rf);background:var(--panel2);white-space:nowrap;flex:none;
    font-variant-numeric:tabular-nums;transition:background-color .4s ease,color .4s ease}
  /* На выбранной строке заливка та же, что у плашек: без этого время
     и метки в ней теряли фон и читались как голый текст. */
  .conv.on .wt,.conv.on .chip:not(.st){background:var(--panel)}
  .wt.hot,.conv.on .wt.hot{background:var(--attention);color:#2A0E02}
  /* Точка перед именем: ждёт, и разговор ещё никто не открывал. */
  .conv.waiting.unread .nm::before{content:"";display:inline-block;width:9px;height:9px;
    border-radius:50%;background:var(--attention);margin-right:7px;vertical-align:1px}
  .wl{align-self:stretch;display:flex;align-items:center;gap:10px;font-size:12.5px;
    font-weight:600;color:var(--attention);padding:8px 0 2px}
  .wl::before,.wl::after{content:"";flex:1;height:1px;
    background:color-mix(in srgb,var(--attention) 40%,transparent)}
  .wl .wt,.wl .wt.hot{background:none;color:inherit;padding:0;min-width:0}
  .wl i{font-style:normal;font-weight:500;color:var(--t3)}

  /* Строка списка. Разделительной линии нет: строки отделяет воздух,
     а выбранную — заливка. Полоса слева у выбранной была третьим
     признаком одного и того же. */
  .conv{border-bottom:0;border-radius:18px;margin:0 8px;padding:11px 12px}
  .conv.on{background:var(--selected);box-shadow:none}

  /* Шапка переписки. */
  .thead .acts button.mini,.thead .acts .asel{border-radius:var(--rf)}
  .thead .acts .iq{border-radius:50%}

  /* Сообщения. Лента белая, входящее на ней серое: серое на сером
     холсте читалось бы как пятно, а не как реплика. */
  #thread{background:var(--panel)}
  .m{border-radius:20px}
  .m.in{background:var(--panel2);border:0}
  .m.out,.m.bot{background:var(--mine);color:var(--on-mine)}
  .m.out .meta,.m.bot .meta{color:color-mix(in srgb,var(--on-mine) 64%,transparent)}

  /* Поле ответа — серая плашка внутри белой панели. Тень и линия над
     ним больше не нужны: над белым оно и так отдельный предмет. */
  .composer{background:transparent;border-top:0}
  .cbox{background:var(--panel2);border-color:transparent;border-radius:24px;box-shadow:none}
  .cchip{background:var(--solid);border-radius:var(--rf)}
  .cchip:hover{background:var(--solid)}
  .csend{border-radius:var(--rf)}

  /* Переключатель: включено — это лаймовый градиент, тот же, что у
     «готово». Чёрный переключатель читался как выключенный. */
  .sw:checked{background:var(--grad)}

  /* Карточка клиента: разделы — серые плашки, а не полосы, отбитые
     линиями. Подписи разделов обычным регистром: заглавные с
     разрядкой кричали громче самих данных. */
  #card .chead{border-bottom:0;padding:22px 18px 12px}
  #card .sec{border-bottom:0;margin:0 12px 10px;padding:14px;background:var(--panel2);
    border-radius:18px;gap:10px}
  #card .sec:last-child{padding-bottom:14px;margin-bottom:14px}
  #card .sh{letter-spacing:0;text-transform:none;font-size:12.5px;font-weight:600;color:var(--t2)}

  @media(min-width:821px){
    /* Крупнее. Прежний кегль подбирался под плотную таблицу; панели с
       воздухом между ними при том же кегле выглядели полупустыми.
       Ширина колонок задана там же, где и раньше, в начале файла:
       правило для телефона обязано стоять после всех, кто задаёт
       колонки, и второе место с колонками его бы обогнало. */
    body{font-size:14px}
    #rail .logo{width:44px;height:44px;border-radius:15px}
    .rbtn{width:68px;padding:9px 0 7px;font-size:11px;gap:4px}
    .rbtn svg{width:21px;height:21px}
    .lhead b{font-size:20px}
    .lsearch{height:44px}
    .lsearch input,.lsearch input:hover,.lsearch input:focus{height:42px;font-size:15px}
    .seg button{height:36px;font-size:13.5px}
    .conv .nm{font-size:15px}
    .conv .pv{font-size:13.5px}
    .m{font-size:15px}
    .thead .nm{font-size:16.5px}
    .composer textarea,.composer textarea:hover,.composer textarea:focus{font-size:15px}
    #app{gap:10px;padding:10px 10px 10px 0;background:var(--bg)}
    #list,#thread,#card{border:0;border-radius:var(--r5);background:var(--panel);
      box-shadow:var(--lift)}
    #list,#thread{overflow:hidden}
    .thead{background:transparent}
    .composer{padding:0 12px 12px}
  }
  @media(prefers-reduced-motion:reduce){.rbtn,.rbtn svg{transition:none}}
  /* ═══ По прототипу: начало ═══ */
  /* Четвёртый проход: кабинет приведён к утверждённому прототипу.
     Размеры, отступы и скругления здесь не подобраны на глаз, а
     перенесены из прототипа числом в число. Стоит последним: при равной
     силе побеждает нижнее правило.

     Цвет сети задан один раз, переменной: ею красятся и кружок клиента,
     и значок канала, и полоса в отчёте. */
  [data-ch^="telegram"],.chico[class*="telegram"]{--c:#2EA8FF}
  [data-ch^="instagram"],.chico[class*="instagram"]{--c:#E0399B}
  [data-ch^="messenger"],.chico[class*="messenger"]{--c:#2F7BFF}
  [data-ch^="whatsapp"],.chico[class*="whatsapp"]{--c:#25C165}
  [data-ch^="viber"],.chico[class*="viber"]{--c:#7C5CFF}
  [data-ch="email"],.chico.email{--c:#F29D38}
  [data-ch="webchat"],.chico.webchat{--c:#14B8A6}
  [data-ch="rozetka"],.chico.rozetka{--c:#00A046}
  [data-ch="prom"],.chico.prom{--c:#7B04DF}
  .chico[class]{background:var(--c,#6A6D66);border-radius:50%}
  /* Знак картинкой занимает кружок целиком: своя подложка у него уже есть. */
  .chico .chimg{width:100%;height:100%;display:block;border-radius:50%;object-fit:cover}
  .chico:has(.chimg),.avwrap .chico.sm:has(.chimg){background:#fff;padding:0;overflow:hidden}

  /* Аватар клиента: кружок цвета сети, белые буквы, значок сети в углу
     белой точкой. */
  /* Размер обёртки задан один раз, выше, там же, где аватарка: значок сети
     считает свой угол от обёртки. */
  .avwrap{position:relative;flex:none;align-self:center;line-height:1}
  .avwrap .av{width:38px;height:38px;border-radius:50%;display:grid;place-items:center;margin:0;
    background-color:var(--c,#6A6D66);color:#fff;font-weight:600;font-size:13px;letter-spacing:0;
    background-size:cover;background-position:center}
  .avwrap .chico.sm{position:absolute;right:-4px;bottom:-4px;width:18px;height:18px;border:0;
    background:var(--panel);color:var(--c,#6A6D66);box-shadow:0 0 0 1px var(--line)}
  .avwrap .chico.sm svg{width:11px;height:11px}
  .avwrap.lg,.avwrap.lg .av{width:64px;height:64px}
  .avwrap.lg .av{font-size:20px}
  .avwrap.lg .chico.sm{width:22px;height:22px;right:-2px;bottom:-2px}
  .avwrap.lg .chico.sm svg{width:13px;height:13px}

  /* Плашка времени в строке списка. */
  .conv .wt,.conv .tm{min-width:4.2em;text-align:center;font-size:12.5px;font-weight:600;
    padding:5px 10px;border-radius:999px;background:var(--panel2);color:var(--t1);
    white-space:nowrap;flex:none;font-variant-numeric:tabular-nums}
  .conv.on .wt,.conv.on .tm,.conv:hover .wt,.conv:hover .tm{background:var(--panel)}
  .conv .wt.hot,.conv.on .wt.hot,.conv:hover .wt.hot{background:var(--attention);color:#2A0E02}
  .conv .tm.ok,.conv.on .tm.ok,.conv:hover .tm.ok{background:var(--grad);color:var(--on-grad)}
  .conv .pv i{font-style:normal;color:var(--t3)}
  /* Ответили и ждём клиента: строка отступает на второй план. */
  .conv.answered{opacity:.62}
  .conv.answered:hover,.conv.answered.on{opacity:1}

  /* Сообщение. Время стоит под пузырём, а не в нём: в пузыре остаётся
     только сказанное. */
  .mwrap{gap:3px}
  .mwrap>.meta{font-size:12px;color:var(--t3);padding:0 6px;display:flex;gap:8px;align-items:center}
  .m{padding:10px 14px;border-radius:20px;font-size:15px;line-height:1.42;overflow-wrap:anywhere}
  .m.in{background:var(--panel2);border:0;border-bottom-left-radius:7px}
  .m.out,.m.bot{background:var(--mine);color:var(--on-mine);border:0;border-bottom-right-radius:7px}
  .m.failed{background:var(--crit-bg);color:var(--crit)}
  .mwrap.tail.out .m{border-top-right-radius:20px}
  .mwrap.tail.in .m{border-top-left-radius:20px}
  #msgs .note{align-self:stretch;max-width:none;padding:10px 14px;border-radius:16px;
    background:var(--note-bg);border:0;font-size:14px}
  .dsep{align-self:center;font-size:12.5px;font-weight:600;color:var(--t3);padding:6px 0;margin:0;
    background:none}

  /* Поле ответа: серая плашка, в ней быстрые ответы белыми пилюлями,
     само поле без рамки, внизу переключатель «кому» и кнопка. */
  .cbox{border-radius:24px;background:var(--panel2);border:0;padding:10px;box-shadow:none;
    transition:background-color .3s ease}
  .cbox.note-on{background:var(--note-bg);border:0}
  .cchips{padding:0 4px 6px;gap:6px}
  .cchip,.cchip.ai{height:auto;font-size:13px;font-weight:600;padding:6px 12px;border-radius:999px;
    background:var(--panel);color:var(--t1);transition:transform .5s var(--spring)}
  .cchip:hover,.cchip.ai:hover{background:var(--panel);color:var(--t1);transform:scale(1.06)}
  .cchip:active{transform:scale(.92)}
  .cchip.ai svg{width:15px;height:15px;color:var(--ai)}
  .composer textarea,.composer textarea:hover,.composer textarea:focus{padding:8px;font-size:15px;
    min-height:58px;background:none;border:0;box-shadow:none;line-height:1.42}
  .crow{padding:0;gap:8px}
  .crow .vr,.chint{display:none}
  .cmode{display:flex;padding:4px;border-radius:999px;background:var(--line);flex:none}
  .cbox.sms-on{box-shadow:inset 0 0 0 2px var(--accent)}
  .smsn{font-size:12px;color:var(--t3);text-align:right;padding:2px 4px 6px}
  .npp{padding:9px 11px;border-radius:12px;background:var(--bg);margin-top:7px;font-size:12.5px;line-height:1.5}
  .npp b{font-size:13px;letter-spacing:.2px}
  .npp .nps{display:inline-block;margin-left:6px;padding:1px 8px;border-radius:999px;background:var(--line);font-size:11.5px}
  .npp.g-waiting .nps{background:var(--grad);color:var(--on-grad)}
  .npp.g-problem .nps{background:var(--crit);color:#fff}
  .npp.g-received{opacity:.65}
  .npp .npm{color:var(--t2)}
  .npp .npa{margin-top:3px;color:var(--t3);font-size:11.5px}
  .npp .npa span{cursor:pointer;text-decoration:underline}
  .nppick{max-height:170px;overflow:auto;margin-top:4px;border-radius:10px;background:var(--bg)}
  .nppick div{padding:7px 10px;font-size:12.5px;cursor:pointer;border-radius:8px}
  .nppick div:hover{background:var(--line)}
  .npform{display:grid;grid-template-columns:1fr 1fr;gap:10px 12px;margin-top:12px}
  .npform .full{grid-column:1 / -1}
  .npform label{display:block;font-size:11.5px;color:var(--t3);margin-bottom:3px}
  @media (max-width:640px){ .npform{grid-template-columns:1fr} }
  .cmode button{height:auto;padding:6px 12px;font-size:13px;font-weight:600;border-radius:999px;
    border:0;background:transparent;color:var(--t2);white-space:nowrap}
  .cmode button:hover{background:transparent;color:var(--t1)}
  .cmode button.on{background:var(--panel);color:var(--t1);box-shadow:var(--lift)}
  .crow .icob{width:34px;height:34px;border-radius:50%;border:0;background:transparent}
  .crow .icob:hover{background:var(--panel)}
  .csend{height:42px;padding:0 18px;border-radius:999px;font-size:14.5px;font-weight:600;
    background:var(--accent);color:var(--on-accent)}
  .csend svg{display:none}

  /* Карточка клиента: имя по центру, контакт серой плиткой, остальное —
     подпись и содержимое, заметки жёлтой плашкой. */
  #card{padding:18px;display:flex;flex-direction:column;gap:14px}
  #card .chead{padding:4px 0;border:0;gap:6px}
  #card .chead .cnm{font-size:18px;font-weight:600;letter-spacing:0}
  #card .chead .csub{font-size:13px;color:var(--t2)}
  #card .sec,#card .sec:last-child{margin:0;padding:0;background:none;border:0;border-radius:0}
  #card .sec.c-contact{background:var(--panel2);border-radius:22px;padding:16px;gap:10px}
  #card .sec.c-contact .sh{display:none}
  #card .fld{font-size:14px}
  #card .fld label{font-size:14px;color:var(--t2)}
  #card .fld input,#card .fld input:hover,#card .fld input#cPh{font:600 14px var(--font);
    text-align:right;padding:0;height:auto;color:var(--t1)}
  #card .fld input:focus{background:transparent}
  #card .fld input::placeholder{color:var(--t3);font-weight:500}
  #card .sh{font-size:12.5px;font-weight:600;color:var(--t2);margin:0 0 8px;letter-spacing:0;
    text-transform:none}
  #card .tag,#card .tagadd{height:auto;font-size:12.5px;font-weight:600;padding:5px 11px;
    border-radius:999px;background:var(--panel2);color:var(--t1);border:0}
  #card .tagadd{color:var(--t3)}
  #card .sec.c-notes{background:var(--note-bg);border-radius:18px;padding:12px 14px}
  #card .sec.c-notes textarea,#card .sec.c-notes textarea:focus{background:transparent;border:0;
    box-shadow:none;padding:0;font-size:14px;min-height:44px}
  #card .kv2{background:none;padding:0;border-radius:0;font-size:14px}

  @media(min-width:821px){
    /* Каркас. Отступ слева вернулся: панель разделов стоит на холсте с
       тем же полем, что и панели справа. */
    #app{gap:10px;padding:10px}
    #rail{padding:8px 0 6px;gap:4px;background:transparent}
    #rail .logo{width:44px;height:44px;border-radius:15px;margin-bottom:12px}
    .rbtn{width:68px;padding:8px 0 6px;border-radius:18px;font-size:11px;font-weight:600;gap:4px;
      color:var(--t2)}
    .rbtn svg{width:21px;height:21px}
    .rbtn.on{background:var(--panel);color:var(--t1);box-shadow:var(--lift)}
    .rbtn.on svg{transform:scale(1.1)}
    .rbtn .cnt{right:12px;top:3px;min-width:19px;height:19px;padding:0 5px;border-radius:999px;
      background:var(--attention);color:#2A0E02;font-size:11px;font-weight:700;border:0;
      display:grid;place-items:center;line-height:1}
    .rbtn.rmini{width:40px;height:40px;border-radius:50%;padding:0}
    .rbtn.rmini:hover{background:var(--panel)}
    .rav{width:40px;height:40px;border-radius:50%;background:var(--accent);color:var(--on-accent);
      font-size:13px;font-weight:600;margin-top:8px}

    /* Список. */
    .lhead{padding:0;gap:0;border-bottom:0}
    .lhead .top{padding:16px 16px 10px;gap:8px}
    .lhead b{font-size:20px;letter-spacing:-.04em;margin-right:auto}
    .wchip{margin:0;padding:5px 11px;font-size:12.5px}
    .lhead .lacts{margin:0;gap:2px}
    .lhead .lacts .iq{width:32px;height:32px;background:transparent;border:0;color:var(--t2)}
    .lhead .lacts .iq:hover{background:var(--panel2);color:var(--t1)}
    .lhead .lacts .iq.on{background:var(--panel2);color:var(--t1);border:0}
    .lhead .lacts .iq.dark{background:var(--accent);color:var(--on-accent)}
    .lsearch{margin:0 12px 10px;height:44px;border-radius:999px;background:var(--panel2);border:0;
      padding:0 12px 0 14px}
    .lsearch input,.lsearch input:hover,.lsearch input:focus{height:44px;font-size:15px}
    .lsearch .kbd{font:600 11px var(--font);color:var(--t3);padding:3px 7px;border-radius:7px;
      background:var(--panel);border:0}
    .lhead .seg{margin:0 12px 8px;padding:4px;border-radius:999px;background:var(--panel2);border:0}
    .lhead .seg button{height:auto;padding:8px 6px;font-size:13.5px;font-weight:600;color:var(--t2)}
    .lhead .seg button.on{background:var(--panel);color:var(--t1);box-shadow:var(--lift)}
    .lhead .seg .n{font-weight:500;color:var(--t3);margin-left:5px}
    .lhead .filters{margin:0 12px 8px}
    #convs{border-top:0;padding:0 8px 8px}
    .qgrp{padding:12px 10px 6px}

    /* Строка: аватар, имя с превью, плашка времени по центру высоты. */
    .conv{margin:0;padding:10px;gap:12px;border-radius:18px;border:0;align-items:center;
      transition:background-color .3s ease,opacity .4s ease}
    .conv:hover{background:var(--panel2)}
    .conv .body{display:grid;grid-template-columns:minmax(0,1fr) auto;column-gap:12px;
      align-items:center}
    .conv .r1,.conv .r2{display:contents}
    .conv .nm{grid-column:1;grid-row:1;font-size:15px;font-weight:600;line-height:1.42}
    .conv .wt,.conv .tm{grid-column:2;grid-row:1 / span 2;align-self:center}
    .conv .pv{grid-column:1;grid-row:2;font-size:13.5px;color:var(--t2);line-height:1.42}
    .conv .r3{grid-column:1 / -1;grid-row:3;margin-top:6px}
    /* Число непрочитанных в строке не пишем: о новом говорит точка перед
       именем, а сколько там сообщений, видно, когда разговор открыт. */
    .conv .badge{display:none}
    .conv.unread .nm::before{content:"";display:inline-block;width:9px;height:9px;
      border-radius:50%;background:var(--attention);margin-right:6px;vertical-align:1px}

    /* Шапка переписки. */
    .thead{padding:12px 14px;gap:12px;min-height:0;background:transparent;
      border-bottom:1px solid var(--line)}
    .thead .who{gap:12px}
    .thead .nm{font-size:16px;font-weight:600;letter-spacing:0}
    .thead .sub{font-size:13px;color:var(--t2)}
    .thead .sub .chico.xs{display:none}
    .thead .acts{gap:8px}
    .thead .acts .asel{height:34px;border-radius:999px;background-color:var(--panel2);border:0;
      font-size:13.5px;font-weight:600;padding:0 32px 0 13px;color:var(--t1)}
    .thead .acts button.mini,.thead .acts button.take{height:34px;border-radius:999px;
      background:var(--panel2);border:0;font-size:13.5px;font-weight:600;padding:0 13px;
      color:var(--t1)}
    .thead .acts button.mini:hover{background:var(--panel2);transform:scale(1.04)}
    .thead .acts .iq{width:34px;height:34px;padding:0}

    /* Лента прижата к низу: последняя реплика стоит у поля ответа, а
       не под шапкой, когда сообщений мало. */
    #msgs{padding:16px;gap:8px}
    #msgs>:first-child{margin-top:auto}
    .mwrap{max-width:min(520px,86%)}
    .composer{padding:0 10px 10px}
  }

  /* Мелочи, которые видны только рядом с прототипом. */
  .thead .nm{line-height:1.3;margin:0}
  .thead .sub{margin:0;line-height:1.3}
  .cmode{order:-1}
  /* «Зберегти» появляется, когда поле контакта в работе: пока человек
     только читает карточку, кнопке в ней делать нечего. */
  #card .sec.c-contact #cSave{display:none;align-self:flex-start;margin-top:2px}
  #card .sec.c-contact:focus-within #cSave{display:inline-flex}
  #card .sec:has(>.kv2:empty){display:none}
  #card .sec.c-contact .fld:last-of-type{margin-bottom:0}
  .thead .who{flex:1 1 0;min-width:0}
  .thead .sub{flex-wrap:nowrap;overflow:hidden;white-space:nowrap}
  #card #cOk:empty{display:none}
  .thead .sub .sep{margin:0}
  @media(max-width:820px){
    /* На телефоне в ряд под полем должны влезть переключатель, три
       значка и кнопка: поджимаем поля, а не прячем действия. */
    .crow{gap:2px}
    .crow .icob{width:32px;height:32px}
    .cmode{margin-right:4px}
    .cmode button{padding:6px 9px;font-size:12.5px}
    .csend{height:40px;padding:0 14px;margin-left:4px}
  }
  @media(min-width:821px){.thead{height:auto;min-height:62px}}

  /* ── Разделы ──────────────────────────────────────────────────────
     Страница занимает всю ширину рядом с панелью разделов, как в
     прототипе: заголовок слева, действие справа, под ними плитки.
     Узкая колонка по центру оставляла две трети экрана пустыми. */
  .pg-head h2{font-family:var(--font-display);font-weight:600;line-height:1.2;
    font-size:clamp(22px,2.6vw,30px);letter-spacing:-.045em}
  .pg-head p{margin:4px 0 0;font-size:15px;line-height:1.42;color:var(--t2);max-width:44em}
  .pg-head{align-items:center;gap:14px;margin-bottom:18px;flex-wrap:wrap}
  .pg-head>button,.pg-head>.acts>button{height:42px;padding:0 18px;font-size:14.5px;font-weight:600;
    border-radius:999px;white-space:nowrap}
  .pg-sec{margin-top:22px}
  .pg-sec h3,.card>h3{font-family:var(--font-display);font-weight:600;font-size:17px;
    letter-spacing:-.035em;text-transform:none;color:var(--t1);margin:0 0 12px;line-height:1.3}
  @media(min-width:821px){
    .pg,.pg.wide{max-width:none;margin:0;padding:14px 6px 30px 0}
  }

  /* Белая панель и серая плитка — две поверхности, из которых собраны
     все разделы. Панель держит содержимое, плитка — отдельный предмет
     внутри неё или на холсте. */
  .card{background:var(--panel);border:0;border-radius:26px;box-shadow:var(--lift);padding:18px}
  .pg>.card+.card,.pg-sec>.card+.card{margin-top:12px}
  .hint{font-size:13px;color:var(--t2);line-height:1.45}

  /* Кнопки. Главная — чёрная пилюля, второстепенная — серая. */
  button.ghost{background:var(--panel2);border:0;color:var(--t1);font-weight:600}
  button.ghost:hover{background:var(--panel2);color:var(--t1);transform:scale(1.04)}
  .card button.ghost.mini,.pg button.ghost.mini{height:34px;padding:0 13px;font-size:13.5px}

  /* Поля: серая заливка без рамки, в фокусе обводка чернилами. */
  .pg input:not([type="checkbox"]):not([type="radio"]):not([type="file"]):not([type="range"]),
  .pg select,.pg textarea{background-color:var(--panel2);border:0;border-radius:14px;
    min-height:44px;padding:0 14px;font-size:15px;box-shadow:none}
  .pg textarea{padding:12px 14px;line-height:1.42}
  .pg input:focus,.pg select:focus,.pg textarea:focus{box-shadow:0 0 0 2px var(--t1);border:0}
  .pg .card .card input:not([type="checkbox"]):not([type="radio"]),
  .pg .tile input:not([type="checkbox"]):not([type="radio"]),.pg .tile select{background-color:var(--panel2)}

  /* Переключатель. */
  .sw{width:48px;height:29px;border-radius:999px;background:var(--line2);margin:0;border:0}
  .sw::after{left:3px;top:3px;width:23px;height:23px;background:#fff;
    box-shadow:0 2px 6px rgba(0,0,0,.22);transition:transform .6s var(--spring)}
  .sw:checked::after{transform:translateX(19px)}

  /* Вкладки внутри раздела — тот же переключатель-пилюля, что в списке. */
  .tabs{display:inline-flex;gap:0;padding:4px;border-radius:999px;background:var(--panel2);border:0;
    margin:0 0 14px;max-width:100%;overflow-x:auto}
  .tabs .tab{height:auto;padding:8px 14px;border:0;border-radius:999px;background:transparent;
    font-size:13.5px;font-weight:600;color:var(--t2);white-space:nowrap;margin:0}
  .tabs .tab:hover{background:transparent;color:var(--t1)}
  .tabs .tab.on{background:var(--panel);color:var(--t1);box-shadow:var(--lift)}
  .tabs .tab.on::after,.tabs .tab::after{display:none}

  /* Числа: серая плитка, подпись сверху, цифра заголовочным шрифтом. */
  .nums{display:grid;gap:12px;grid-template-columns:repeat(auto-fill,minmax(190px,1fr));margin:0}
  .numbox{background:var(--panel2);border:0;border-radius:22px;padding:16px;display:flex;
    flex-direction:column-reverse;justify-content:flex-end;gap:4px;box-shadow:none;min-width:0}
  .numbox .n{font-family:var(--font-display);font-weight:600;font-size:38px;line-height:1;
    letter-spacing:-.04em;margin:6px 0 0}
  .numbox .l{font-size:13px;color:var(--t2);margin:0;text-transform:none;letter-spacing:0}
  .card .nums{gap:10px}
  .card .numbox{border-left:0}

  /* ── Канали ── */
  .chgrid{gap:12px;grid-template-columns:repeat(auto-fill,minmax(290px,1fr))}
  .chcard{background:var(--panel2);border:0;border-radius:22px;padding:16px;display:flex;
    flex-direction:column;gap:14px;box-shadow:none;
    transition:transform .6s var(--spring),opacity .4s ease}
  .chcard:hover{transform:translateY(-3px);box-shadow:none}
  .chcard .top{gap:12px;align-items:center}
  .chcard .chico{width:44px;height:44px;transition:transform .6s var(--spring)}
  .chcard:hover .chico{transform:rotate(-8deg) scale(1.08)}
  .chcard .nm{font-size:16px;font-weight:600;letter-spacing:0}
  .chcard .sub{font-size:13.5px;color:var(--t2);margin:0}
  .chcard .foot{background:var(--panel);border:0;border-radius:14px;padding:10px 12px;margin:0;
    min-height:54px;gap:10px;font-size:13.5px;justify-content:flex-start;flex-wrap:wrap;
    transition:background-color .4s ease}
  .chcard .foot .d{width:8px;height:8px;border-radius:50%;background:var(--t3);flex:none}
  .chcard .foot .d.ok{background:var(--good-dot);
    box-shadow:0 0 0 4px color-mix(in srgb,var(--good-dot) 22%,transparent)}
  .chcard .foot .d.bad{background:var(--crit)}
  .chcard .foot .g{flex:1;min-width:0}
  .chcard .foot b{display:block;font-weight:600}
  .chcard .foot .g span{display:block;color:var(--t2);font-size:12.5px}
  .chcard.bd .foot{background:var(--crit-bg)}
  .chcard.bd .foot b{color:var(--crit)}
  .chcard.off{opacity:.6}
  .chcard.off:hover{opacity:1}
  .chcard .go,.chcard .go:hover{height:34px;padding:0 13px;border-radius:999px;background:var(--panel2);
    color:var(--t1);font-size:13.5px;font-weight:600;flex:none}
  .chcard.bd .go,.chcard.bd .go:hover{background:var(--accent);color:var(--on-accent)}
  .chsum{font-size:13.5px;margin:-6px 0 16px;color:var(--t2)}

  /* Плитки подключения: белые панели с названием сети. */
  .pg .grid{gap:12px}
  .pg .grid>.tile{background:var(--panel);border:0;border-radius:26px;box-shadow:var(--lift);
    padding:18px;cursor:default}
  .pg .grid>.tile .chico{width:44px;height:44px}
  .pg .grid>.tile .ttl{font-size:16px;font-weight:600}
  .pg .grid>.tile .sub{font-size:13.5px;color:var(--t2)}
  .chcard .go.ic,.chcard .go.ic:hover{width:34px;padding:0;display:grid;place-items:center}
  .chcard .go.ic svg{width:17px;height:17px}
  .chcard .go.ic svg{fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;
    stroke-linejoin:round}
  .chsum,.chsum *{font-size:13.5px}

  /* ── Сценарії: серая плитка, в ней цепочка белых блоков ── */
  .sclist{display:grid;gap:12px}
  .sc{background:var(--panel2);border-radius:22px;padding:16px;min-width:0}
  .sc.off{opacity:1}
  .sc-h{display:flex;align-items:center;gap:12px}
  .sc-h b{font-weight:600;font-size:16px;flex:1;min-width:0}
  .sc-h .s{font-size:13px;color:var(--t2);margin:0;white-space:nowrap}
  .sc-flow{display:flex;align-items:stretch;gap:8px;flex-wrap:wrap;margin-top:14px}
  .sc-flow .fl{flex:1 1 150px;padding:12px;border-radius:16px;background:var(--panel);font-size:13.5px;
    line-height:1.42;min-width:0;overflow-wrap:anywhere;
    transition:transform .6s var(--spring),opacity .4s ease}
  .sc-flow .fl small{display:block;font-size:11.5px;font-weight:700;color:var(--t3);margin-bottom:3px}
  .sc.off .fl{opacity:.45;transform:scale(.97)}
  .sc-f{margin-top:12px;padding:0;border:0;font-size:12.5px}
  .sc-f button.ghost.mini{background:var(--panel)}

  /* ── Звіти: обзор плитками ── */
  .kpis{display:grid;gap:12px;grid-template-columns:repeat(auto-fill,minmax(190px,1fr))}
  .kpi{background:var(--panel2);border-radius:22px;padding:16px;min-width:0}
  .kpi>span{display:block;font-size:13px;color:var(--t2)}
  .kpi>b{display:block;font-family:var(--font-display);font-weight:600;letter-spacing:-.04em;
    font-size:clamp(28px,3vw,38px);line-height:1.05;margin:6px 0 8px}
  .dl{font-size:12.5px;font-weight:600;padding:3px 9px;border-radius:999px;display:inline-flex;gap:4px}
  .dl.up{background:color-mix(in srgb,var(--good-dot) 20%,transparent);
    color:color-mix(in srgb,var(--good-dot) 70%,var(--t1))}
  .dl.dn{background:var(--crit-bg);color:var(--crit)}
  .dl.fl{background:var(--line);color:var(--t2)}
  .kpi.solid{background:var(--hero);color:var(--on-hero);box-shadow:var(--hero-edge);
    display:flex;align-items:center;gap:16px}
  .ringw{position:relative;width:76px;height:76px;flex:none}
  .ringw svg{width:100%;height:100%;transform:rotate(-90deg);display:block}
  .ringw circle{fill:none;stroke-width:9;stroke-linecap:round}
  .ringw .bg{stroke:color-mix(in srgb,var(--on-hero) 16%,transparent)}
  .ringw .fg{stroke:url(#rpG);stroke-dasharray:264;transition:stroke-dashoffset 1.2s var(--spring)}
  .ringw b{position:absolute;inset:0;display:grid;place-items:center;font-size:17px;
    font-family:var(--font-display);font-weight:600;letter-spacing:-.04em}
  .ringt span{display:block;font-size:13px;color:var(--on-hero2)}
  .ringt em{display:block;font-style:normal;font-size:13px;margin-top:4px}
  .bento{display:grid;gap:12px;grid-template-columns:minmax(0,1fr);margin-top:12px}
  .bento .card{margin:0}
  @media(min-width:1000px){.bento{grid-template-columns:minmax(0,1.4fr) minmax(0,1fr)}}
  .chart{display:flex;align-items:flex-end;gap:10px;height:190px;margin-top:16px}
  .chart>div{flex:1;display:flex;flex-direction:column;align-items:center;gap:8px;height:100%;
    justify-content:flex-end;font-size:12px;color:var(--t3);min-width:0}
  .chart em{font-style:normal;font-weight:600;color:var(--t1);font-size:12px}
  .chart i{display:block;width:100%;max-width:38px;border-radius:999px;background:var(--line);
    transition:height 1s var(--spring)}
  .chart>div.on i{background:linear-gradient(0deg,var(--brand1),var(--brand2))}
  .chart>div.on{color:var(--t1);font-weight:600}
  .hb{display:grid;grid-template-columns:110px minmax(0,1fr) 36px;gap:12px;align-items:center;
    font-size:14px;padding:7px 0}
  .hb span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .hb u{display:block;text-decoration:none}
  .hb i{display:block;height:10px;border-radius:999px;background:var(--c,var(--t3));
    transition:width 1.1s var(--spring)}
  .hb em{font-style:normal;font-weight:600;text-align:right}
  .tbr{display:flex;align-items:center;gap:10px;padding:10px 0;font-size:14px;
    border-top:1px solid var(--line)}
  .tbr .tav{width:28px;height:28px;border-radius:50%;display:grid;place-items:center;font-size:11px;
    font-weight:600;flex:none}
  .tbr .tn{flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .tbr b{font-weight:600;white-space:nowrap}
  .split{display:flex;height:14px;border-radius:999px;overflow:hidden;background:var(--line);
    margin:14px 0 10px}
  .split i{display:block;background:var(--grad);transition:width 1.1s var(--spring)}
  .kv3{display:grid;grid-template-columns:1fr auto;gap:10px 12px;font-size:14px}
  .kv3 span{color:var(--t2)}
  .kv3 b{font-weight:600;text-align:right}
  .rp-more{margin-top:12px}

  /* Шапка отчёта: период — белая пилюля, фильтры рядом с ней. */
  .rpseg{padding:4px;border-radius:999px;background:var(--panel);border:0;box-shadow:var(--lift)}
  .rpseg button{height:auto;padding:8px 14px;border-radius:999px;font-size:13.5px;font-weight:600}
  .rpseg button:hover{background:transparent}
  .rpseg button.on{background:var(--panel2);color:var(--t1)}
  .rpbar .fbtn{height:42px;border-radius:999px;background:var(--panel);border:0;
    box-shadow:var(--lift);padding:0 16px;font-size:13.5px;font-weight:600}
  .rpbar button.ghost.mini{height:42px;padding:0 16px}
  .pg .card{max-width:none}
  .numbox{flex-direction:column}
  .numbox .l{order:-1}
  .numbox .dlt{order:2;align-self:flex-start;font-size:12.5px;font-weight:600;padding:3px 9px;
    border-radius:999px;margin-top:8px;position:static}
  .dl{white-space:nowrap}
  .rprow{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;
    margin-bottom:14px}
  .rprow .tabs{margin:0}
  .rprow .rpbar{display:flex;gap:8px;margin:0;flex-wrap:wrap}
  .rprow .rpbar .fbtn{flex:none;min-width:150px}

  /* ── Шаблони: слева список, справа форма и папки ── */
  @media(min-width:1100px){
    .qr-pg{display:grid;grid-template-columns:minmax(0,1.15fr) minmax(0,1fr);gap:12px;align-items:start;
      grid-template-areas:"head head" "list form" "list fold"}
    .qr-pg>.pg-head{grid-area:head;margin-bottom:6px}
    .qr-pg>.card{margin:0}
    .qr-pg>.card:nth-of-type(2){grid-area:form}
    .qr-pg>.card:nth-of-type(3){grid-area:fold}
    .qr-pg>.card:nth-of-type(4){grid-area:list}
  }
  .qr-pg .item{display:flex;align-items:center;gap:12px;padding:12px 0;border:0;
    border-top:1px solid var(--line);background:none;border-radius:0}
  .qr-pg .qfd+.item,.qr-pg h3+.item{border-top:0}
  .qr-pg .item>div:first-child{display:flex;align-items:center;gap:12px;flex:1 1 0;min-width:0}
  .qr-pg .item .t{flex:none}
  .qr-pg .item .t code{font:600 13.5px var(--font);padding:5px 11px;border-radius:999px;
    background:var(--panel2);color:var(--t1)}
  .qr-pg .item .s{color:var(--t2);font-size:14px;white-space:nowrap;overflow:hidden;
    text-overflow:ellipsis;margin:0;min-width:0}
  .qr-pg .item .mvsel{min-height:34px;height:34px;border-radius:999px;font-size:13px;
    padding:0 28px 0 12px;max-width:130px}
  /* Действия над шаблоном появляются под указателем: в покое строка —
     это имя и текст, как в списке. На сенсорном экране они видны всегда. */
  @media(hover:hover){
    .qr-pg .item>div:last-child{opacity:0;transition:opacity .2s ease}
    .qr-pg .item:hover>div:last-child,.qr-pg .item:focus-within>div:last-child{opacity:1}
  }
  .qr-pg .qfd{font-size:12.5px;font-weight:600;color:var(--t2);padding:6px 0 2px;display:flex;gap:8px}
  .qr-pg .item{position:relative}
  @media(hover:hover){
    .qr-pg .item>div:last-child{position:absolute;right:0;top:50%;transform:translateY(-50%);
      background:var(--panel);padding-left:12px;pointer-events:none}
    .qr-pg .item:hover>div:last-child,.qr-pg .item:focus-within>div:last-child{pointer-events:auto}
  }

  /* ── Інтеграції: плитки CRM — те же плитки, что у каналов ── */
  .tiles{gap:12px;grid-template-columns:repeat(auto-fill,minmax(290px,1fr))}
  .chcard.crm{cursor:pointer}
  .chico.zoho{--c:#E5484D}
  .chico.bitrix{--c:#2EA8FF}
  .chico.pipedrive{--c:#121310}
  .chcard.crm .chico{font-size:14px;font-weight:600;color:#fff;letter-spacing:0}
  .chcard .go.solid{display:inline-flex;align-items:center;background:var(--accent);
    color:var(--on-accent)}

  /* ── Налаштування ── */
  .setnav{display:inline-flex;gap:0;padding:4px;border-radius:999px;background:var(--panel2);border:0;
    margin:0 0 14px;max-width:100%;overflow-x:auto}
  .snav,.snav:hover{height:auto;padding:8px 14px;margin:0;border:0;border-radius:999px;
    background:transparent;font-size:13.5px;font-weight:600;color:var(--t2);white-space:nowrap}
  .snav:hover{color:var(--t1)}
  .snav.on,.snav.on:hover{background:var(--panel);color:var(--t1);box-shadow:var(--lift)}
  .prof{background:var(--panel);border:0;border-radius:26px;box-shadow:var(--lift);padding:18px;
    margin-bottom:12px}
  .prof-av{width:64px;height:64px;font-size:20px;font-weight:600}
  .prof-nm{font-size:18px;font-weight:600;letter-spacing:0}
  .prof-sub{font-size:13px;color:var(--t2)}
  .prow{padding:13px 0;align-items:center;border-bottom:1px solid var(--line)}
  .prow .pk{font-size:14px;color:var(--t2);padding:0}
  .prow .pv{font-size:14px;font-weight:600}
  .prow .pv .hint{font-weight:400}
  .pill{font-size:12.5px;font-weight:600;padding:5px 11px;border-radius:999px;
    background:var(--panel2);color:var(--t1)}
  .pill.ok,.pill.good{background:var(--grad);color:var(--on-grad);padding:5px 11px}
  .pill.warn{padding:5px 11px}
  .pill.crit{padding:5px 11px}
  .tbr .tav{background:var(--panel2)!important;color:var(--t1)!important}
  .kpi>span.dl{display:inline-flex;color:inherit;font-size:12.5px}
  .kpi>span.dl.up{color:color-mix(in srgb,var(--good-dot) 70%,var(--t1))}
  .kpi>span.dl.dn{color:var(--crit)}
  .kpi>span.dl.fl{color:var(--t2)}

  /* Хвост очереди: разговоры без ответа старше трёх дней. Приглушены,
     как и отвеченные; черта в переписке серая. */
  .conv.stale{opacity:.62}
  .conv.stale:hover,.conv.stale.on{opacity:1}
  .wl.old{color:var(--t3)}
  .wl.old::before,.wl.old::after{background:var(--line)}

  /* Цитата в сообщении. Высота была задана числом, и вторая строка
     резалась посередине; теперь это имя и до двух строк текста. */
  .quote{max-height:none;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:3;
    overflow:hidden;font-size:12.5px;line-height:1.4;opacity:.75;padding:1px 0 1px 9px;
    margin:0 0 6px}
  .quote b{font-size:12px;opacity:1}

  /* Ручное подключение WhatsApp — под спойлером, вторым путём. */
  .wamanual{margin-top:14px}
  .wamanual summary{cursor:pointer;font-size:13px;font-weight:600;color:var(--t2);padding:4px 0}
  .wamanual summary:hover{color:var(--t1)}
  .wamanual[open] summary{margin-bottom:10px}

  /* ── Звонки ──
     Док звонков висит поверх кабинета в углу: звонок приходит, когда
     оператор занят чем угодно, и карточка не должна ни сдвигать
     страницу, ни прятаться за ней. На телефоне угла нет — карточка
     встаёт сверху во всю ширину.
     Снизу оставлено место под кнопку поддержки: она стоит в том же углу,
     и карточка, легшая на неё, прятала бы под ней «положить трубку». */
  #callDock{position:fixed;right:18px;bottom:82px;z-index:80;display:flex;flex-direction:column;gap:10px;
    width:340px;max-width:calc(100vw - 32px);pointer-events:none}
  #callCards{display:flex;flex-direction:column;gap:10px}
  #callCards:empty,#callSheet:empty{display:none}
  .callfull{position:fixed;inset:0;z-index:90;pointer-events:auto;display:flex;align-items:center;
    justify-content:center;background:color-mix(in srgb,var(--bg) 82%,transparent);
    -webkit-backdrop-filter:blur(22px);backdrop-filter:blur(22px);animation:cfIn .28s ease both}
  @keyframes cfIn{from{opacity:0}to{opacity:1}}
  .callfull .cfin{display:flex;flex-direction:column;align-items:center;text-align:center;padding:24px;
    max-width:100%}
  .callfull .cfav{width:126px;height:126px;margin-bottom:30px;display:flex;align-items:center;
    justify-content:center}
  .callfull .cfav .avwrap{transform:scale(3);border-radius:50%;animation:callRing 1.6s ease-out infinite}
  .callfull .cfn{font-family:var(--font-display);font-size:clamp(26px,5vw,40px);font-weight:700;color:var(--t1);
    line-height:1.15;overflow-wrap:anywhere}
  .callfull .cfs{font-size:16px;color:var(--t2);margin-top:10px}
  .callfull .cfp{font-size:15px;color:var(--t3);margin-top:4px;font-variant-numeric:tabular-nums}
  .callfull .cfb{display:flex;gap:64px;margin-top:52px}
  .callfull .cfb div{display:flex;flex-direction:column;align-items:center;gap:12px;font-size:14px;
    font-weight:600;color:var(--t2)}
  .callfull .cfb button{width:78px;height:78px;border-radius:50%;border:0;cursor:pointer;display:flex;
    align-items:center;justify-content:center;transition:transform .22s var(--spring)}
  .callfull .cfb button:active{transform:scale(.92)}
  .callfull .cfb button[disabled]{opacity:.55;cursor:default}
  .callfull .cfb button svg{width:30px;height:30px;fill:none;stroke:currentColor;stroke-width:2;
    stroke-linecap:round;stroke-linejoin:round}
  .callfull .cfno{background:var(--crit);color:#fff}
  .callfull .cfyes{background:var(--grad);color:var(--on-grad)}
  .callfull .cfmin{margin-top:34px;border:0;background:none;color:var(--t2);font:inherit;font-size:14px;
    cursor:pointer;text-decoration:underline;text-underline-offset:3px}
  @media (prefers-reduced-motion: reduce){
    .callfull{animation:none}
    .callfull .cfav .avwrap{animation:none;box-shadow:0 0 0 2px rgba(37,193,101,.45)}
  }
  .csheet{gap:10px}
  .csheet .csh{font-family:var(--font-display);font-size:14px;font-weight:700;color:var(--t1)}
  .csheet label{display:flex;flex-direction:column;gap:4px}
  .csheet label span{font-size:12px;color:var(--t3);font-weight:600}
  .csheet input,.csheet textarea{width:100%;box-sizing:border-box;border:0;border-radius:14px;
    background:var(--panel2);color:var(--t1);font:inherit;font-size:14px;padding:10px 12px;outline:none}
  .csheet textarea{resize:vertical;min-height:64px;line-height:1.4}
  .csheet input:focus,.csheet textarea:focus{box-shadow:0 0 0 2px var(--t1) inset}
  .csheet .csl{font-size:12px;line-height:1.4;color:var(--t3)}
  .csheet .csr{display:flex;align-items:center;justify-content:space-between;gap:10px}
  .csheet .csr span{font-size:12.5px;color:var(--t2)}
  .csheet .csr button{height:38px;padding:0 18px;border-radius:999px;border:0;font:inherit;font-size:13.5px;
    font-weight:700;cursor:pointer;background:var(--t1);color:var(--panel)}
  .callc{pointer-events:auto;background:var(--panel);border:1px solid var(--line);border-radius:26px;
    box-shadow:var(--lift);padding:16px;display:flex;flex-direction:column;gap:14px;
    animation:callIn .42s var(--spring) both}
  @keyframes callIn{from{opacity:0;transform:translateY(14px) scale(.96)}to{opacity:1;transform:none}}
  .callc .cw{display:flex;align-items:center;gap:12px;min-width:0}
  .callc .cw .avwrap{flex:none}
  .callc .cn{min-width:0;flex:1}
  .callc .cn b{display:block;font-size:15px;font-weight:700;color:var(--t1);white-space:nowrap;
    overflow:hidden;text-overflow:ellipsis}
  .callc .cn span{display:block;font-size:13px;color:var(--t2);white-space:nowrap;overflow:hidden;
    text-overflow:ellipsis;margin-top:2px}
  .callc .ct{font-family:var(--font-display);font-size:15px;font-weight:600;color:var(--t1);
    font-variant-numeric:tabular-nums;flex:none}
  .callc .cb{display:flex;gap:8px}
  .callc .cb button{flex:1;height:44px;border-radius:999px;border:0;font:inherit;font-size:14px;font-weight:700;
    cursor:pointer;display:inline-flex;align-items:center;justify-content:center;gap:8px;
    transition:transform .28s var(--spring),filter .2s}
  .callc .cb button:active{transform:scale(.95)}
  .callc .cb button[disabled]{opacity:.55;cursor:default}
  .callc .cb button svg{width:18px;height:18px;fill:none;stroke:currentColor;stroke-width:2;
    stroke-linecap:round;stroke-linejoin:round}
  .callc .cb .yes{background:var(--grad);color:var(--on-grad)}
  .callc .cb .no{background:var(--crit-bg);color:var(--crit)}
  .callc .cb .end{background:var(--crit);color:#fff}
  .callc .cb .soft{background:var(--panel2);color:var(--t1)}
  .callc .cb .soft.on{background:var(--t1);color:var(--panel)}
  .callc .cb .rnd{flex:none;width:44px;padding:0}
  /* Звенящий звонок дышит: кольцо вокруг аватара расходится, пока не
     ответили. Тем, кто просил меньше движения, кольцо стоит на месте. */
  .callc.ring .cw .avwrap{border-radius:50%;animation:callRing 1.6s ease-out infinite}
  @keyframes callRing{0%{box-shadow:0 0 0 0 rgba(37,193,101,.45)}100%{box-shadow:0 0 0 14px rgba(37,193,101,0)}}
  @media (prefers-reduced-motion:reduce){
    .callc{animation:none}
    .callc.ring .cw .avwrap{animation:none;box-shadow:0 0 0 3px rgba(37,193,101,.45)}
  }
  .callc .cnote{font-size:13px;line-height:1.45;color:var(--t2);margin-top:4px}
  .callc .clv{height:4px;border-radius:999px;background:var(--panel2);overflow:hidden;margin-top:-4px}
  .callc .clv i{display:block;height:100%;width:0;border-radius:999px;background:var(--grad);
    transition:width .14s linear}
  .callc .cwarn{font-size:12.5px;line-height:1.4;color:var(--crit);margin-top:-6px}
  .calls-f{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:14px}
  .recset{margin-bottom:16px;padding:18px 20px}
  .recset-h{display:flex;align-items:flex-start;justify-content:space-between;gap:16px}
  .recset-h b{font-size:15px}
  .recset .hint{margin-top:6px;max-width:62ch}
  .reccell{display:flex;align-items:center;gap:8px;flex-wrap:wrap;cursor:default}
  .reccell .mini svg{width:14px;height:14px;margin-right:5px;vertical-align:-2px}
  .rectag{font-size:12px;color:var(--t2);white-space:nowrap}
  .rectag.ok{color:var(--t2)}
  .rectag.warn{color:var(--warn)}
  .rectag.bad{color:var(--crit)}
  .recaud{height:34px;max-width:260px;vertical-align:middle}
  .note.call .reccell{margin-top:8px}
  .crec{display:flex;align-items:center;gap:6px;font-size:12px;color:var(--crit);margin-right:10px;white-space:nowrap}
  .crec i{width:8px;height:8px;border-radius:50%;background:var(--crit);animation:crecb 1.4s ease-in-out infinite}
  @keyframes crecb{50%{opacity:.25}}
  .calls-f button{height:34px;padding:0 16px;border:0;border-radius:999px;background:var(--panel2);
    color:var(--t2);font:inherit;font-size:13.5px;font-weight:600;cursor:pointer}
  .calls-f button.on{background:var(--t1);color:var(--panel)}
  .calls-t{min-width:820px}
  .calls-t td{vertical-align:middle}
  .calls-t .cwhen span,.calls-t .cwho b,.calls-t .cwho span{white-space:nowrap}
  .calls-t tbody tr{cursor:pointer}
  .calls-t tbody tr:hover td{background:var(--panel2)}
  .calls-t .cwho{display:flex;align-items:center;gap:10px;min-width:0}
  .calls-t .cwho b{display:block;font-weight:600;color:var(--t1)}
  .calls-t .cwho span{display:block;font-size:12px;color:var(--t3)}
  .calls-t .cres{display:inline-flex;align-items:center;gap:6px;white-space:nowrap}
  .calls-t .cres svg{width:15px;height:15px;fill:none;stroke:currentColor;stroke-width:2;
    stroke-linecap:round;stroke-linejoin:round}
  .calls-t .cres.bad{color:var(--crit);font-weight:600}
  .calls-t .cdir{display:block;font-size:12px;color:var(--t3)}
  .calls-t .cwhen b{display:block;font-weight:600;color:var(--t1);white-space:nowrap}
  .calls-t .cwhen span{display:block;font-size:12px;color:var(--t3)}
  .calls-more{display:flex;justify-content:center;margin-top:14px}
  @media (max-width:820px){
    #callDock{left:12px;right:12px;top:12px;bottom:auto;width:auto;max-width:none}
    .csheet input,.csheet textarea{font-size:16px}
    #callDock{max-height:calc(100dvh - 24px);overflow-y:auto}
  }
  /* Кнопка звонка в шапке переписки. */
  #aCall svg{width:18px;height:18px}
  #aCall.live{background:var(--grad);color:var(--on-grad);border-color:transparent}
  /* Переключатель звонков на странице канала. */
  .wacall{display:flex;align-items:flex-start;gap:14px}
  .wacall .wtxt{flex:1;min-width:0}
  .wacall .wtxt b{display:block;font-size:14px;font-weight:700;color:var(--t1)}
  .wacall .wtxt span{display:block;font-size:13px;line-height:1.5;color:var(--t2);margin-top:4px}
  .wacall .sw{flex:none;margin-top:2px}
  /* Отметка о звонке на узком экране: слова переносятся строкой, а не
     сжимаются в столбики по одному слову. */
  .note.call .nh{flex-wrap:wrap;row-gap:2px}
  .note.call .nh span{white-space:nowrap}
  /* ═══ По прототипу: конец ═══ */
</style>
</head>
<body>

<div id="gate">
  <div class="box">
    <div class="mark"><svg viewBox="0 0 100 100" aria-label="Rozmovio"><defs><linearGradient id="gmk" x1="10" y1="8" x2="92" y2="94" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#2F6BFF"/><stop offset="1" stop-color="#7A3CF0"/></linearGradient></defs><path fill-rule="evenodd" fill="url(#gmk)" d="M6 22A16 16 0 0 1 22 6H60A32 32 0 0 1 92 38A28 28 0 0 1 72 64.6L93 90.5A5 5 0 0 1 89 94H67.5A5 5 0 0 1 63.6 92.1L44 67L25.2 91.2A8 8 0 0 1 6 86ZM32 23H62A9 9 0 0 1 71 32V41A9 9 0 0 1 62 50H43L30.5 60.5A1.5 1.5 0 0 1 28 59.4V50.2A9 9 0 0 1 23 42V32A9 9 0 0 1 32 23Z"/></svg></div>

    <div id="stepEmail" class="step">
      <h1>Rozmovio</h1>
      <p data-t>Усе листування з клієнтами — в одному вікні. Введіть робочу пошту, і ми надішлемо код із шести цифр.</p>
      <input id="email" type="email" placeholder="you@company.com" autocomplete="email">
      <div class="err" id="gateErr"></div>
      <div style="margin-top:14px"><button id="ask" data-t>Отримати код</button></div>
      <div class="alt"><a id="toPass" data-t>Увійти паролем</a> · <a id="toSignup" data-t>Створити компанію</a>
        · <a id="toToken" data-t>Вхід за токеном</a></div>
    </div>

    <div id="stepPass" class="step" style="display:none">
      <h1 data-t>Вхід паролем</h1>
      <p data-t>Пароль задається в профілі. Не памʼятаєте — увійдіть кодом з пошти.</p>
      <input id="pEmail" type="email" placeholder="you@company.com" autocomplete="email">
      <input id="pPass" type="password" placeholder="пароль" data-tp autocomplete="current-password"
             style="margin-top:9px">
      <div class="err" id="pErr"></div>
      <div class="row2" style="margin-top:14px">
        <button id="pGo" data-t>Увійти</button>
        <button class="ghost" id="pBack" data-t>Кодом з пошти</button>
      </div>
    </div>

    <div id="stepSignup" class="step" style="display:none">
      <h1 data-t>Нова компанія</h1>
      <p data-t>Чотирнадцять днів безкоштовно. Пароль вигадувати не потрібно — вхід за кодом на пошту.</p>
      <input id="suCompany" placeholder="Назва компанії" data-tp autocomplete="organization">
      <input id="suEmail" type="email" placeholder="you@company.com" autocomplete="email"
             style="margin-top:9px">
      <div class="err" id="suErr"></div>
      <div class="row2" style="margin-top:14px">
        <button id="suGo" data-t>Створити</button>
        <button class="ghost" id="suBack" data-t>Назад</button>
      </div>
    </div>

    <div id="stepCode" class="step" style="display:none">
      <h1 data-t>Код надіслано</h1>
      <p><span data-t>Перевірте пошту</span> <b id="sentTo"></b><span data-t>. Код діє 10 хвилин.</span></p>
      <input id="code" inputmode="numeric" maxlength="6" placeholder="000000" autocomplete="one-time-code">
      <div class="err" id="codeErr"></div>
      <div class="row2" style="margin-top:14px">
        <button id="verify" data-t>Увійти</button>
        <button class="ghost" id="again" data-t>Інша пошта</button>
      </div>
    </div>

    <div id="stepWs" class="step" style="display:none">
      <h1 data-t>Куди входимо?</h1>
      <p data-t>Ця пошта заведена в кількох організаціях.</p>
      <div id="wsList"></div>
    </div>

    <div id="stepToken" class="step" style="display:none">
      <h1 data-t>Вхід за токеном</h1>
      <p>Токен видає команда на сервері:
        <code>docker compose exec api node apps/api/dist/seed.js --name "Компания" --email you@example.com</code>
      </p>
      <input id="tok" type="password" placeholder="eyJhbGciOi..." autocomplete="off">
      <div class="err" id="tokErr"></div>
      <div class="row2" style="margin-top:14px">
        <button id="enter" data-t>Увійти</button>
        <button class="ghost" id="toEmail" data-t>Назад до пошти</button>
      </div>
    </div>

    <div class="foot" data-t>Telegram, Instagram і Messenger в одному вікні — і в картці клієнта в Zoho CRM.</div>
  </div>
</div>

<div id="impbar" style="display:none"></div>
<div id="app" data-view="chats">
  <nav id="rail">
    <div class="logo" id="logo" title="До чатів" data-tt style="cursor:pointer"><svg viewBox="0 0 100 100" aria-label="Rozmovio"><path fill-rule="evenodd" fill="#FFFFFF" d="M6 22A16 16 0 0 1 22 6H60A32 32 0 0 1 92 38A28 28 0 0 1 72 64.6L93 90.5A5 5 0 0 1 89 94H67.5A5 5 0 0 1 63.6 92.1L44 67L25.2 91.2A8 8 0 0 1 6 86ZM32 23H62A9 9 0 0 1 71 32V41A9 9 0 0 1 62 50H43L30.5 60.5A1.5 1.5 0 0 1 28 59.4V50.2A9 9 0 0 1 23 42V32A9 9 0 0 1 32 23Z"/></svg></div>
    <button class="rbtn on" data-view="chats" data-icon="chat" data-t>Чати<span class="cnt" id="railCnt" style="display:none"></span></button>
    <button class="rbtn" data-view="calls" data-icon="phone" id="railCalls" style="display:none" data-t>Дзвінки</button>
    <button class="rbtn" data-view="channels" data-icon="plug" data-admin="1" data-t>Канали</button>
    <button class="rbtn" data-view="bots" data-icon="flow" data-admin="1" data-t>Сценарії</button>
    <button class="rbtn" data-view="replies" data-icon="bolt" data-t>Шаблони</button>
    <button class="rbtn" data-view="reports" data-icon="chart" data-admin="1" data-t>Звіти</button>
    <button class="rbtn" data-view="integrations" data-icon="link" data-admin="1" data-t>Інтеграції</button>
    <button class="rbtn" data-view="owner" data-icon="chart" data-owner="1" style="display:none" data-t>Власник</button>
    <button class="rbtn" data-view="billing" data-icon="card" data-owner="1" style="display:none" data-t>Гроші</button>
    <div class="grow"></div>
    <!-- Обёртка нужна только телефону: там эти четыре значка идут
         строкой, а не столбиком. На широком экране она ничего не
         меняет — обычный блок в колонке. -->
    <div id="railStrip">
      <button class="rbtn rmini" id="themeTitle" data-icon="sun" aria-label="Тема" data-ta></button>
      <button class="rbtn rmini" id="bell" data-icon="bell" aria-label="Звук" data-ta></button>
      <button class="rbtn rmini" id="out" data-icon="exit" aria-label="Вийти" title="Вийти" data-tt data-ta></button>
      <button class="rav" id="ravBtn" data-view="profile"
        aria-label="Налаштування" data-ta>··</button>
    </div>
  </nav>
  <!-- Затемнение под выехавшим рейлом. Лежит рядом с ним, а не внутри:
       внутри оно попало бы под сдвиг рейла и уехало вместе с ним. -->
  <div id="railVeil"></div>

  <div id="list">
    <div class="lhead">
      <div class="top"><button class="burg" id="burgList" data-icon="menu"
          aria-label="Розділи" data-ta></button><b id="listTitle" data-t>Черга</b><span class="wchip" id="waitChip" style="display:none"></span>
        <div class="lacts">
          <button class="iq" id="qToggle" data-icon="queue"
            aria-label="Черга: спершу ті, хто чекає найдовше" data-ta></button>
          <button class="iq" id="fToggle" data-icon="filter"
            aria-label="Фільтри" data-ta></button>
          <button class="iq" id="cardBtn" data-icon="side"
            aria-label="Картка клієнта" data-ta></button>
          <button class="iq dark" id="newConv" data-icon="plus" style="display:none"
            aria-label="Написати першим" data-ta></button>
        </div>
      </div>
      <label class="lsearch" data-icon="search">
        <input id="fQ" placeholder="Пошук за імʼям або телефоном" data-tp autocomplete="off">
        <span class="kbd" id="kQ"></span>
      </label>
      <div class="seg" role="tablist" aria-label="Зріз діалогів">
        <button role="tab" data-seg="open" data-t>Відкриті<span class="n" id="nOpen"></span></button>
        <button role="tab" data-seg="mine" data-t>Мої<span class="n" id="nMine"></span></button>
        <button role="tab" data-seg="free" data-t>Вільні<span class="n" id="nFree"></span></button>
        <button role="tab" data-seg="closed" data-t>Закриті<span class="n" id="nClosed"></span></button>
      </div>
      <div class="filters" id="filters">
        <button class="fbtn" id="fUn"></button>
        <button class="fbtn" id="fCh"></button>
        <button class="fbtn" id="fAs"></button>
        <button class="fbtn" id="fTag"></button>
        <button class="fbtn" id="fSt"></button>
      </div>
      <div class="drill" id="drill" style="display:none"></div>
    </div>
    <div id="convs"></div>
  </div>

  <div id="thread">
    <div class="thead" id="thead"><div class="dim" data-t>Оберіть діалог зліва</div></div>
    <div id="msgs"></div>
    <div class="composer" id="composer" style="display:none"></div>
  </div>

  <aside id="card"><div class="empty" data-t>Картка клієнта зʼявиться, коли відкриєте діалог</div></aside>
  <!-- Подложка и крестик живут рядом с карточкой, а не внутри: карточка
       перерисовывается целиком при каждом обновлении, и всё, что лежит
       в ней, исчезло бы вместе с обработчиками. -->
  <div id="cardVeil"></div>
  <button id="cardX" title="Закрити">×</button>

  <main id="page"></main>
</div>

<!-- Виджет поддержки. Лежит в теле страницы, а не внутри кабинета:
     внутри он попадал в слой кабинета и оказывался под стеной оплаты,
     то есть пропадал на том единственном экране, где он нужен больше
     всего. До входа скрыт. -->
<button id="supBtn" class="off" data-icon="chat" data-tt title="Підтримка"></button>

<div id="toast" role="status" aria-live="polite"></div>


<script>
(function(){
'use strict';

/**
 * Токен доступа.
 *
 * Лежит в localStorage, а не в cookie: страница работает внутри рамки
 * Zoho, а сторонние cookie там режет Safari. Раньше это был
 * sessionStorage — он живёт в пределах одной вкладки, и человек,
 * открывший вторую, попадал на форму входа, хотя только что вошёл.
 * Из sessionStorage тоже читаем: у тех, кто уже вошёл, сеанс не
 * оборвётся на этом обновлении.
 */
function tokenRead(){
  try {
    var v = localStorage.getItem('omnidesk_token');
    if (v) return v;
    // Перенос со старого хранения. Вкладка, открытая до этого
    // обновления, держит токен в sessionStorage — она одна про него и
    // знает. Переписываем в постоянное, чтобы соседние вкладки не
    // встречали форму входа у уже вошедшего человека.
    var old = sessionStorage.getItem('omnidesk_token');
    if (old) { localStorage.setItem('omnidesk_token', old); return old }
    return '';
  } catch(e){ return '' }
}
function tokenWrite(v){
  try {
    if (v) { localStorage.setItem('omnidesk_token', v); sessionStorage.setItem('omnidesk_token', v) }
    else { localStorage.removeItem('omnidesk_token'); sessionStorage.removeItem('omnidesk_token') }
  } catch(e){}
}

var TOKEN = tokenRead();

/** Перевод строки. В этом файле его нельзя написать escape-последовательностью. */
var NL = String.fromCharCode(10);
var current = null, convs = [], timer = null;
var QR = [], CHANNELS = [], USERS = [], ME = null, COUNTS = {};
/* Коллеги для передачи чата. Отдельно от USERS: тот список админский и
   оператору недоступен, а передавать чат должен уметь каждый. */
var MATES = [];
// Подключён ли ИИ: от этого зависит, показывать ли кнопку черновика.
var AI = { ready:false };
// Роль вошедшего. До ответа сервера считаем оператором: показать
// лишнее и убрать — хуже, чем показать нужное чуть позже.
var ROLE = 'agent';
/* В каждом фильтре — список значений, а не одно. «Что у меня в
   Telegram и в WhatsApp» — такой же обычный вопрос, как про один
   канал, и смотреть его в два захода значит держать первый ответ в
   голове. Пустой список означает «все». */
var F = { status:'open', statusId:[], assignee:[], channelId:[], tag:[], q:'', unread:false };
var S = { tab:'profile' };
var replyTo = null;   // сообщение, на которое отвечаем
var pendingFile = null; // выбранный, но ещё не отправленный файл
var pendingVoice = 0;   // это запись голосового: её длина в секундах
var pendingUrl = null;  // ссылка на него для миниатюры; живёт ровно столько же
var noteMode = false;   // поле пишет заметку для своих, а не ответ клиенту
/* Поле пишет SMS: текст уйдёт на телефон клиента мимо канала диалога.
   Отдельный режим, а не галочка у отправки: SMS платное, и отправить
   его вместо обычного ответа по невнимательности не должно получаться. */
var smsMode = false;
var SMS = { ready:false, sender:'' };
/* Нова пошта: подключённые ключи (без самих ключей) и посылки клиента
   открытого диалога. Посылки привязаны к диалогу: при смене разговора
   чужой список показываться не должен ни на секунду. */
var NP = { ready:false, accounts:[], conv:null, data:null, one:null };
/* Начатый звонок: с какой секунды и по какому диалогу. Пока он здесь,
   над полем ответа стоит полоска с вопросом, чем кончилось. Время
   засекаем сами — набор идёт на устройстве оператора, и сколько он
   длился, браузеру узнать неоткуда. */
var callAsk = null;
/* Что умеет этот сервер. Форма, которая не может сработать, хуже
   отсутствующей формы, поэтому карточки подключения спрашивают. */
function canEmailChannel(){ return !!(ME && ME.can && ME.can.emailChannel) }
var el = function(id){ return document.getElementById(id) };

function api(path, opts){
  opts = opts || {};
  return fetch(path, {
    method: opts.method || 'GET',
    headers: Object.assign({ Authorization: 'Bearer ' + TOKEN },
      opts.body ? { 'content-type':'application/json' } : {}),
    body: opts.body ? JSON.stringify(opts.body) : undefined
  }).then(function(r){
    return r.json().catch(function(){ return {} }).then(function(j){
      /* Срок оплаты вышел. Ответ один на все ручки, и разбирать его в
         каждой было бы двадцатью способами показать одно и то же. */
      if (r.status === 402) payWall(j);
      if (!r.ok) throw Object.assign(new Error(j.error || r.status), { payload: j, status: r.status });
      return j;
    });
  });
}


/**
 * Страница оплаты вместо кабинета.
 *
 * Пробный период кончился — работать нельзя, но заплатить можно, и
 * поэтому здесь не сообщение об ошибке, а тот же блок подписки, что в
 * профиле: тарифы, число лицензий, карта и счёт. Человеку, у которого
 * кончился срок, нужно одно действие, и оно должно быть на экране, а не
 * за тремя переходами.
 *
 * Ставится один раз: ответ 402 приходит на каждый опрос списка, и
 * перерисовывать стену каждые три секунды значило бы отбирать у
 * человека и поле ввода, и выбор тарифа.
 */
function payWall(info){
  if (el('wall')) return;
  /* Причина закрытия у стены одна на вид, но разная по смыслу. Срок
     вышел — лечится оплатой, и на экране тарифы. Приостановлено —
     решение человека, и оплата тут ничего не решает: обещать её как
     выход было бы неправдой. */
  var off = info && info.why === 'suspended';
  var w = document.createElement('div');
  w.id = 'wall';
  w.innerHTML = '<div class="wallbox">' +
    (off
      ? L('<h2>Доступ призупинено</h2>') +
        L('<p class="dim">Кабінет вимкнено адміністратором сервісу. Дані на місці — ') +
        L('напишіть нам, і ми розберемося.</p>')
      : L('<h2>Термін доступу вичерпано</h2>') +
        L('<p class="dim">Пробний період завершився') +
        ((info && info.paidUntil) ? ' ' + esc(fmtDate(info.paidUntil)) : '') + '.' +
        L(' Дані на місці й нікуди не дінуться — щоб продовжити роботу, оберіть тариф.</p>')) +
    '<div id="bill" class="card">' + L('<div class="hint">Завантажую...</div>') + '</div>' +
    /* Реквизиты плательщика прямо здесь. Счёт без них не выставить, а
       карточка организации закрыта этой же стеной: человек упирался в
       «виставити рахунок» и шёл за реквизитами в место, куда его не
       пускают. */
    '<div id="wreq"></div>' +
    L('<div class="row2" style="margin-top:10px"><button class="ghost mini" id="wallOut">Вийти</button></div>') +
    '</div>';
  document.body.appendChild(w);
  el('wallOut').onclick = logout;
  /* Написать нам со стены можно тем же кружком в углу, что и из
     кабинета: вторая кнопка с тем же действием на одном экране
     заставляет выбирать там, где выбора нет. */
  billLoad();

  /* Данные организации спрашиваем заново, а не берём из ME: стена
     встаёт и по отказу на рабочей ручке, когда профиль ещё не
     загружен, и реквизиты в этом случае оказались бы пустыми. Ручка
     /me открыта и при закрытом доступе. */
  api('/me').then(function(d){
    ME = d;
    var role = (d && d.user && d.user.role) || 'agent';
    // Оператор не платит за компанию, и реквизиты ему не показываем.
    if (role !== 'owner' && role !== 'admin') return;
    if (!el('wreq')) return;
    el('wreq').innerHTML = reqCard(d.tenant || {});
    wireReq();
  }).catch(function(){});
}

/**
 * Кнопка в состоянии ожидания.
 *
 * Отдельная функция, а не пара строк на месте: раньше кнопки просто
 * блокировались, и при медленной сети между нажатием и результатом
 * не происходило ничего — люди жмут второй раз.
 */
function busy(node, on){
  if (!node) return;
  node.classList.toggle('busy', !!on);
  node.disabled = !!on;
}

function esc(s){
  return String(s == null ? '' : s).replace(/[&<>"']/g, function(ch){
    return { '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[ch];
  });
}

/**
 * Локаль для дат. Берётся из выбранного языка: интерфейс по-польски с
 * датой «14 августа» выглядит как недоделка, и это она и есть.
 */
function locale(){
  return LANG === 'en' ? 'en-GB' : LANG === 'pl' ? 'pl-PL' : 'uk-UA';
}

function fmtTime(iso){
  if (!iso) return '';
  var d = new Date(iso), now = new Date();
  return d.toDateString() === now.toDateString()
    ? d.toLocaleTimeString(locale(),{hour:'2-digit',minute:'2-digit'})
    : d.toLocaleDateString(locale(),{day:'2-digit',month:'2-digit'});
}

/* Сколько прошло: «щойно», «5 хв тому», «3 год тому», «2 дн тому».
   Для подписей вроде «останнє повідомлення …», где точное время
   читать незачем, а давность — как раз то, что нужно. */
function agoText(iso){
  var ms = Date.now() - new Date(iso).getTime();
  if (!(ms > 60000)) return L('щойно');
  var m = Math.floor(ms / 60000);
  if (m < 60) return m + L(' хв тому');
  var h = Math.floor(m / 60);
  if (h < 24) return h + L(' год тому');
  return Math.floor(h / 24) + L(' дн тому');
}

/* Подпись дня в ленте. «Сьогодні» и «Вчора» словами, дальше — дата без
   года, пока год тот же: год в подписи каждого дня читается как часть
   номера, а не как сведение. */
function dayLabel(iso){
  var d = new Date(iso), now = new Date();
  var day = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  var today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  var diff = Math.round((today - day) / 86400000);
  if (diff === 0) return L('Сьогодні');
  if (diff === 1) return L('Вчора');
  return d.toLocaleDateString(locale(), d.getFullYear() === now.getFullYear()
    ? { day:'numeric', month:'long' }
    : { day:'numeric', month:'long', year:'numeric' });
}

function sameDay(a, b){
  if (!a || !b) return false;
  var x = new Date(a), y = new Date(b);
  return x.toDateString() === y.toDateString();
}

/* В ленте день сказан подписью сверху, поэтому у сообщения — только
   часы и минуты. Дата в каждом пузыре повторяла подпись и отнимала
   место у самой важной части меты: «доставлено» или «прочитано». */
function clockTime(iso){
  if (!iso) return '';
  return new Date(iso).toLocaleTimeString(locale(), { hour:'2-digit', minute:'2-digit' });
}

function fmtDate(iso){
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString(locale(),{day:'2-digit',month:'long',year:'numeric'});
}

var CH = { telegram_bot:'Telegram', telegram_business:'Telegram Business',
  telegram_user:L('Telegram номерний'), whatsapp_cloud:'WhatsApp', whatsapp:'WhatsApp',
  whatsapp_user:L('WhatsApp номерний'), instagram:'Instagram',
  messenger:'Messenger', viber_business:L('Viber для бізнесу'), rozetka:'Rozetka', prom:'Prom.ua', webchat:L('Чат на сайті'),
  viber_user:L('Viber номерний'), custom:L('Власний канал'),
  messenger_comments:L('Facebook, коментарі'), instagram_comments:L('Instagram, коментарі'),
  email:L('Пошта') };

/* Комментарии — отдельный канал у той же страницы, и отличаются они не
   значком, а правилами: под постом отвечают всем сразу. */
function isComments(t){ return t === 'messenger_comments' || t === 'instagram_comments' }

var ROLES = { owner:L('Власник'), admin:L('Адміністратор'), agent:L('Оператор'), viewer:L('Спостерігач') };

/* Почему не дошло — словами, когда причина известна и от оператора
   что-то зависит: набрать другой номер, уточнить нік. */
function failWhy(m){
  var r = m && m.failure && m.failure.reason;
  return r === 'phone_not_on_telegram' ? L('номера немає в Telegram або пошук за номером заборонено')
    : r === 'username_not_found' ? L('такого імені користувача в Telegram немає')
    : r === 'username_not_user' ? L('під цим іменем канал, група або бот, а не людина')
    : '';
}

function statusLabel(s){
  return { pending:L('надсилається'), sent:L('надіслано'), delivered:L('доставлено'),
           read:L('прочитано'), failed:L('не доставлено') }[s] || s;
}

/** Окно ответа считаем на клиенте — лишний запрос ради этого не нужен. */
/*
 * Открыто ли окно ответа.
 *
 * Пустой срок значил «окна нет, пиши что хочешь» — и это верно для
 * каналов, где окна нет вовсе. Но у WhatsApp пустой срок означает
 * ровно обратное: окно есть, а клиент в этом диалоге ещё не писал
 * ни разу. Так выглядит разговор, который начинаем мы сами.
 *
 * Оператор получал обычное поле ответа, писал текст, и сервер его не
 * принимал: там проверка правильная и вне окна пропускает только
 * шаблон. Поле, которое не работает, хуже закрытого поля.
 *
 * Неизвестный тип окна считаем отсутствующим: так было раньше, и
 * закрывать из-за него каналы, у которых окна нет, нельзя.
 */
function windowState(c){
  if (!c || !c.window_type || c.window_type === 'none') return { open:true };
  if (!c.window_expires_at) return { open:false };
  var left = new Date(c.window_expires_at) - new Date();
  if (left <= 0) return { open:false };
  var h = Math.floor(left/3600000), m = Math.floor(left%3600000/60000);
  return { open:true, left: h > 0 ? h + L(' год ') + m + L(' хв') : m + L(' хв') };
}

/* Как назвать чат в списке.

   Имени у собеседника может не быть вовсе: номерной WhatsApp заводит
   контакт исходящим с телефона, и до первого ответа клиента имя
   неизвестно. Телефон в этом случае лучше, чем «Без імені»: несколько
   безымянных чатов подряд выглядели одним и тем же человеком, и
   открыть нужный можно было только наугад. */
function convName(c){
  return c.display_name || c.phone_e164 || L('Без імені');
}

function initials(name){
  var s = String(name || '?').trim();
  if (!s) return '?';
  /* Кавычки и знаки в буквы не идут: у «Школа «Крок»» в кружке стояло
     «Ш«», а у номера телефона — плюс. */
  var junk = '«»“”„"()[]{}.,!?#@*_+/|:;<>-';
  var clean = function(w){
    var o = '';
    for (var i = 0; i < w.length; i++){
      var ch = w.charAt(i);
      if (junk.indexOf(ch) < 0 && ch !== "'") o += ch;
    }
    return o;
  };
  var parts = s.split(' ').map(clean).filter(Boolean);
  if (!parts.length) return '?';
  return (parts.length > 1 ? parts[0].charAt(0) + parts[1].charAt(0) : parts[0].slice(0,2)).toUpperCase();
}

/* Цвет аватара выводится из имени, а не назначается случайно: один
   и тот же клиент всегда одного цвета, и список читается взглядом.
   Тон светлый, буквы — тот же тон, только тёмный: два десятка плотных
   цветных кружков в списке спорили с синим, цветом действия, и первым
   в строке замечался кружок, а не имя. */
function avatarHue(seed){
  var s = String(seed || ''), sum = 0;
  for (var i = 0; i < s.length; i++) sum = (sum * 31 + s.charCodeAt(i)) % 360;
  return sum;
}

function avatarColor(seed){ return 'hsl(' + avatarHue(seed) + ' 64% 92%)' }

function avStyle(seed){
  var h = avatarHue(seed);
  return 'background-color:hsl(' + h + ' 64% 92%);color:hsl(' + h + ' 52% 30%)';
}

/* ══════════════ Список диалогов ══════════════ */

var lastList = null;

/* Очередь можно выключить. Тогда список открытых — обычная лента: без
   групп, свежее сверху. Кому-то очередь — рабочий порядок, а кому-то
   привычнее видеть наверху последний разговор; спорить с привычкой
   оператора кабинету незачем. Выбор живёт в браузере: это вкус одного
   человека, а не настройка компании. */
var QUEUE = (function(){ try { return localStorage.getItem('rz.queue') !== '0' } catch(e){ return true } })();
function paintQueue(){
  var t = el('listTitle'), b = el('qToggle');
  if (t) t.textContent = L(QUEUE ? 'Черга' : 'Чати');
  if (b) b.classList.toggle('on', QUEUE);
}

function query(){
  /* Ищем во всех диалогах, а не в выбранном срезе: человек ищет
     разговор, а не разговор среди открытых, и «ничего не знайдено»
     при закрытой неделю назад переписке — это неправда. Срез на время
     поиска гаснет, чтобы не обещать обратного. */
  var p = ['status=' + encodeURIComponent(F.q ? 'all' : F.status)];
  if (F.assignee.length) p.push('assignee=' + encodeURIComponent(F.assignee.join(',')));
  if (F.channelId.length) p.push('channelId=' + encodeURIComponent(F.channelId.join(',')));
  if (F.tag.length) p.push('tag=' + encodeURIComponent(F.tag.join(',')));
  if (F.statusId.length) p.push('statusId=' + encodeURIComponent(F.statusId.join(',')));
  if (F.unread){
    p.push('unread=1');
    // Открытый диалог уже прочитан — в списке он остаётся, пока открыт.
    if (current) p.push('keep=' + encodeURIComponent(current));
  }
  if (DRILL) p.push('id=' + encodeURIComponent(DRILL));
  if (F.q) p.push('q=' + encodeURIComponent(F.q));
  if (!QUEUE) p.push('order=recent');
  return '/conversations?' + p.join('&');
}

/*
 * Сколько клиент ждёт.
 *
 * Ждёт тот, за кем последнее слово: сервер отдаёт момент его первого
 * сообщения после нашего ответа. Раньше «ждёт» считалось по
 * непрочитанному и только после четверти часа — и стоило открыть
 * диалог, не ответив, как он переставал значиться ожидающим.
 *
 * Время идёт на экране само, раз в секунду, и в разметку списка не
 * попадает: иначе список перерисовывался бы целиком на каждый тик, а
 * он сравнивает разметку как раз затем, чтобы этого не делать.
 *
 * Оранжевым таймер становится, когда ждут дольше обещанного. Обещание
 * берётся из настроек компании; не обещали ничего — через четверть
 * часа, как было раньше.
 */
var WAIT_FROM = 15 * 60000;
var PROMISE = 0;
var waitTimer = null;

function waitText(ms){
  var sec = Math.max(0, Math.floor(ms / 1000));
  if (sec < 3600){
    var r = sec % 60;
    return Math.floor(sec / 60) + ':' + (r < 10 ? '0' : '') + r;
  }
  var h = Math.floor(sec / 3600);
  if (h < 24) return h + L(' год') + ' ' + Math.floor(sec % 3600 / 60) + L(' хв');
  return Math.floor(h / 24) + L(' дн');
}

function waitHot(ms){
  return ms > (PROMISE > 0 ? PROMISE * 60000 : WAIT_FROM);
}

function tickWaits(){
  var now = Date.now();
  var nodes = document.querySelectorAll('.wt[data-since]');
  for (var i = 0; i < nodes.length; i++){
    var n = nodes[i];
    var ms = now - new Date(n.getAttribute('data-since')).getTime();
    var t = waitText(ms);
    if (n.textContent !== t) n.textContent = t;
    n.classList.toggle('hot', waitHot(ms));
  }
}

/* Непрочитанное у разговора, где последнее слово за нами: редкость, но
   бывает — клиент поставил реакцию или прислал файл без текста. */
function mark(c){
  return c.unread_count > 0 ? '<span class="badge">' + c.unread_count + '</span>' : '';
}

function renderList(){
  if (!convs.length){
    lastList = null;
    el('convs').innerHTML = '<div class="empty">' +
      (F.q ? L('Нічого не знайдено.') : F.unread ? L('Немає непрочитаних') : L('Поки порожньо.<br>Напишіть своєму боту — діалог зʼявиться тут.')) +
      '</div>';
    return;
  }

  /* Очередь делится на три полки: кто ждёт ответа, где ответ за
     клиентом и хвост — без ответа больше трёх дней. Порядок задаёт
     сервер: среди ждущих первым стоит тот, кто ждёт дольше всех, хвост
     внизу. В закрытых и в поиске групп нет: там ищут разговор, а не
     решают, кому отвечать. */
  var queue = QUEUE && !F.q && F.status === 'open';
  var isStale = function(c){ return !c.waiting_since && !!c.unanswered_since };
  var nWait = 0, nStale = 0;
  convs.forEach(function(c){ if (c.waiting_since) nWait++; else if (isStale(c)) nStale++ });
  var headWait = false, headRest = false, headStale = false;

  var html = convs.map(function(c){
    var group = '';
    var stale = isStale(c);
    if (queue && (nWait || nStale)){
      if (c.waiting_since && !headWait){
        headWait = true;
        group = '<div class="qgrp">' + L('Чекають на відповідь') + '<span>' + nWait + '</span></div>';
      }
      if (!c.waiting_since && !stale && !headRest){
        headRest = true;
        group = '<div class="qgrp">' + L('Відповідь за клієнтом') +
          '<span>' + (convs.length - nWait - nStale) + '</span></div>';
      }
      if (stale && !headStale){
        headStale = true;
        group = '<div class="qgrp" title="' + L('Клієнт написав останнім понад три дні тому') + '">' +
          L('Давно без відповіді') + '<span>' + nStale + '</span></div>';
      }
    }
    var unread = c.unread_count > 0;
    var who = c.assignee_name || c.assignee_email;
    /* Ответили и ждём клиента. Вместо времени — плашка «відповіли»:
       про такой разговор важно одно — что он не висит на нас. Само
       время осталось в подсказке. */
    var answered = !c.waiting_since && c.status !== 'resolved' && c.last_direction === 'out';
    /* Третья строка — только когда в ней есть что сказать. Пустая
       строка меток в каждом диалоге забирала по десять точек высоты
       на списке из тридцати строк: полтора диалога. */
    var chips =
      statusChip(c) +
      /* Название сети ушло в значок на аватарке. Остаётся то, чего
         значком не сказать: комментарии под постом — это не личная
         переписка, и оператор должен видеть это до того, как ответит
         всем сразу. */
      (isComments(c.channel_type) ? L('<span class="chip">коментарі</span>') : '') +
      (who ? '<span class="chip who">' + esc(who) + '</span>' : '') +
      (c.tags || []).map(function(t){ return '<span class="chip">' + esc(t) + '</span>' }).join('');
    var marks = chips ? '<div class="r3">' + chips + '</div>' : '';
    return group + '<div class="conv' + (current === c.id ? ' on' : '') + (unread ? ' unread' : '') +
      (c.waiting_since ? ' waiting' : '') + (answered ? ' answered' : '') + (stale ? ' stale' : '') +
      '" data-id="' + c.id + '">' +
      chAvatar(c.channel_type, c.contact_id, c.display_name || c.phone_e164) +
      '<div class="body">' +
        '<div class="r1"><span class="nm">' + esc(convName(c)) + '</span>' +
        (c.waiting_since
          ? '<span class="wt" data-since="' + esc(c.waiting_since) + '" title="' +
            L('Клієнт чекає на відповідь') + '"></span>'
          : answered
          ? '<span class="tm ok" title="' + esc(fmtTime(c.last_message_at)) + '">' +
            L('відповіли') + '</span>'
          : '<span class="tm">' + esc(fmtTime(c.last_message_at)) + '</span>') + '</div>' +
        '<div class="r2"><span class="pv">' +
          (c.last_direction === 'out' ? '<i>' + L('Ви:') + ' </i>' : '') +
          esc(c.preview || '') + '</span>' +
          (c.waiting_since ? '' : mark(c)) + '</div>' +
        marks +
      '</div></div>';
  }).join('');

  // Перерисовываем только при реальном изменении: опрос идёт раз в три
  // секунды, и безусловная замена сбрасывала бы прокрутку под руками.
  if (html === lastList) return;
  lastList = html;

  var box = el('convs');

  // Где каждая строка стоит сейчас — снимаем до перерисовки: после неё
  // старых узлов уже нет, и сравнивать будет не с чем. Заодно
  // запоминаем счётчик непрочитанных: он меняется чаще всего, и
  // именно его изменение человек должен заметить.
  var was = {};
  var cnt = {};
  Array.prototype.forEach.call(box.querySelectorAll('.conv'), function(n){
    was[n.dataset.id] = n.getBoundingClientRect().top;
    var b = n.querySelector('.badge');
    cnt[n.dataset.id] = b ? b.textContent : '';
  });
  // Замена содержимого сбрасывает прокрутку, если список стал короче.
  var keep = box.scrollTop;

  box.innerHTML = html;
  box.scrollTop = keep;
  paintAvatars();
  tickWaits();

  Array.prototype.forEach.call(box.children, function(node){
    var id = node.dataset.id;
    if (!id) return;
    node.onclick = function(){ openConv(id) };

    var b = node.querySelector('.badge');
    if (b && b.textContent !== cnt[id]) b.classList.add('pop');

    // Строки не было — значит диалог новый, и он приезжает сверху,
    // а не возникает из ничего посреди списка.
    if (was[id] === undefined){ node.classList.add('enter'); return }

    var d = was[id] - node.getBoundingClientRect().top;
    if (Math.abs(d) < 1) return;
    // Ставим строку обратно на старое место без перехода и отпускаем
    // только следующим кадром: переход должен начаться оттуда, где
    // строка была, а не оттуда, где она уже оказалась.
    node.style.transform = 'translateY(' + d + 'px)';
    requestAnimationFrame(function(){
      node.classList.add('flip');
      node.style.transform = '';
      // Класс снимается после приезда: постоянный переход на transform
      // мешал бы следующей перестановке начаться с чистого места.
      setTimeout(function(){ node.classList.remove('flip') }, 400);
    });
  });
}

function renderCounts(){
  /* Ноль не пишем: «Вільні 0» и «Вільні» говорят одно и то же, но
     первое выглядит как найденное число, а второе — как пустая полка. */
  var n = { nOpen:COUNTS.open, nMine:COUNTS.mine, nFree:COUNTS.unassigned, nClosed:COUNTS.closed };
  Object.keys(n).forEach(function(k){
    if (el(k)) el(k).textContent = Number(n[k]) > 0 ? n[k] : '';
  });
  PROMISE = Number(COUNTS.promise_minutes || 0);
  var w = Number(COUNTS.waiting || 0);
  var chip = el('waitChip');
  if (chip){
    chip.style.display = w > 0 ? '' : 'none';
    chip.textContent = w + (w === 1 ? L(' чекає') : L(' чекають'));
  }
  tickWaits();
  var u = Number(COUNTS.unread || 0);
  if (el('fUn') && !F.unread) el('fUn').textContent = L('Непрочитані') + (u > 0 ? ' · ' + (u > 99 ? '99+' : u) : '');
  el('railCnt').style.display = u > 0 ? 'block' : 'none';
  el('railCnt').textContent = u > 99 ? '99+' : u;
}

function currentConv(){
  return convs.filter(function(x){ return x.id === current })[0] || null;
}

/* ══════════════ Переписка ══════════════ */

var lastThread = null;

/*
 * Что из ленты человек уже видел.
 *
 * Лента перерисовывается целиком, как только изменилось хоть одно
 * сообщение, — так дешевле и надёжнее. Но «перерисовалось» и
 * «появилось» для глаза не одно и то же: анимировать надо только
 * второе. Здесь и лежит разница между ними.
 */
var msgSeen = {};
var threadFirst = true;

function openConv(id, fromHistory){
  current = id;
  lastThread = null;
  msgSeen = {};
  threadFirst = true;
  replyTo = null;
  dropPending();
  noteMode = false;
  smsMode = false;
  el('app').classList.add('thread-open');
  // Открытый диалог — это шаг в истории браузера. Без него жест «назад»
  // на телефоне уводит с сайта целиком, хотя человек ждал возврата к
  // списку чатов.
  if (!fromHistory) {
    try { history.pushState({ conv:id }, '', location.pathname + location.search) } catch (e) {}
  }
  renderList();
  renderHead();
  loadThread();
  loadCard();
  // Открыли — значит прочитали. Счётчик гасим сразу, не дожидаясь опроса.
  api('/conversations/' + id, { method:'PATCH', body:{ read:true } })
    .then(refresh).catch(function(){});
}

/**
 * Карточка клиента на узком экране.
 *
 * Выдвигается поверх переписки и закрывается тремя способами: крестиком,
 * нажатием мимо и клавишей Escape. Три, потому что это окно поверх
 * содержимого: человек закрывает его тем движением, которое привык
 * делать, а не тем, которое мы придумали.
 *
 * Обработчик Escape вешается и снимается вместе с самой панелью:
 * висящий всё время слушатель перехватывал бы Escape у остальных окон.
 */
function cardDrawer(on){
  var app = el('app');
  if (!app) return;
  app.classList.toggle('card-open', !!on);
  if (on) document.addEventListener('keydown', cardEsc);
  else document.removeEventListener('keydown', cardEsc);
}

function cardEsc(ev){ if (ev.key === 'Escape') cardDrawer(false) }

function renderHead(){
  var c = currentConv();
  if (!c){ el('thead').innerHTML = L('<div class="dim">Виберіть діалог ліворуч</div>'); return }

  var w = windowState(c);
  var closed = c.status === 'resolved';
  var mine = ME && ME.user && c.assignee_id === ME.user.id;

  /* Подпись под именем отвечает на один вопрос: можно ли писать.
     «У мережі» в макете здесь нарисовано с чужих скриншотов — ни
     Telegram, ни Instagram, ни WhatsApp присутствия клиента нам не
     отдают, и зелёная точка «в сети» была бы выдумкой. Показываем то,
     что знаем точно и что решает дело: открыто ли окно ответа и
     сколько его осталось. */
  var where = w.open
    ? (w.left ? L('<span class="open">вікно ще ') + esc(w.left) + '</span>' : '')
    : L('<span>вікно закрито</span>');

  el('thead').innerHTML =
    L('<button class="ghost mini back" id="aBack" title="До списку чатів">← Чати</button>') +
    '<div class="who" id="aCard">' +
      chAvatar(c.channel_type, c.contact_id, c.display_name || c.phone_e164) +
      '<div style="min-width:0"><div class="nm">' + esc(c.display_name || L('Без імені')) + '</div>' +
      '<div class="sub">' + chMark(c.channel_type) +
        '<span>' + esc(CH[c.channel_type] || c.channel_type) + '</span>' +
        (c.phone_e164 ? '<span class="sep"></span><span>' + esc(c.phone_e164) + '</span>' : '') +
        (where ? '<span class="sep"></span>' + where : '') +
      '</div></div>' +
    '</div>' +
    '<div class="acts">' +
      /* На телефоне в строку помещается два действия, а их пять. В эту
         обёртку убрано то, к чему тянутся реже; на широком экране она
         прозрачна, и порядок там задан числами в стилях — шапка
         осталась ровно прежней.

         Снаружи остаются «Взяти собі» и статус: первое — самое частое
         действие смены, второе — то, что меняют сразу после него.
         Спрячь статус за вторым касанием, и его перестанут ставить
         вовсе. */
      ((c.channel_type === 'whatsapp' || c.channel_type === 'telegram_user') && callChannelOn(c.channel_id)
        ? '<button class="ghost mini iq' +
          (CALL.id && CALL.last && CALL.last.conversationId === c.id ? ' live' : '') +
          '" id="aCall" title="' + L('Подзвонити') + '" aria-label="' +
          L('Подзвонити') + '"' + (CALL.busy || CALL.id ? ' disabled' : '') + '>' +
          icon('phone') + '</button>'
        : '') +
      '<div class="amore" id="aMore">' +
      /* Кнопка звонка вернулась — и теперь это голос в кабинете, а
         не набор номера на устройстве оператора. Есть она только там,
         где звонить действительно можно: диалог номера WhatsApp
         Business, на котором звонки включены. В остальных каналах её
         нет вовсе, как и раньше: серая кнопка «нельзя» сообщала бы об
         этом каждый раз заново.
         Стоит вне «…»: во время разговора с клиентом до неё тянутся
         сразу, а не вторым касанием. */
      /* Передача конкретному человеку. Списком, а не поиском: операторов
         в смене единицы, и выпадающий список честнее показывает, что
         выбор невелик. */
      '<select class="asel" id="aWho" title="' + L('Відповідальний') + '">' +
        L('<option value="">Без відповідального</option>') +
        MATES.map(function(u){
          return '<option value="' + u.id + '"' + (c.assignee_id === u.id ? ' selected' : '') +
            '>' + esc(u.name) + '</option>';
        }).join('') +
      '</select>' +
      /* Под постом бот молчит всегда: автоответ на глазах у всей ленты —
         не та неожиданность, которую включают переключателем. Кнопки нет
         вовсе: выключатель, который ничего не выключает, хуже её отсутствия. */
      (isComments(c.channel_type)
        ? ''
        : '<button class="ghost mini" id="aBot" title="' + esc(botState(c).why) + '">' +
          icon('bot') + L('Бот <span class="bdot') +
          (botState(c).on ? ' live' : '') + '"></span></button>') +
      /* Закрыть — галочка без подписи: действие частое, значок у него
         один на весь кабинет, а слово занимало место синей кнопки.
         Открыть заново — наоборот, словами: это редкое действие, и
         значок «открыть» пришлось бы угадывать. */
      (closed
        ? L('<button class="ghost mini" id="aClose">Відкрити заново</button>')
        : '<button class="ghost mini iq" id="aClose" title="' + L('Закрити чат') +
          '" aria-label="' + L('Закрити чат') + '">' + icon('check') +
          L('<span>Закрити чат</span>') + '</button>') +
      '</div>' +
      /* Свой статус. Списком, а не в меню: это то, что оператор меняет
         чаще всего остального в шапке, и прятать его за вторым щелчком
         значит, что статусы не будут ставить. Когда статусов не
         завели — списка нет вовсе. */
      (STATUSES.length
        ? '<select class="asel" id="aSt" title="' + L('Статус діалогу') + '">' +
            L('<option value="">Без статусу</option>') +
            STATUSES.map(function(t){
              return '<option value="' + esc(t.id) + '"' +
                (c.status_id === t.id ? ' selected' : '') + '>' + esc(t.name) + '</option>';
            }).join('') +
          '</select>'
        : '') +
      (mine ? '' : L('<button class="mini take" id="aTake">Взяти собі</button>')) +
      '<button class="ghost mini iq amorebtn" id="aMoreBtn" title="' + L('Ще') +
        '" aria-label="' + L('Ще') + '">' + icon('dots') + '</button>' +
    '</div>';

  /* «…» открывает список и закрывает его же. Закрывается он и сам:
     касанием мимо и клавишей Escape — как любое окошко поверх
     страницы. Слушатель на документе один и живёт всё время: шапка
     перерисовывается при каждом обновлении, и слушатель, повешенный
     здесь, копился бы с каждой перерисовкой. */
  if (el('aMoreBtn')) el('aMoreBtn').onclick = function(e){
    e.stopPropagation();
    el('thead').classList.toggle('more-on');
  };

  if (el('aCall')) el('aCall').onclick = function(){ callStart(c.id) };

  if (el('aTake')) el('aTake').onclick = function(){
    if (ME && ME.user) patchConv({ assigneeId: ME.user.id });
  };
  if (el('aWho')) el('aWho').onchange = function(){
    var to = this.value || null;
    patchConv({ assigneeId: to }).then(function(){
      var who = MATES.filter(function(u){ return u.id === to })[0];
      toast(to ? L('Передано: ') + (who ? who.name : '') : L('Знято відповідального'));
    });
  };
  if (el('aSt')) el('aSt').onchange = function(){
    var to = this.value || null;
    var st = to ? statusById(to) : null;
    patchConv({ statusId: to }).then(function(){
      /* Говорим не «статус змінено», а что с диалогом стало: закрытый
         статус уносит его из «Відкритих», и без подсказки это выглядит
         как потеря переписки. */
      toast(!st ? L('Статус знято')
        : st.kind === 'closed' ? L('Статус: ') + st.name + L(' · чат закрито')
        : L('Статус: ') + st.name);
    });
  };
  paintAvatars();
  if (el('aBot')) el('aBot').onclick = function(){ patchConv({ botEnabled: !c.bot_enabled }) };
  el('aClose').onclick = function(){
    var closing = !closed;
    patchConv({ status: closing ? 'resolved' : 'open' }).then(function(){
      // Закрытый чат исчезает из «Открытых» — это правильно, но без
      // подсказки выглядит как потеря переписки. Говорим, где он теперь.
      if (closing) toast(L('Чат закрито. Він у вкладці «Закриті» і повернеться у «Відкриті», як тільки клієнт напише.'));
    });
  };
  el('aBack').onclick = backToList;
  if (el('aCard')) el('aCard').onclick = function(){ cardDrawer(true) };
}

/** Возврат к списку. На узком экране список и переписка не помещаются вместе. */
function backToList(){
  // Если диалог открывали мы и шаг в истории наш — уходим через историю:
  // тогда экранная кнопка и жест «назад» делают одно и то же, а лишние
  // шаги не копятся.
  if (history.state && history.state.conv) { history.back(); return }
  closeThread();
}

function closeThread(){
  el('app').classList.remove('thread-open');
  // Ушли из переписки — панель клиента закрывается вместе с ней:
  // висеть поверх списка чатов ей незачем.
  cardDrawer(false);
}

/**
 * Жест «назад» на телефоне.
 *
 * Возврат из диалога — в список, а не из приложения. Если в истории
 * лежит другой диалог (человек листал несколько), открываем его.
 */
window.addEventListener('popstate', function(e){
  var st = e.state || {};
  if (st.conv) { if (st.conv !== current) openConv(st.conv, true); return }
  closeThread();
});

/**
 * Высота окна на телефоне.
 *
 * iOS не уменьшает окно, когда открывается клавиатура: она просто
 * закрывает нижнюю часть страницы вместе с полем ответа. visualViewport
 * знает настоящую видимую высоту — по ней и живём.
 */
/** Телефон. Ширина, а не «мобильность»: подписи считаем по месту. */
function narrow(){ return window.innerWidth <= 820 }

/**
 * Подгонка под клавиатуру на телефоне.
 *
 * Одной высоты мало, и это главное, что тут надо понимать. Когда на iOS
 * выезжает клавиатура, окно страницы не уменьшается: Safari оставляет
 * его прежним и ПРОКРУЧИВАЕТ, чтобы показать поле ввода. Приложение при
 * этом уезжает вверх, под адресную строку, а нижняя часть — вместе с
 * полем ответа — оказывается за клавиатурой.
 *
 * Поэтому три вещи сразу: страница закреплена и не прокручивается,
 * высота берётся у visualViewport (он знает видимую часть), и весь
 * каркас сдвигается на offsetTop — ровно настолько, насколько Safari
 * увёл окно. Тогда поле ответа стоит над клавиатурой, а не под ней.
 */
function fitHeight(){
  var vv = window.visualViewport;
  var app = el('app');
  if (!vv || !app) return;

  // На широком экране высотой распоряжается вёрстка: снимаем свою.
  if (window.innerWidth > 820){
    app.style.height = '';
    app.style.transform = '';
    return;
  }

  // Высоту перехватываем ТОЛЬКО пока открыта клавиатура. В остальное
  // время ею распоряжается вёрстка (100dvh): в приложении на домашнем
  // экране visualViewport не считает нижнюю безопасную зону, и снизу
  // оставалась пустая полоса высотой с эту зону.
  var keyboard = vv.height < window.innerHeight - 120;
  if (!keyboard){
    app.style.height = '';
    app.style.transform = '';
    return;
  }

  app.style.height = Math.round(vv.height) + 'px';
  var off = Math.round(vv.offsetTop || 0);
  app.style.transform = off ? 'translateY(' + off + 'px)' : '';

  // Клавиатура выехала — последнее сообщение должно остаться на виду.
  var box = el('msgs');
  if (box) box.scrollTop = box.scrollHeight;
}

if (window.visualViewport){
  window.visualViewport.addEventListener('resize', fitHeight);
  window.visualViewport.addEventListener('scroll', fitHeight);
}
window.addEventListener('orientationchange', function(){ setTimeout(fitHeight, 250) });

/*
 * Фокус в поле. Safari к этому моменту ещё не сообщил новую высоту:
 * клавиатура выезжает с задержкой и анимацией. Поэтому пересчитываем
 * несколько раз подряд — дешевле, чем поймать единственный верный
 * момент, которого у разных версий iOS нет.
 */
document.addEventListener('focusin', function(e){
  var t = e.target;
  if (!t || (t.tagName !== 'TEXTAREA' && t.tagName !== 'INPUT')) return;
  [80, 250, 500].forEach(function(ms){ setTimeout(fitHeight, ms) });
});

document.addEventListener('focusout', function(){
  // Клавиатура ушла — окно должно вернуться на место. Без этого
  // страница остаётся прокрученной, и сверху висит пустая полоса.
  setTimeout(function(){ window.scrollTo(0, 0); fitHeight() }, 120);
});

var toastTimer = null;
function toast(text){
  var t = el('toast');
  t.textContent = text;
  t.classList.add('on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(function(){ t.classList.remove('on') }, 5000);
}

/**
 * Кабинет открыт внутри чужой страницы — веб-вкладкой в Zoho CRM.
 *
 * Спросить об этом у родителя нельзя: он на другом домене, и браузер
 * бросает исключение на любое обращение к нему. Само исключение и есть
 * ответ — к своему окну доступ не закрывают.
 */
var IN_FRAME = (function(){
  try { return window.self !== window.top } catch (e) { return true }
})();

/**
 * Уйти на чужой адрес: вход в Zoho, Facebook, Pipedrive, страница оплаты.
 *
 * В обычной вкладке это переход на месте. Внутри рамки так нельзя:
 * страницы входа запрещают показывать себя в рамке, и на месте кабинета
 * человек увидел бы серый прямоугольник без единого слова. Там
 * открываем новую вкладку, а кабинет остаётся где был.
 *
 * Отвечает, ушла ли эта страница: если нет, кнопку надо вернуть в
 * рабочее состояние — иначе она крутится вечно.
 */
function leave(url){
  if (!IN_FRAME){ location.href = url; return true }
  var w = null;
  try { w = window.open('', '_blank') } catch (e) {}
  if (!w){
    toast(L('Браузер не дав відкрити нову вкладку. Дозвольте спливаючі вікна для Rozmovio.'));
    return false;
  }
  // Чужой странице незачем держать ссылку на наше окно.
  try { w.opener = null } catch (e) {}
  w.location.href = url;
  toast(L('Продовжуйте в новій вкладці, що відкрилась.'));
  return false;
}

/**
 * Состояние бота в этом диалоге.
 *
 * Бот может молчать по трём разным причинам, и для оператора это
 * три разные ситуации. «Выключен» — он сам так решил. «Пауза» —
 * временно, само пройдёт. «Вкл» — работает. Без этого различия
 * молчащий бот выглядит сломанным.
 */
function botState(c){
  if (!c.bot_enabled) return { on:false, label:L('вимк'), why:L('Автовідповіді вимкнені для цього діалогу') };
  if (c.assignee_id) return { on:false, label:L('пауза'), why:L('У діалогу є відповідальний — бот не втручається') };
  if (c.human_replied_at && (new Date() - new Date(c.human_replied_at)) < 30*60*1000) {
    return { on:false, label:L('пауза'), why:L('Оператор відповідав менше 30 хвилин тому. Бот увімкнеться сам') };
  }
  return { on:true, label:L('увімк'), why:L('Бот відповідає на відповідні повідомлення') };
}

function patchConv(body){
  if (!current) return Promise.resolve();
  return api('/conversations/' + current, { method:'PATCH', body: body })
    .then(function(){ return refresh() })
    .then(function(){ renderHead() })
    .catch(showErr);
}

function loadThread(){
  if (!current) return;
  api('/conversations/' + current + '/messages').then(function(d){
    /* Первая отрисовка — это открытие разговора: он открывается на
       последнем сообщении независимо от того, где стояла прокрутка
       предыдущего. Дальше решает то, держимся ли мы за конец. */
    var wasBottom = threadFirst || isAtBottom();
    var list = d.messages || [];
    var html = list.map(function(m, i){
      var c = m.content || {};
      var isOut = m.direction !== 'in';
      var prev = list[i - 1];
      // Подпись дня — перед первым сообщением каждого дня.
      var day = (!prev || !sameDay(prev.sent_at, m.sent_at))
        ? '<div class="dsep">' + esc(dayLabel(m.sent_at)) + '</div>'
        : '';
      /* Продолжение очереди: та же сторона, тот же день и не позже чем
         через пять минут. Дальше это уже новая мысль, а не вторая
         строка той же. */
      var tail = !day && prev && (prev.direction !== 'in') === isOut &&
        (new Date(m.sent_at) - new Date(prev.sent_at)) < 5 * 60000;
      var cls = 'm ' + (isOut ? 'out' : 'in') +
        (m.sender_type === 'bot' ? ' bot' : '') +
        (m.status === 'failed' ? ' failed' : '');
      var meta = clockTime(m.sent_at) +
        (m.sender_type === 'bot' ? L(' · бот') : '') +
        (isOut ? ' · ' + statusLabel(m.status) : '') +
        (isOut && m.status === 'failed' && failWhy(m) ? ': ' + failWhy(m) : '');

      // Цитата. Текст берём с сервера, если исходное сообщение нашлось,
      // иначе — сохранённый снимок из самого сообщения: клиент мог
      // ответить на то, чего у нас нет.
      var qText = m.reply_to_text || c.replyToText;
      var quote = (qText || c.replyToExternalId)
        ? '<div class="quote"><b>' +
            esc(m.reply_to_direction === 'out' ? L('Ви') : (c.replyToName || L('Клієнт'))) + '</b>' +
            esc(qText || L('повідомлення')) + '</div>'
        : '';

      var rx = (m.reactions || []).map(function(r){
        return '<span class="r' + (r.by === 'agent' ? ' mine' : '') + '">' + esc(r.emoji) + '</span>';
      }).join('');

      // Пометка комментария. Оператор обязан видеть, что отвечает
      // публично, ещё до того, как начнёт печатать.
      // Тема письма. Показывается у каждого письма, а не один раз
      // сверху: в одной переписке тема меняется, и по ней человек
      // понимает, о чём именно это письмо.
      var subj = c.email && c.email.subject
        ? '<div class="cmt">' + esc(c.email.subject) + '</div>'
        /* У покупателя Rozetka чатов несколько — по одному на заказ, —
           а разговор у нас один. Тема над сообщением говорит, о каком
           заказе или товаре речь, и в какой чат уйдёт ответ. */
        : c.rozetka && c.rozetka.subject
        ? '<div class="cmt">' + esc(c.rozetka.subject) + '</div>'
        : c.bitrix && c.bitrix.im
        ? '<div class="cmt">' + L('з Бітрікс24') + '</div>'
        : '';

      // История и рилс. Пометка стоит над текстом: на что отвечает
      // человек, важнее того, что именно он написал.
      var IGK = {
        story_reply: L('відповідь на вашу історію'),
        story_mention: L('згадав вас в історії'),
        reel: L('надіслав рілс'),
        share: L('поділився публікацією')
      };
      var ig = c.ig && IGK[c.ig.kind]
        ? '<div class="cmt">' +
            (c.ig.url
              ? '<a href="' + esc(c.ig.url) + '" target="_blank" rel="noopener">' + IGK[c.ig.kind] + '</a>'
              : IGK[c.ig.kind]) +
          '</div>'
        : '';

      var cm = c.comment
        ? '<div class="cmt">' +
            (c.comment.private
              ? L('в особисті')
              : (c.comment.url
                  ? '<a href="' + esc(c.comment.url) + L('" target="_blank" rel="noopener">під постом</a>')
                  : L('під постом'))) +
          '</div>'
        : '';

      /* Заметка стоит в ленте по времени, но не притворяется репликой:
         ни пузыря, ни стороны, ни статуса доставки — доставлять её
         некому. Имя автора обязательно: через неделю «обіцяв знижку»
         без подписи — это неизвестно чьё обещание. */
      /* Отметка о звонке стоит ровно там, где звонок случился: между
         вопросом клиента и тем, что сказали после. Ни пузыря, ни
         стороны — это не реплика, а событие. */
      if (m.kind === 'call') {
        var mins = c.seconds ? Math.floor(c.seconds / 60) : 0;
        var secs = c.seconds ? c.seconds % 60 : 0;
        var how =
          c.result === 'answered'
            ? L('Поговорили') +
              (c.seconds
                ? ' · ' + (mins ? mins + L(' хв ') : '') + secs + L(' с')
                : '')
            : c.result === 'no_answer' ? L('Не взяв трубку')
            : L('Скинув дзвінок');
        /* Отметку, которую записал сам кабинет по звонку WhatsApp,
           читаем иначе. Ручная говорит о клиенте, которому звонили:
           «не взяв трубку». У входящего, на который не ответили, не
           взяли трубку мы — и это надо назвать своим именем. */
        if (c.auto && m.direction === 'in' && c.result !== 'answered')
          how = c.result === 'declined' ? L('Відхилили') : L('Пропущений');
        if (c.auto && m.direction !== 'in' && c.result !== 'answered')
          how = c.result === 'declined' ? L('Клієнт відхилив') : L('Клієнт не відповів');
        var by = m.author_name ? esc(m.author_name) + '<span>· </span>'
          : c.auto ? '' : esc(L('співробітник')) + '<span>· </span>';
        return day + '<div class="note call" data-mid="' + m.id + '"><div class="nh">' +
          icon('phone') +
          (m.direction === 'in' ? L('<span>Дзвінок клієнта</span>') : L('<span>Дзвінок</span>')) +
          (c.auto
            ? '<span>· </span><span>' +
              ((currentConv() || {}).channel_type === 'telegram_user' ? 'Telegram' : 'WhatsApp') + '</span>'
            : '') +
          '<span>· </span>' + esc(how) + '<span>· </span>' + by +
          esc(clockTime(m.sent_at)) + '</div>' +
          (c.text ? esc(c.text) : '') +
          (m.recording ? recCell(m.recording) : '') + '</div>';
      }

      /* SMS — сообщение клиенту, поэтому пузырь и наша сторона. Но
         ушло оно мимо канала диалога, и это видно сразу: пометка с
         номером сверху, а в подписи — кто отправил и что с доставкой.
         Ни «відповісти», ни реакции: отвечать на SMS клиенту нечем. */
      if (m.kind === 'sms') {
        var sm = c.sms || {};
        var smsBad = m.status === 'failed';
        var smsSt = smsBad
          ? ((m.failure && m.failure.message) || L('не доставлено'))
          : statusLabel(m.status);
        return day + '<div class="mwrap out" data-mid="' + m.id + '">' +
          '<div class="m out sms' + (smsBad ? ' failed' : '') + '">' +
          '<div class="cmt">SMS' + (sm.to ? ' · +' + esc(sm.to) : '') +
            (sm.parts > 1 ? ' · ' + esc(sm.parts) + L(' частини') : '') + '</div>' +
          esc(c.text || '') + '</div>' +
          '<div class="meta">' + esc(clockTime(m.sent_at)) +
            (m.author_name ? ' · ' + esc(m.author_name) : '') + ' · ' + esc(smsSt) + '</div>' +
          '</div>';
      }

      if (m.kind === 'note') {
        return day + '<div class="note" data-mid="' + m.id + '"><div class="nh">' +
          icon('pen') + L('<span>Нотатка для команди</span><span>· </span>') +
          esc(m.author_name || L('співробітник')) + '<span>· </span>' +
          esc(clockTime(m.sent_at)) + '</div>' + esc(c.text || '') + '</div>';
      }

      var body = subj + ig + cm + quote + renderAttachments(m.id, c.attachments, !isOut) + (c.text ? esc(c.text) : '');

      return day + '<div class="mwrap ' + (isOut ? 'out' : 'in') + (tail ? ' tail' : '') +
        '" data-mid="' + m.id +
        '" data-ext="' + esc(m.external_id || '') + '" data-text="' + esc((c.text || '').slice(0,120)) + '">' +
        '<div class="' + cls + '">' + body + '</div>' +
        '<div class="meta">' + esc(meta) + '</div>' +
        (rx ? '<div class="rx">' + rx + '</div>' : '') +
        '<div class="mtools">' +
          '<button data-reply="' + m.id + L('">Відповісти</button>') +
          (m.external_id ? '<button data-react="' + m.id + L('">Реакція</button>') : '') +
        '</div>' +
      '</div>';
    }).join('');

    /* Шапка ветки: пост, под которым идёт разговор.
       Стоит над лентой, а не в каждом сообщении: пост один на весь
       разговор, и повторять его у каждой реплики — значит читать одно
       и то же десять раз. Картинка слева, текст справа, ссылка на
       запись — для случая, когда надо посмотреть всё обсуждение
       целиком. Текста может не быть вовсе: под картинкой без подписи
       комментируют так же охотно, и тогда показываем, что это пост
       без текста, а не пустое место. */
    if (d.post){
      var p = d.post;
      var pTxt = (p.text || '').trim();
      html =
        '<div class="postcard">' +
          (p.picture ? '<img src="' + esc(p.picture) + '" alt="">' : '') +
          '<div class="pc">' +
            '<div class="pch">' + L('Пост, під яким іде розмова') +
              (p.postedAt ? ' · ' + esc(dayLabel(p.postedAt)) : '') + '</div>' +
            '<div class="pct">' +
              (pTxt ? esc(pTxt) : '<i>' + L('Пост без тексту') + '</i>') + '</div>' +
            (p.permalink
              ? '<a href="' + esc(p.permalink) +
                L('" target="_blank" rel="noopener">Відкрити запис</a>')
              : '') +
          '</div>' +
        '</div>' + html;
    }

    /* Черта под последним сообщением клиента: сколько он уже ждёт и
       сколько ему обещали. В списке это видно по таймеру, но человек,
       открывший разговор, на список уже не смотрит. */
    var cw = currentConv();
    if (cw && cw.waiting_since){
      html += '<div class="wl"><span>' + L('чекає') + '</span><b class="wt" data-since="' +
        esc(cw.waiting_since) + '"></b>' +
        (PROMISE > 0 ? '<i>' + L('обіцяли за ') + PROMISE + L(' хв') + '</i>' : '') + '</div>';
    } else if (cw && cw.unanswered_since && cw.status !== 'resolved'){
      /* Хвост: обещанием его уже не мерить, поэтому черта серая и без
         таймера — только с какого дня разговор без ответа. */
      html += '<div class="wl old"><span>' + L('без відповіді з ') +
        esc(fmtDate(cw.unanswered_since)) + '</span></div>';
    }

    if (html === lastThread){ renderComposer(); return }
    lastThread = html;
    el('msgs').innerHTML = html;
    tickWaits();

    // Первая отрисовка диалога — это смена разговора, а не сорок новых
    // сообщений: движется лента целиком. Дальше движется только то,
    // что действительно пришло.
    var first = threadFirst;
    threadFirst = false;
    Array.prototype.forEach.call(el('msgs').querySelectorAll('[data-mid]'), function(n){
      var mid = n.dataset.mid;
      if (!first && !msgSeen[mid]) n.classList.add('fresh');
      msgSeen[mid] = 1;
    });
    if (first){
      var box = el('msgs');
      box.classList.remove('swap');
      // Чтение размера заставляет браузер применить снятый класс до
      // того, как мы вернём его обратно. Иначе анимация не начнётся
      // заново — для браузера ничего не менялось.
      void box.offsetWidth;
      box.classList.add('swap');
    }

    /* Вложения меняют высоту ленты, когда доедут. Картинка сообщает
       об этом через load, видео и звук — через метаданные: до них
       браузер не знает своей высоты и считает её нулевой. */
    Array.prototype.forEach.call(el('msgs').querySelectorAll('.att img, .att video, .att audio'),
      function(node){
        node.addEventListener('load', keepEnd);
        node.addEventListener('loadedmetadata', keepEnd);
      });

    Array.prototype.forEach.call(el('msgs').querySelectorAll('.att img'), function(img){
      img.onclick = function(){
        var lb = document.createElement('div');
        lb.className = 'lightbox';
        lb.innerHTML = '<img src="' + img.src + '">';
        lb.onclick = function(){ lb.remove() };
        document.body.appendChild(lb);
      };
    });
    bindMessageTools();
    stickEnd = wasBottom;
    if (first) pinEndUntil = Date.now() + 2500;
    if (wasBottom) scrollEnd();
    renderComposer();
  }).catch(showErr);
}

var ICONS = { document:'📄', sticker:'😀', video:'🎬', audio:'🎵', voice:'🎤', image:'🖼' };

/**
 * Вложения.
 *
 * Ключевой момент — состояние «ещё качается». Текст сохраняется сразу,
 * а файл подтягивается отдельной задачей. Показывать в это время пустоту
 * нельзя: оператор решит, что клиент прислал пустое сообщение.
 */
function renderAttachments(messageId, list, incoming){
  if (!list || !list.length) return '';
  return list.map(function(a, i){
    if (a.ready === false) {
      var why = a.failure && a.failure.error === 'too_large'
        ? L('Файл більший за 20 МБ — Telegram не віддає його боту')
        : L('Вкладення недоступне');
      return '<div class="att"><div class="wait">' + esc(why) + '</div></div>';
    }
    if (!a.storageKey) {
      // Кнопка повтора нужна не для красоты: если задача на скачивание
      // не создалась (воркер лежал, не было сети), файл не подтянется
      // никогда — состояние «загружается» будет вечным.
      return '<div class="att"><div class="wait">' +
        esc(labelFor(a.type)) + L(' завантажується... ') +
        '<span class="x" data-retry="' + messageId + '" data-i="' + i +
        L('" style="cursor:pointer;text-decoration:underline">повторити</span></div></div>');
    }

    // Токен нельзя положить в src: браузер не отправит заголовок
    // Authorization для картинки. Забираем файл через fetch как blob.
    var id = 'att-' + messageId + '-' + i;
    fetchMedia(messageId, i, id);

    if (a.type === 'image' || a.type === 'sticker')
      return '<div class="att"><img id="' + id + '" alt="' + esc(labelFor(a.type)) + '"></div>';
    if (a.type === 'video')
      return '<div class="att"><video id="' + id + '" controls></video></div>';
    /* Голосовое: плеер и под ним текст. Текст приезжает вместе с
       сообщением, когда расшифровка готова; пустой — запись без слов.
       Кнопка есть только у входящих и только когда расшифровка
       подключена: чужую речь читают чаще, чем слушают. */
    if (a.type === 'voice' || a.type === 'audio')
      return '<div class="att"><audio id="' + id + '" controls></audio>' +
        (typeof a.transcript === 'string'
          ? '<div class="trs">' + (a.transcript ? esc(a.transcript) : L('у записі немає слів')) + '</div>'
          : a.sttError
          ? '<div class="trs dim">' + L('не вдалося розшифрувати') + '</div>'
          : incoming && STT.ready
          ? (STT.mode === 'auto'
              ? '<div class="trs dim">' + L('розшифровуємо…') + '</div>'
              : '<button class="ghost mini trb" data-stt="' + messageId + '" data-i="' + i + '">' + L('Розшифрувати') + '</button>')
          : '') +
        '</div>';

    return '<div class="att"><a class="file" id="' + id + '" download="' +
      esc(a.filename || 'file') + '"><span class="ic">' +
      (ICONS[a.type] || ICONS.document) + '</span><span class="nm">' +
      esc(a.filename || labelFor(a.type)) + '</span></a></div>';
  }).join('');
}

function labelFor(t){
  return { image:L('Зображення'), video:L('Відео'), voice:L('Голосове повідомлення'),
           audio:L('Аудіо'), document:L('Документ'), sticker:L('Стікер') }[t] || L('Вкладення');
}

var mediaCache = {};

function fetchMedia(messageId, index, elementId){
  var key = messageId + ':' + index;
  var apply = function(url){
    var node = document.getElementById(elementId);
    if (!node) return;
    if (node.tagName === 'A') node.href = url; else node.src = url;
  };
  if (mediaCache[key]) { setTimeout(function(){ apply(mediaCache[key]) }, 0); return }

  fetch('/media/' + messageId + '/' + index, { headers:{ Authorization:'Bearer ' + TOKEN } })
    .then(function(r){ return r.ok ? r.blob() : Promise.reject(r.status) })
    .then(function(blob){
      var url = URL.createObjectURL(blob);
      mediaCache[key] = url;
      apply(url);
    })
    .catch(function(){ /* ещё не скачалось — подтянется на следующем обновлении */ });
}

function isAtBottom(){
  var m = el('msgs');
  return m.scrollHeight - m.scrollTop - m.clientHeight < 60;
}

/*
 * Держимся ли за конец ленты.
 *
 * Прокрутить в конец один раз после отрисовки недостаточно: картинки
 * и голосовые едут отдельными запросами и встают в ленту уже после
 * неё. Высота разом вырастает, и конец, на котором мы только что
 * стояли, оказывается где-то в середине — именно так разговор и
 * открывался не на последнем сообщении.
 *
 * Поэтому конец не «устанавливается», а удерживается: пока человек не
 * тронул прокрутку сам, каждое подъехавшее вложение возвращает ленту
 * вниз. Тронул — отпускаем и больше не дёргаем: читать старое,
 * пока лента сама уезжает, невозможно.
 */
var stickEnd = true;

/*
 * Открытие разговора держится за конец по времени, а не только по
 * флагу. Браузер при подросшей сверху высоте сам подправляет
 * прокрутку, чтобы человек не потерял место чтения, — и это событие
 * неотличимо от «человек прокрутил вверх». На открытии такая поправка
 * означала бы ровно ту же середину вместо последнего сообщения,
 * поэтому первые секунды конец удерживается несмотря ни на что.
 */
var pinEndUntil = 0;

function scrollEnd(){
  var m = el('msgs');
  m.scrollTop = m.scrollHeight;
}

/** Вернуть ленту в конец, если мы за него держимся. */
function keepEnd(){
  if (stickEnd || Date.now() < pinEndUntil) scrollEnd();
}

el('msgs').addEventListener('scroll', function(){
  stickEnd = isAtBottom();
});

/**
 * Поле ответа.
 *
 * Главное здесь — ранний выход. Опрос сервера идёт раз в три секунды,
 * и раньше каждый цикл заново собирал разметку поля: набранный, но не
 * отправленный текст стирался на полуслове. Состояние поля зависит
 * только от того, открыто окно ответа или нет; не менялось — не трогаем.
 */
function renderComposer(force){
  var c = currentConv();
  var box = el('composer');
  box.style.display = 'block';
  var w = windowState(c);

  // В ключ входят цитата и выбранный файл: их появление обязано
  // перерисовать поле, иначе оператор не увидит, на что отвечает.
  var cmt = isComments(c && c.channel_type);
  var mode = (w.open ? 'open' : 'blocked') + ':' + current + ':' + QR.length +
    ':' + (replyTo ? replyTo.id : '') + ':' + (pendingFile ? (pendingFile.name || '') : '') +
    ':' + (cmt ? 'c' : '') + ':' + (noteMode ? 'n' : '') + ':' + (AI.ready ? 'a' : '') +
    ':' + (smsMode ? 's' : '') + (SMS.ready ? 'S' : '') + (c && c.phone_e164 ? 'p' : '') +
    ':' + (REC ? 'r' : '') + (pendingVoice ? 'v' : '');
  if (!force && box.dataset.mode === mode) return;

  // Набранный текст переживает перерисовку — его теряют только вместе
  // со сменой диалога.
  var keep = el('txt') && box.dataset.mode && box.dataset.mode.indexOf(':' + current + ':') > 0
    ? el('txt').value : '';
  box.dataset.mode = mode;

  /* Режим SMS окну ответа не подчиняется: SMS идёт мимо канала, и
     закрытое окно WhatsApp — как раз тот случай, ради которого его
     включают. */
  if (!w.open && !smsMode){
    // Не прячем поле молча — объясняем, почему нельзя. Иначе оператор
    // решит, что сломался интерфейс, и пойдёт писать в поддержку.
    // Не прячем поле молча — объясняем, почему нельзя. Причина у каналов
    // разная: в WhatsApp остаются шаблоны, в Viber не остаётся ничего,
    // пока клиент не напишет сам. Обещать шаблоны там — обманывать.
    /* У WhatsApp вне окна остаётся шаблон — и его надо дать, а не
       рассказать о нём. Раньше здесь стоял только текст, а список
       шаблонов был написан и никем не вызывался. */
    if (c && (c.channel_type === 'whatsapp' || c.channel_type === 'whatsapp_cloud')){
      waTemplates(box, c);
      smsOffer(box, c);
      return;
    }
    box.innerHTML = L('<div class="blocked"><b>Вікно відповіді закрито.</b> ') +
      L('Вільний текст надіслати не можна — так влаштовані правила каналу, ') +
      L('а не наш застосунок. ') +
      (c.channel_type === 'viber_business'
        ? L('Viber закриває сесію через добу: відповісти можна буде, коли клієнт напише знову.</div>')
        : L('Доступні тільки схвалені шаблони.</div>'));
    // Viber закрыл сессию на сутки — SMS остаётся единственным, чем
    // можно дотянуться до клиента прямо сейчас.
    smsOffer(box, c);
    return;
  }

  /* Три самых ходовых шаблона стоят прямо над полем. Остальные — за
     кнопкой: список из двадцати штук поверх поля ответа закрывает
     переписку, ради которой его и открыли. */
  var quick = QR.slice(0, 3).map(function(q){
    return '<button class="cchip" data-qr="' + esc(q.id) + '"><span>/' +
      esc(q.shortcut || q.title || '') + '</span></button>';
  }).join('');

  /* Полоски «чим скінчився дзвінок» здесь больше нет: начинать
     звонок стало нечем, а спрашивать про то, чего не начинали, —
     лишний вопрос. Вернётся вместе с VoIP. */
  var callBar = '';

  /* Заметка и SMS — простой текст: ни файла, ни шаблона, ни черновика
     ШІ. Смайлы в SMS убраны намеренно: один значок переводит всё
     сообщение в другую кодировку, и в одно SMS влезает 70 знаков
     вместо 160. */
  var plain = noteMode || smsMode;
  var smsTo = c && c.phone_e164 ? c.phone_e164 : '';

  box.innerHTML = '<div class="cbox' + (noteMode ? ' note-on' : '') + (smsMode ? ' sms-on' : '') + '">' +
    callBar +
    (replyTo
      ? L('<div class="replybar"><div class="t"><b>Відповідь ') +
        (replyTo.mine ? L('на своє повідомлення') : L('клієнту')) + ':</b> ' +
        esc(replyTo.text || L('повідомлення')) + '</div><div class="c" id="rCancel">×</div></div>'
      : '') +
    /* У картинки — миниатюра, а не одно имя файла. Снимков экрана за
       смену вставляют десяток, и «screenshot-20261001-143012.png»
       не отвечает на единственный вопрос: тот ли это снимок. */
    (REC
      ? '<div class="recbar"><span class="dot"></span><span class="t" id="recT">' + recClock() + '</span>' +
        '<span class="dim">' + L('Запис голосового…') + '</span>' +
        '<button class="ghost mini" id="recNo" style="margin-left:auto">' + L('Скасувати') + '</button>' +
        '<button class="mini" id="recOk">' + L('Готово') + '</button></div>'
      : pendingFile && pendingVoice
      ? '<div class="fileprev">' +
        (pendingUrl ? '<audio controls src="' + pendingUrl + '"></audio>' : '') +
        '<div class="t">' + L('Голосове') + ' · ' + Math.floor(pendingVoice / 60) + ':' +
        (pendingVoice % 60 < 10 ? '0' : '') + (pendingVoice % 60) +
        '</div><div class="c" id="fCancel">×</div></div>'
      : pendingFile
      ? '<div class="fileprev">' +
        (pendingUrl ? '<img class="th" src="' + pendingUrl + '" alt="">' : '') +
        '<div class="t">' + esc(pendingFile.name) + ' · ' +
        Math.round(pendingFile.size / 1024) + L(' КБ</div><div class="c" id="fCancel">×</div></div>')
      : '') +
    '<div class="tplbox" id="tplBox" style="display:none"></div>' +
    '<div class="emobox" id="emoBox" style="display:none"></div>' +
    /* Куда уйдёт ответ. Выбор стоит над полем, а не под кнопкой:
       решение принимается до того, как текст набран. */
    (cmt
      ? '<div class="fopt" style="padding:0 2px 6px">' +
        L('<label><input type="checkbox" id="priv"> Відповісти в особисті</label>') +
        L('<span class="dim" style="margin-left:8px;font-size:11.5px">одне повідомлення, ') +
        L('сім днів від коментаря</span></div>')
      : '') +
    /* Верхний ряд: то, чем начинают ответ. Кнопка черновика появляется,
       только когда ИИ подключён: пустая кнопка, которая на нажатие
       отвечает «не настроено», — это обещание, которого интерфейс не
       держит. В режиме заметки ряда нет вовсе: ни шаблон, ни ШИ в
       заметке для своих не нужны. */
    (!plain && (AI.ready || quick)
      ? '<div class="cchips">' +
        (AI.ready ? L('<button class="cchip ai" id="ai">') + icon('spark') +
          '<span>' + L('Чернетка ШІ') + '</span></button>' : '') + quick + '</div>'
      : '') +
    '<input type="file" id="file" style="display:none">' +
    (smsMode
      ? '<textarea id="txt" rows="1" placeholder="' + L('SMS на ') + esc(smsTo) +
        L('. Платне, відповісти на нього клієнт не зможе') + '"></textarea>' +
        /* Счётчик стоит отдельной строкой, а не в ряду кнопок: на
           телефоне в ряду ему нет места, а цена отправки — то, что
           человек должен видеть на любом экране. */
        '<div class="smsn" id="smsCount"></div>'
      : noteMode
      ? L('<textarea id="txt" rows="1" placeholder="Нотатка для команди. Клієнт її не побачить"></textarea>')
      : cmt
      ? L('<textarea id="txt" rows="1" placeholder="Відповідь під постом — її побачать усі"></textarea>')
      : L('<textarea id="txt" rows="1" placeholder="Напишіть відповідь… / — шаблони"></textarea>')) +
    '<div class="crow">' +
    (cmt || plain || (c && (c.channel_type === 'rozetka' || c.channel_type === 'prom')) ? ''
      : L('<button class="icob" id="clip" title="Прикріпити файл">') + icon('clip') + '</button>') +
    (cmt || plain || noteMode || smsMode || !recCan(c) ? ''
      : '<button class="icob' + (REC ? ' rec' : '') + '" id="mic" title="' + L('Записати голосове') + '">' + icon('mic') + '</button>') +
    (plain ? '' : L('<button class="icob" id="emo" title="Смайли">') + icon('smile') + '</button>') +
    (plain ? '' : L('<button class="icob" id="tpl" title="Шаблони відповідей">') + icon('bolt') + '</button>') +
    (plain ? '' : '<span class="vr"></span>') +
    /* Заметка для команды. Своя ручка на сервере и своя кнопка здесь:
       одно поле с переключателем «кому» — это ровно та ошибка, после
       которой «клієнт бреше» уезжает клиенту. */
    '<div class="cmode" role="group">' +
      '<button id="modeReply"' + (plain ? '' : ' class="on"') + '>' + L('Відповідь') + '</button>' +
      '<button id="noteBtn"' + (noteMode ? ' class="on"' : '') + ' title="' +
        L('Нотатка для команди. Клієнт її не побачить') + '">' + L('Нотатка') + '</button>' +
      /* Кнопка есть, только когда SMS подключены: пустая кнопка,
         которая на нажатие отвечает «не налаштовано», — обещание,
         которого интерфейс не держит. Без телефона в карточке она
         остаётся, но говорит, чего не хватает. */
      (SMS.ready
        ? '<button id="smsBtn"' + (smsMode ? ' class="on"' : '') + ' title="' +
          (smsTo ? L('SMS на телефон клієнта через TurboSMS')
                 : L('У картці клієнта немає телефону — додайте його, щоб надіслати SMS')) +
          '">SMS</button>'
        : '') +
    '</div>' +
    '<span class="grow"></span>' +
    (smsMode || narrow() ? '' : (noteMode
      ? L('<span class="chint">Enter — зберегти</span>')
      : L('<span class="chint">Enter — надіслати</span>'))) +
    '<button class="csend" id="send">' +
      (smsMode ? L('<span>Надіслати SMS</span>') + icon('arrow')
        : noteMode ? L('<span>Зберегти</span>') : L('<span>Надіслати</span>') + icon('arrow')) +
    '</button>' +
    '</div><div class="err" id="sendErr" style="padding:0 16px 10px"></div></div>';

  var ta = el('txt');
  if (keep) ta.value = keep;

  if (el('rCancel')) el('rCancel').onclick = function(){ replyTo = null; renderComposer(true) };
  if (el('fCancel')) el('fCancel').onclick = function(){ dropPending(); renderComposer(true) };
  if (el('mic')) el('mic').onclick = function(){ if (REC) recStop(true); else recStart() };
  if (el('recOk')) el('recOk').onclick = function(){ recStop(true) };
  if (el('recNo')) el('recNo').onclick = function(){ recStop(false) };

  if (el('clip')) el('clip').onclick = function(){ el('file').click() };
  el('file').onchange = function(){ takeFile(this.files && this.files[0]) };

  /*
   * Снимок экрана из буфера.
   *
   * Самый частый файл в поддержке — скриншот, и путь к нему был
   * длинный: сохранить на диск, нажать скрепку, найти в папке
   * «Загрузки», выбрать. Теперь он вставляется прямо в поле, как в
   * любом мессенджере.
   *
   * Поле осталось обычным, без разметки внутри: для картинки из
   * буфера она не нужна — браузер кладёт файл в событие вставки
   * независимо от того, куда вставляют. А contenteditable принёс бы
   * чужое оформление вместе с текстом, которое потом пришлось бы
   * вычищать перед отправкой.
   */
  ta.onpaste = function(e){
    var cd = e.clipboardData;
    if (!cd) return;
    var f = null;
    // files есть не везде: Safari до недавнего отдавал только items.
    if (cd.files && cd.files.length) f = cd.files[0];
    else if (cd.items){
      for (var i = 0; i < cd.items.length && !f; i++){
        if (cd.items[i].kind === 'file') f = cd.items[i].getAsFile();
      }
    }
    if (!f) return;            // обычный текст вставляется как обычно
    e.preventDefault();        // иначе рядом ляжет имя файла или путь
    takeFile(f);
  };

  /*
   * Перетаскивание на поле. Та же дорога, что у вставки: файл кладут
   * туда, где пишут, а не ищут кнопку. Подсветка говорит, что
   * отпустить можно именно здесь.
   */
  var cbox = box.querySelector('.cbox');
  if (cbox){
    var over = function(e){ e.preventDefault(); cbox.classList.add('drop') };
    cbox.addEventListener('dragover', over);
    cbox.addEventListener('dragenter', over);
    cbox.addEventListener('dragleave', function(){ cbox.classList.remove('drop') });
    cbox.addEventListener('drop', function(e){
      e.preventDefault();
      cbox.classList.remove('drop');
      takeFile(e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0]);
    });
  }
  ta.oninput = function(){ ta.style.height='auto'; ta.style.height=Math.min(ta.scrollHeight,150)+'px' };
  ta.onkeydown = function(e){
    if (e.key === 'Enter' && !e.shiftKey){
      e.preventDefault();
      // Строка вида «/цена» разворачивается в шаблон, а не улетает клиенту.
      // Отправка требует второго Enter — так виден текст перед отправкой.
      if (expand(ta)) return;
      send();
    }
  };
  el('send').onclick = send;
  if (el('emo')) el('emo').onclick = toggleEmoji;
  if (el('tpl')) el('tpl').onclick = toggleTemplates;
  if (el('ai')) el('ai').onclick = aiDraft;
  el('noteBtn').onclick = function(){
    if (!noteMode){ noteMode = true; smsMode = false; renderComposer(true) }
  };
  el('modeReply').onclick = function(){
    if (noteMode || smsMode){ noteMode = false; smsMode = false; renderComposer(true) }
  };
  if (el('smsBtn')) el('smsBtn').onclick = function(){
    if (smsMode) return;
    if (!smsTo){
      el('sendErr').textContent = L('У картці клієнта немає телефону — додайте його, щоб надіслати SMS');
      return;
    }
    smsMode = true; noteMode = false; renderComposer(true);
  };
  if (smsMode){
    smsCount();
    ta.addEventListener('input', smsCount);
  }
  Array.prototype.forEach.call(box.querySelectorAll('[data-qr]'), function(b){
    b.onclick = function(){
      var q = QR.filter(function(x){ return x.id === b.dataset.qr })[0];
      if (q) useTemplate(q);
    };
  });
  ta.focus();
}

/**
 * Отметка о звонке, поставленная рукой.
 *
 * Голос в кабинете есть только у номеров WhatsApp Business — там
 * отметку пишет сам сервер, когда звонок кончается. Во всех остальных
 * каналах звонят мимо браузера, с телефона, и сюда приходит то, чего
 * без нас не было бы нигде: что звонок был, когда и чем кончился.
 *
 * Длительность считаем от нажатия кнопки до ответа на вопрос. Это не
 * время разговора — это время отсутствия, и оно всегда чуть больше.
 * Но оно наше и честное, а точного взять неоткуда: набор идёт мимо
 * браузера. Поэтому «не взяв» и «скинув» идут без секунд вовсе: там
 * измерять нечего, и число рядом только сбивало бы с толку.
 */
function saveCall(result){
  if (!callAsk || !current) return;
  var conv = callAsk.conv;
  var body = { result: result };
  if (result === 'answered') body.seconds = Math.round((Date.now() - callAsk.at) / 1000);
  callAsk = null;
  renderComposer(true);
  api('/conversations/' + conv + '/calls', { method:'POST', body: body })
    .then(function(){
      toast(result === 'answered' ? L('Дзвінок записано') : L('Відмітку збережено'));
      if (current === conv) loadThread();
    })
    .catch(function(){ toast(L('Не вдалося зберегти відмітку')) });
}

/* ══════════════ Звонки WhatsApp Business ══════════════ */

/**
 * Голос в кабинете.
 *
 * Разговор идёт между этим браузером и Meta напрямую, по WebRTC;
 * сервер Rozmovio только передаёт описания соединения. Отсюда и
 * порядок: входящий — Meta уже прислала своё описание, мы включаем
 * микрофон, отвечаем своим и просим сервер принять звонок; исходящий
 * — мы шлём своё, а ответ Meta приходит позже, следующим опросом.
 *
 * Микрофон включается только по нажатию: ни звенящий звонок, ни
 * открытая страница его не трогают. И выключается сразу, как звонок
 * кончился, — значок записи на вкладке не должен гореть ни секунды
 * дольше разговора.
 *
 * Звонок живёт в одной вкладке. Во второй вкладке того же человека
 * карточки разговора нет: управлять звуком, которого в ней нет,
 * нечем.
 */
var CALL = { list:[], id:null, dir:null, pc:null, stream:null, muted:false, since:0, began:0,
  answered:false, busy:false, ask:null, gone:{}, tick:null, ring:null, last:null, polling:false,
  tg:false, prov:null, ws:null, actx:null, st:null, meter:null, min:{}, sheet:null };

/**
 * Включены ли звонки хотя бы на одном канале (или на этом).
 *
 * У WhatsApp Business их включают на номере. У номерного Telegram
 * переключателя нет: звонки есть, если их умеет служба сессий, и про
 * это кабинет спрашивает один раз при входе.
 */
function callChannelOn(channelId){
  for (var i = 0; i < CHANNELS.length; i++){
    var c = CHANNELS[i];
    if (c.status !== 'active' || (channelId && c.id !== channelId)) continue;
    if (c.type === 'whatsapp' && c.meta && c.meta.calling) return true;
    if (c.type === 'telegram_user' && CALL.tg) return true;
  }
  return false;
}

/** Как канал звонка называется в карточке. */
function callChName(c){ return c && c.provider === 'tg' ? 'Telegram' : 'WhatsApp' }

/*
 * Звук звонка Telegram.
 *
 * Здесь браузер не соединяется с собеседником сам: звонок держит
 * сервер, а браузер отдаёт ему микрофон и получает голос собеседника
 * кадрами по сокету — 10 мс, 48 кГц, моно, 16 бит. Кадры режет и
 * проигрывает отдельный звуковой поток страницы: в основном они
 * заикались бы на каждой перерисовке списка.
 *
 * Проигрыватель держит запас в 60 мс и не даёт очереди расти: если
 * сеть вернула звук пачкой, лишнее выбрасывается, а не копится
 * задержкой до конца разговора.
 */
var CALL_WORKLET = [
  'class RzCap extends AudioWorkletProcessor{',
  ' constructor(){super();this.b=new Int16Array(480);this.n=0}',
  ' process(i){var c=i[0]&&i[0][0];var n=c?c.length:128;',
  '  for(var k=0;k<n;k++){var v=c?(c[k]<-1?-1:c[k]>1?1:c[k]):0;this.b[this.n++]=v<0?v*32768:v*32767;',
  '   if(this.n===480){this.port.postMessage(this.b.buffer.slice(0));this.n=0}}',
  '  return true}}',
  'registerProcessor("rz-cap",RzCap);',
  'class RzPlay extends AudioWorkletProcessor{',
  ' constructor(){super();this.q=[];this.o=0;this.len=0;this.go=false;var s=this;',
  '  this.port.onmessage=function(e){var a=new Int16Array(e.data);s.q.push(a);s.len+=a.length;',
  '   while(s.len>19200&&s.q.length>1){s.len-=s.q[0].length-s.o;s.q.shift();s.o=0}}}',
  ' process(i,o){var out=o[0][0];if(!this.go){if(this.len<2880)return true;this.go=true}',
  '  for(var k=0;k<out.length;k++){var a=this.q[0];if(!a){this.go=false;break}',
  '   out[k]=a[this.o++]/32768;this.len--;if(this.o>=a.length){this.q.shift();this.o=0}}',
  '  return true}}',
  'registerProcessor("rz-play",RzPlay);'
].join('');

/* Что кабинет знает о звуке своего звонка. Собирается по ходу
   разговора: по этим числам рисуется уровень микрофона в карточке, и
   они же уходят на сервер одной строкой лога — иначе на вопрос «почему
   меня не слышали» ответить потом нечем. */
function callStatNew(){
  return { t0:Date.now(), ticks:0, micPk:0, micNow:0, micMax:0, muted:null, label:'',
    outPk:0, outBy:0, inPk:0, inBy:0, inLvl:0, inNow:0, inPrev:-1, stall:0,
    micF:0, spkF:0, spkMax:0, wsCode:null, wsOpen:0, wsTry:0, sent:0 };
}

/* Звуковой контекст создаётся прямо в нажатии кнопки. Созданный позже,
   после запросов и ожиданий, браузер вправе оставить приостановленным:
   ни микрофона, ни голоса собеседника тогда не будет, а ошибки — тоже. */
function callCtx(){
  var AC = window.AudioContext || window.webkitAudioContext;
  if (!AC || CALL.actx) return;
  try {
    CALL.actx = new AC({ sampleRate: 48000 });
    if (CALL.actx.resume) CALL.actx.resume().catch(function(){});
  } catch (e) { CALL.actx = null }
}

function callPeak(buf){
  var a = new Int16Array(buf), m = 0;
  for (var i = 0; i < a.length; i += 4){ var v = a[i] < 0 ? -a[i] : a[i]; if (v > m) m = v }
  return m / 32768;
}

function callAudioOpen(id, stream){
  var AC = window.AudioContext || window.webkitAudioContext;
  if (!AC || !window.AudioWorkletNode || !window.WebSocket) return Promise.reject(new Error('nomic'));
  var ctx = CALL.actx || new AC({ sampleRate: 48000 });
  CALL.actx = ctx;
  var st = CALL.st || (CALL.st = callStatNew());
  var play = null;
  var url = URL.createObjectURL(new Blob([CALL_WORKLET], { type:'application/javascript' }));

  /* Сокет шлёт звук только после ответа сервера на приветствие. Раньше
     кадры уходили сразу, сервер принимал первый из них за «звук вместо
     приветствия» и закрывал сокет — молча, и разговор шёл без звука в
     обе стороны. Оборвавшийся посреди разговора сокет поднимается
     заново: связь моргнула — звук вернётся, а не пропадёт до конца. */
  var open = function(){
    var ws = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/calls/audio');
    ws.binaryType = 'arraybuffer';
    ws.rzReady = false;
    CALL.ws = ws;
    ws.onopen = function(){ ws.send(JSON.stringify({ token: TOKEN, callId: id })) };
    ws.onmessage = function(e){
      if (typeof e.data === 'string'){ ws.rzReady = true; st.wsOpen++; st.wsTry = 0; return }
      st.spkF++;
      if (st.spkF % 5 === 0){ var pk = callPeak(e.data); if (pk > st.spkMax) st.spkMax = pk }
      if (play) play.port.postMessage(e.data, [e.data]);
    };
    ws.onclose = function(e){
      st.wsCode = e.code;
      // Закрыли сами, положив трубку, или сокет уже заменён новым.
      if (CALL.ws !== ws) return;
      if (st.wsTry < 6){
        st.wsTry++;
        setTimeout(function(){ if (CALL.ws === ws) open() }, 300 * st.wsTry);
      }
    };
  };
  open();

  return ctx.audioWorklet.addModule(url).then(function(){
    URL.revokeObjectURL(url);
    var src = ctx.createMediaStreamSource(stream);
    var cap = new AudioWorkletNode(ctx, 'rz-cap');
    play = new AudioWorkletNode(ctx, 'rz-play', { numberOfInputs:0, numberOfOutputs:1, outputChannelCount:[1] });
    // Съёмник ничего не играет, но браузер обсчитывает только то, что
    // ведёт к выходу: поэтому он подключён через нулевую громкость.
    var mute = ctx.createGain();
    mute.gain.value = 0;
    src.connect(cap);
    cap.connect(mute);
    mute.connect(ctx.destination);
    play.connect(ctx.destination);
    CALL.playNode = play;
    callRecRemote();
    cap.port.onmessage = function(e){
      var pk = callPeak(e.data);
      if (pk > st.micPk) st.micPk = pk;
      var ws = CALL.ws;
      if (ws && ws.readyState === 1 && ws.rzReady){ ws.send(e.data); st.micF++ }
    };
    if (ctx.state === 'suspended' && ctx.resume) return ctx.resume();
  });
}

/* Раз в полсекунды: сколько звука ушло и пришло, слышен ли микрофон.
   У WhatsApp это знает само соединение браузера, у Telegram — счётчики
   кадров сокета. */
function callMeter(){
  var st = CALL.st;
  if (!st || !CALL.id) return;
  var tr = CALL.stream && CALL.stream.getAudioTracks()[0];
  if (tr){ st.muted = Boolean(tr.muted) || tr.readyState !== 'live'; st.label = tr.label || '' }
  var fin = function(){
    if (CALL.prov === 'tg'){ st.micNow = st.micPk; st.micPk = 0; st.inNow = st.spkF }
    else st.inNow = st.inPk;
    if (st.micNow > st.micMax) st.micMax = st.micNow;
    st.stall = st.inNow === st.inPrev ? st.stall + 1 : 0;
    st.inPrev = st.inNow;
    st.ticks++;
    callMeterPaint();
    // Первый замер уходит на шестой секунде разговора: если звонок
    // оборвут раньше итогового, в логе останется хотя бы он.
    if (!st.sent && st.ticks >= 12){ st.sent = 1; callReport(false) }
  };
  if (CALL.pc && CALL.pc.getStats){
    CALL.pc.getStats().then(function(rep){
      rep.forEach(function(r){
        if (r.kind !== 'audio') return;
        if (r.type === 'media-source') st.micNow = r.audioLevel || 0;
        if (r.type === 'outbound-rtp'){ st.outPk = r.packetsSent || 0; st.outBy = r.bytesSent || 0 }
        if (r.type === 'inbound-rtp'){
          st.inPk = r.packetsReceived || 0; st.inBy = r.bytesReceived || 0; st.inLvl = r.audioLevel || 0;
        }
      });
    }).catch(function(){}).then(fin);
  } else fin();
}

function callMeterPaint(){
  var st = CALL.st, bar = el('callLvl'), warn = el('callWarn');
  if (!st) return;
  if (bar) bar.style.width = (CALL.muted ? 0 : Math.min(100, Math.round(Math.sqrt(st.micNow) * 100))) + '%';
  if (!warn) return;
  var text = '';
  // «Молчит» — это ни звука с начала разговора, а не пауза в речи.
  if (!CALL.muted && st.ticks >= 8 && (st.muted || st.micMax < 0.0005))
    text = L('Мікрофон мовчить. Перевірте, який мікрофон вибрано в браузері й системі');
  else if (CALL.prov === 'tg' && !(CALL.ws && CALL.ws.rzReady) && st.ticks >= 2)
    text = L('Звук перепідключається…');
  else if (st.stall >= 10) text = L('Звук від клієнта не надходить');
  if (warn.textContent !== text){ warn.textContent = text; warn.style.display = text ? '' : 'none' }
}

function callReport(fin){
  var st = CALL.st, id = CALL.id, pc = CALL.pc, t = null;
  if (!st || !id) return;
  try { t = pc && pc.getTransceivers ? pc.getTransceivers()[0] : null } catch (e) {}
  var r4 = function(v){ return Math.round((v || 0) * 10000) / 10000 };
  api('/calls/' + encodeURIComponent(id) + '/stats', { method:'POST', body:{
    fin: Boolean(fin), prov: CALL.prov, dir: CALL.dir, secs: Math.round((Date.now() - st.t0) / 1000),
    talk: CALL.since ? Math.round((Date.now() - CALL.since) / 1000) : 0,
    mic:{ label: st.label, muted: st.muted, max: r4(st.micMax), off: CALL.muted },
    out:{ pk: st.outPk, by: st.outBy },
    inn:{ pk: st.inPk, by: st.inBy, lvl: r4(st.inLvl) },
    rtc:{ dir: t ? t.currentDirection : null, ice: pc ? pc.iceConnectionState : null,
      conn: pc ? pc.connectionState : null },
    tg:{ ctx: CALL.actx ? CALL.actx.state : null, wsCode: st.wsCode, wsOpen: st.wsOpen,
      micF: st.micF, spkF: st.spkF, spkMax: r4(st.spkMax) }
  }}).catch(function(){});
}

function pollCalls(){
  if (!TOKEN || CALL.polling) return;
  // Нет номера со звонками — и спрашивать не о чем.
  if (!CALL.id && !callChannelOn()){
    if (CALL.list.length){ CALL.list = []; paintCalls() }
    return;
  }
  CALL.polling = true;
  api('/calls').then(function(d){
    CALL.list = (d && d.calls) || [];
    callSync();
    paintCalls();
  }).catch(function(){}).then(function(){ CALL.polling = false });
}

/** Сверить свой звонок с тем, что знает сервер. */
function callSync(){
  if (!CALL.id) return;
  var me = null;
  CALL.list.forEach(function(c){ if (c.id === CALL.id) me = c });
  if (!me){
    // Только что набрали: запись могла ещё не дойти до списка.
    if (Date.now() - CALL.began < 8000) return;
    callDrop(L('Дзвінок завершено'));
    return;
  }
  CALL.last = me;
  if (me.state === 'ended' && me.error){
    // Чаще всего это приватность: собеседник запретил себе звонить.
    callDrop(/PRIVACY/.test(me.error)
      ? L('Співрозмовник заборонив дзвінки у налаштуваннях приватності')
      : L('Не вдалося подзвонити: ') + me.error);
    return;
  }
  if (me.state === 'ended'){
    callDrop(CALL.dir === 'out' && !CALL.since
      ? (me.result === 'declined' ? L('Клієнт відхилив дзвінок') : L('Клієнт не відповів'))
      : L('Дзвінок завершено'));
    return;
  }
  if (CALL.dir === 'out' && me.answerSdp && !CALL.answered && CALL.pc){
    CALL.answered = true;
    CALL.pc.setRemoteDescription({ type:'answer', sdp: me.answerSdp }).catch(function(){
      toast(L('Не вдалося встановити зʼєднання'));
      callHangup();
    });
  }
  if (me.state === 'active' && !CALL.since){
    CALL.since = Date.now();
    callLive(true);
  }
}

function callWhy(e){
  var m = (e && e.message) || '';
  var n = (e && e.name) || '';
  if (m === 'nomic' || n === 'NotAllowedError' || n === 'NotFoundError' || n === 'NotReadableError')
    return L('Немає доступу до мікрофона. Дозвольте його в браузері й спробуйте ще раз');
  if (m === 'call_taken') return L('Дзвінок уже прийняв інший оператор');
  if (m === 'call_gone' || m === 'call_not_found') return L('Дзвінок уже завершився');
  if (m === 'not_callable') return L('У цьому чаті дзвінки недоступні');
  if (m === 'meta_refused') return (e.payload && e.payload.message) || L('Meta відхилила дзвінок');
  return L('Не вдалося зʼєднати');
}

function callMedia(){
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || !window.RTCPeerConnection)
    return Promise.reject(new Error('nomic'));
  return navigator.mediaDevices.getUserMedia({
    audio:{ echoCancellation:true, noiseSuppression:true, autoGainControl:true }, video:false
  });
}

function callPeer(stream, live){
  var pc = new RTCPeerConnection({ bundlePolicy:'max-bundle' });
  stream.getAudioTracks().forEach(function(t){ t.enabled = live; pc.addTrack(t, stream) });
  pc.ontrack = function(e){
    var a = el('callAudio');
    if (!a){
      a = document.createElement('audio');
      a.id = 'callAudio';
      a.autoplay = true;
      document.body.appendChild(a);
    }
    a.srcObject = e.streams && e.streams[0] ? e.streams[0] : new MediaStream([e.track]);
    var p = a.play();
    if (p && p.catch) p.catch(function(){});
    callRecRemote();
  };
  pc.onconnectionstatechange = function(){
    if (pc !== CALL.pc) return;
    if (pc.connectionState === 'failed'){
      toast(L('Зʼєднання розірвалось'));
      callHangup();
    }
  };
  return pc;
}

/* Meta ждёт описание соединения целиком, с адресами: досылать их по
   одному, как принято между двумя браузерами, ей некуда. Поэтому ждём,
   пока браузер соберёт адреса, — но не дольше двух с половиной секунд:
   на ответ клиенту их всего тридцать. */
function callIce(pc){
  return new Promise(function(res){
    if (pc.iceGatheringState === 'complete') return res();
    var done = false;
    var fin = function(){ if (!done){ done = true; res() } };
    pc.addEventListener('icegatheringstatechange', function(){
      if (pc.iceGatheringState === 'complete') fin();
    });
    setTimeout(fin, 2500);
  });
}

function callFree(pc, stream){
  try { if (pc) pc.close() } catch (e) {}
  try { if (stream) stream.getTracks().forEach(function(t){ t.stop() }) } catch (e) {}
  var a = el('callAudio');
  if (a) a.srcObject = null;
  try { if (CALL.ws) CALL.ws.close() } catch (e) {}
  try { if (CALL.actx) CALL.actx.close() } catch (e) {}
  CALL.ws = null;
  CALL.actx = null;
}

function callAccept(id){
  if (CALL.busy || CALL.id) return;
  var c = null;
  CALL.list.forEach(function(x){ if (x.id === id) c = x });
  // У звонка Telegram предложения соединения нет: его держит сервер.
  if (!c || (c.provider !== 'tg' && !c.offerSdp)) return;
  CALL.busy = id;
  CALL.st = callStatNew();
  callRing(false);
  paintCalls();
  var stream = null, pc = null;
  if (CALLREC.record) callCtx();
  if (c.provider === 'tg'){
    callCtx();
    // Звонок Telegram принимает сервер: от браузера — только звук.
    callMedia().then(function(s){
      stream = s;
      return api('/calls/' + encodeURIComponent(id) + '/accept', { method:'POST', body:{} });
    }).then(function(){ return callAudioOpen(id, stream) })
      .then(function(){
        CALL.id = id; CALL.dir = 'in'; CALL.prov = 'tg'; CALL.pc = null; CALL.stream = stream;
        CALL.muted = false; CALL.since = 0; CALL.began = Date.now();
        CALL.answered = true; CALL.busy = false; CALL.last = c;
        paintCalls();
        if (c.conversationId){ setView('chats'); openConv(c.conversationId) }
      })
      .catch(function(e){
        CALL.busy = false;
        callFree(null, stream);
        var m = (e && e.message) || '';
        if (m === 'call_taken' || m === 'call_gone' || m === 'call_not_found') CALL.gone[id] = 1;
        else api('/calls/' + encodeURIComponent(id) + '/hangup', { method:'POST' }).catch(function(){});
        toast(callWhy(e));
        paintCalls();
      });
    return;
  }
  callMedia().then(function(s){
    stream = s;
    // До ответа сервера микрофон молчит: Meta просит не слать звук,
    // пока она не подтвердила приём, иначе первые слова обрежутся.
    pc = callPeer(s, false);
    return pc.setRemoteDescription({ type:'offer', sdp: c.offerSdp });
  }).then(function(){ return pc.createAnswer() })
    .then(function(a){ return pc.setLocalDescription(a) })
    .then(function(){ return callIce(pc) })
    .then(function(){
      return api('/calls/' + encodeURIComponent(id) + '/accept',
        { method:'POST', body:{ sdp: pc.localDescription.sdp } });
    })
    .then(function(){
      CALL.id = id; CALL.dir = 'in'; CALL.prov = 'wa'; CALL.pc = pc; CALL.stream = stream;
      CALL.muted = false; CALL.since = Date.now(); CALL.began = Date.now();
      CALL.answered = true; CALL.busy = false; CALL.last = c;
      stream.getAudioTracks().forEach(function(t){ t.enabled = true });
      callLive(true);
      paintCalls();
      if (c.conversationId){ setView('chats'); openConv(c.conversationId) }
    })
    .catch(function(e){
      CALL.busy = false;
      callFree(pc, stream);
      var m = (e && e.message) || '';
      if (m === 'call_taken' || m === 'call_gone' || m === 'call_not_found') CALL.gone[id] = 1;
      toast(callWhy(e));
      paintCalls();
    });
}

/* Отклонить — значит отклонить для клиента: он услышит отбой. Иначе
   нельзя: звонок один на всех, и «не мне» от «никому» Meta не
   отличает. */
function callReject(id){
  CALL.gone[id] = 1;
  callRing(false);
  paintCalls();
  api('/calls/' + encodeURIComponent(id) + '/reject', { method:'POST' }).catch(function(){});
}

function callStart(convId){
  if (CALL.busy || CALL.id){ toast(L('Спершу завершіть поточний дзвінок')); return }
  var c = convs.filter(function(x){ return x.id === convId })[0];
  if (!c) return;
  CALL.busy = 'out';
  CALL.ask = null;
  CALL.st = callStatNew();
  // Нажатие — единственный момент, когда браузер даёт завести звук.
  // У Telegram через него идёт сам разговор, у WhatsApp — запись.
  if (c.channel_type === 'telegram_user' || CALLREC.record) callCtx();
  renderHead();
  // Сначала спрашиваем, можно ли: WhatsApp даёт звонить клиенту
  // только с его согласия, и узнать об отказе лучше до микрофона.
  api('/conversations/' + convId + '/call-permission').then(function(p){
    if (!p || !p.callable) throw new Error('not_callable');
    if (!p.canCall){
      CALL.busy = false;
      callFree(null, null);
      CALL.ask = { conv: convId, name: c.display_name || c.phone_e164 || '',
        contactId: c.contact_id, canAsk: p.canAsk !== false, granted: Boolean(p.granted) };
      renderHead();
      paintCalls();
      return null;
    }
    return callDial(c);
  }).catch(function(e){
    CALL.busy = false;
    callFree(null, null);
    toast(callWhy(e));
    renderHead();
    paintCalls();
  });
}

function callDial(c){
  var stream = null, pc = null;
  if (c.channel_type === 'telegram_user'){
    var tid = null;
    return callMedia().then(function(s){
      stream = s;
      return api('/conversations/' + c.id + '/call', { method:'POST', body:{} });
    }).then(function(d){ tid = d.id; return callAudioOpen(d.id, stream) })
      .then(function(){
        CALL.id = tid; CALL.dir = 'out'; CALL.prov = 'tg'; CALL.pc = null; CALL.stream = stream;
        CALL.muted = false; CALL.since = 0; CALL.began = Date.now();
        CALL.answered = true; CALL.busy = false;
        CALL.last = { id:tid, provider:'tg', direction:'out', state:'dialing', name:c.display_name,
          phone:c.phone_e164, contactId:c.contact_id, conversationId:c.id };
        renderHead();
        paintCalls();
        pollCalls();
      })
      .catch(function(e){
        CALL.busy = false;
        callFree(null, stream);
        if (tid) api('/calls/' + encodeURIComponent(tid) + '/hangup', { method:'POST' }).catch(function(){});
        toast(callWhy(e));
        renderHead();
        paintCalls();
      });
  }
  return callMedia().then(function(s){
    stream = s;
    pc = callPeer(s, true);
    return pc.createOffer();
  }).then(function(o){ return pc.setLocalDescription(o) })
    .then(function(){ return callIce(pc) })
    .then(function(){
      return api('/conversations/' + c.id + '/call',
        { method:'POST', body:{ sdp: pc.localDescription.sdp } });
    })
    .then(function(d){
      CALL.id = d.id; CALL.dir = 'out'; CALL.prov = 'wa'; CALL.pc = pc; CALL.stream = stream;
      CALL.muted = false; CALL.since = 0; CALL.began = Date.now();
      CALL.answered = false; CALL.busy = false;
      CALL.last = { id:d.id, direction:'out', state:'dialing', name:c.display_name,
        phone:c.phone_e164, contactId:c.contact_id, conversationId:c.id };
      renderHead();
      paintCalls();
      pollCalls();
    })
    .catch(function(e){
      CALL.busy = false;
      callFree(pc, stream);
      if (e && e.message === 'no_permission'){
        CALL.ask = { conv: c.id, name: c.display_name || c.phone_e164 || '',
          contactId: c.contact_id, canAsk: true, granted: false };
      } else toast(callWhy(e));
      renderHead();
      paintCalls();
    });
}

function callHangup(){
  var id = CALL.id;
  if (!id) return;
  api('/calls/' + encodeURIComponent(id) + '/hangup', { method:'POST' }).catch(function(){});
  callDrop(L('Дзвінок завершено'));
}

function callDrop(text){
  var conv = CALL.last && CALL.last.conversationId;
  callReport(true);
  // До того, как закроется звук: запись берёт его из того же контекста.
  callRecStop();
  var sheet = CALL.sheet;
  CALL.sheet = null;
  if (sheet) callSheetSave(sheet, true).then(function(ok){ if (ok) toast(L('Картку клієнта збережено')) });
  callFree(CALL.pc, CALL.stream);
  if (CALL.id) CALL.gone[CALL.id] = 1;
  CALL.id = null; CALL.dir = null; CALL.prov = null; CALL.pc = null; CALL.stream = null;
  CALL.since = 0; CALL.last = null; CALL.muted = false; CALL.answered = false; CALL.st = null;
  callLive(false);
  if (text) toast(text);
  renderHead();
  paintCalls();
  // Отметка в ленте появляется, когда о конце звонка сообщит Meta, —
  // обычно через секунду-две после отбоя.
  if (conv) setTimeout(function(){ if (current === conv) loadThread(); refresh() }, 2500);
}

function callMute(){
  if (!CALL.stream) return;
  CALL.muted = !CALL.muted;
  CALL.stream.getAudioTracks().forEach(function(t){ t.enabled = !CALL.muted });
  paintCalls();
}

function callLive(on){
  if (CALL.tick){ clearInterval(CALL.tick); CALL.tick = null }
  if (CALL.meter){ clearInterval(CALL.meter); CALL.meter = null }
  if (on){
    CALL.tick = setInterval(callClock, 1000);
    CALL.meter = setInterval(callMeter, 500);
    callRecStart();
  }
  callClock();
}

/* ══════════════ Запись разговора ══════════════ */

/* Записывает кабинет, а не сервер: голос звонка WhatsApp идёт между
   браузером и Meta мимо нас, и услышать его больше негде. Микрофон и
   голос собеседника сводятся в одну дорожку, после отбоя файл уходит
   на сервер. Закрыли вкладку посреди разговора — записи не будет:
   вместе с вкладкой пропадает и сам звонок. */
var CALLREC = { record:false, keep:'both', crm:null };

function callRecLoad(){
  return api('/settings/calls/recording').then(function(d){
    CALLREC.record = Boolean(d && d.record);
    CALLREC.keep = (d && d.keep) || 'both';
    CALLREC.crm = (d && d.crm) || null;
  }).catch(function(){});
}

function callRecStart(){
  if (!CALLREC.record || CALL.rec || !CALL.id || !CALL.stream || !window.MediaRecorder) return;
  var type = recType();
  if (!type) return;
  callCtx();
  var ctx = CALL.actx;
  if (!ctx || !ctx.createMediaStreamDestination) return;
  try {
    var dest = ctx.createMediaStreamDestination();
    ctx.createMediaStreamSource(CALL.stream).connect(dest);
    var mr = new MediaRecorder(dest.stream, { mimeType: type, audioBitsPerSecond: 24000 });
    var rec = { mr: mr, chunks: [], type: type.split(';')[0], id: CALL.id, began: Date.now(),
      ctx: ctx, dest: dest, remote: false };
    mr.ondataavailable = function(e){ if (e.data && e.data.size) rec.chunks.push(e.data) };
    mr.start(5000);
    CALL.rec = rec;
    callRecRemote();
    if (ctx.state === 'suspended' && ctx.resume) ctx.resume().catch(function(){});
  } catch (e) { CALL.rec = null }
}

/* Голос собеседника появляется не одновременно с началом записи:
   у WhatsApp — когда браузер получит дорожку, у Telegram — когда
   заведётся узел воспроизведения. Подключаем, как только оба готовы. */
function callRecRemote(){
  var r = CALL.rec;
  if (!r || r.remote) return;
  try {
    if (CALL.prov === 'tg'){
      if (!CALL.playNode) return;
      CALL.playNode.connect(r.dest);
    } else {
      var a = el('callAudio');
      if (!a || !a.srcObject) return;
      r.ctx.createMediaStreamSource(a.srcObject).connect(r.dest);
    }
    r.remote = true;
  } catch (e) {}
}

function callRecStop(){
  var r = CALL.rec;
  CALL.rec = null;
  CALL.playNode = null;
  if (!r) return;
  var secs = Math.round((Date.now() - r.began) / 1000);
  r.mr.onstop = function(){
    // Две секунды — это не разговор, а случайно снятая трубка.
    if (secs < 2 || !r.chunks.length) return;
    callRecSend(r.id, new Blob(r.chunks, { type: r.type }), secs, 0);
  };
  try { r.mr.stop() } catch (e) {}
}

/* Файл уходит самим звуком. Отметка о звонке появляется в ленте через
   секунду-другую после отбоя, и сервер может её ещё не видеть —
   поэтому отказ «звонок не найден» и сбой связи повторяем. */
function callRecSend(id, blob, secs, n){
  var again = function(){
    if (n < 4) setTimeout(function(){ callRecSend(id, blob, secs, n + 1) }, 4000 * (n + 1));
    else toast(L('Запис розмови не зберігся'));
  };
  fetch('/calls/' + encodeURIComponent(id) + '/recording?seconds=' + secs, {
    method:'POST', headers:{ Authorization:'Bearer ' + TOKEN, 'content-type': blob.type }, body: blob
  }).then(function(r){
    if (r.ok){
      if (el('app').dataset.view === 'calls') tabCalls();
      else if (current) loadThread();
      return;
    }
    if (r.status === 404 || r.status >= 500) again();
    else if (r.status !== 409) toast(L('Запис розмови не зберігся'));
  }).catch(again);
}

/* Послушать запись. Файл закрыт входом, а тегу audio заголовок с
   ключом не передать — поэтому забираем его запросом и отдаём плееру
   уже как локальный объект. */
function recPlay(id, host){
  if (!host || host.dataset.busy) return;
  host.dataset.busy = '1';
  host.textContent = L('завантажуємо…');
  fetch('/calls/recordings/' + encodeURIComponent(id) + '/audio', { headers:{ Authorization:'Bearer ' + TOKEN } })
    .then(function(r){ if (!r.ok) throw new Error(String(r.status)); return r.blob() })
    .then(function(b){
      var a = document.createElement('audio');
      a.controls = true;
      a.className = 'recaud';
      a.src = URL.createObjectURL(b);
      host.textContent = '';
      host.appendChild(a);
      var p = a.play();
      if (p && p.catch) p.catch(function(){});
    })
    .catch(function(e){
      delete host.dataset.busy;
      host.textContent = String(e.message) === '410' ? L('запис уже лише в CRM') : L('не вдалося завантажити');
    });
}

function crmTitle(k){ return k === 'bitrix24' ? 'Bitrix24' : k === 'pipedrive' ? 'Pipedrive' : k === 'zoho' ? 'Zoho CRM' : 'CRM' }

/* Где запись и что с ней: кнопка «слухати», пока файл у нас, и одна
   строка про CRM — передано, ждёт клиента в CRM или CRM отказала. */
function recCell(rec){
  if (!rec) return '<span class="dim">—</span>';
  var crm = rec.crm === 'sent' ? '<span class="rectag ok">' + esc(L('у ') + crmTitle(rec.crmKind)) + '</span>'
    : rec.crm === 'pending' ? '<span class="rectag">' + esc(L('передаємо в CRM…')) + '</span>'
    : rec.crm === 'no_record' ? '<span class="rectag warn" title="' + esc(L('Запис піде в CRM, щойно клієнта там заведуть')) + '">' +
        esc(L('клієнта немає в CRM')) + '</span>'
    : rec.crm === 'failed' ? '<span class="rectag bad" title="' + esc(rec.error || '') + '">' + esc(L('CRM не прийняла')) + '</span>' +
        '<button class="ghost mini" data-recrm="' + esc(rec.id) + '">' + esc(L('ще раз')) + '</button>'
    : '';
  return '<div class="reccell">' +
    (rec.here
      ? '<span class="rechost"><button class="ghost mini" data-recplay="' + esc(rec.id) + '">' + icon('play') + esc(L('Слухати')) + '</button></span>'
      : '') + crm + '</div>';
}

function recWire(root){
  Array.prototype.forEach.call(root.querySelectorAll('[data-recplay]'), function(b){
    b.onclick = function(ev){ ev.stopPropagation(); recPlay(b.dataset.recplay, b.parentNode) };
  });
  Array.prototype.forEach.call(root.querySelectorAll('[data-recrm]'), function(b){
    b.onclick = function(ev){
      ev.stopPropagation();
      busy(b, true);
      api('/calls/recordings/' + encodeURIComponent(b.dataset.recrm) + '/crm', { method:'POST' })
        .then(function(){ toast(L('Передаємо запис у CRM')); setTimeout(function(){ if (el('app').dataset.view === 'calls') tabCalls() }, 2500) })
        .catch(function(){ busy(b, false); toast(L('Не вдалося передати запис')) });
    };
  });
  Array.prototype.forEach.call(root.querySelectorAll('.reccell, .recaud'), function(n){
    n.onclick = function(ev){ ev.stopPropagation() };
  });
}

/* Настройка записи — на странице журнала: там же, где записи потом
   слушают. Видит её администратор. */
function recSettings(){
  if (!isAdmin()) return '';
  var noCrm = !CALLREC.crm;
  return '<div class="card recset">' +
    '<div class="recset-h"><div><b>' + esc(L('Запис розмов')) + '</b>' +
      '<div class="hint">' + esc(L('Кабінет записує розмову, поки дзвінок іде у цій вкладці: голос оператора і клієнта в одному файлі. Попереджайте клієнтів про запис — у більшості країн це обовʼязково.')) + '</div></div>' +
      '<input type="checkbox" class="sw" role="switch" id="recSw"' + (CALLREC.record ? ' checked' : '') + '></div>' +
    (CALLREC.record
      ? '<div class="fld2" style="margin-top:12px"><label>' + esc(L('Де зберігати')) + '</label>' +
        '<select id="recKeep"' + (noCrm ? ' disabled' : '') + '>' +
          (noCrm
            ? '<option>' + esc(L('У кабінеті')) + '</option>'
            : '<option value="both"' + (CALLREC.keep !== 'crm' ? ' selected' : '') + '>' + esc(L('У CRM і в кабінеті')) + '</option>' +
              '<option value="crm"' + (CALLREC.keep === 'crm' ? ' selected' : '') + '>' + esc(L('Лише в CRM')) + '</option>') +
        '</select></div>' +
        '<div class="hint">' + esc(noCrm
          ? L('CRM не підключена, тому записи лежать лише в кабінеті. Підключіть CRM — і запис потраплятиме в картку клієнта.')
          : CALLREC.keep === 'crm'
          ? L('Запис іде в картку клієнта у ') + crmTitle(CALLREC.crm) + L(' і після цього видаляється з кабінету. Поки CRM його не прийняла, він лежить тут.')
          : L('Запис іде в картку клієнта у ') + crmTitle(CALLREC.crm) + L(' і лишається в кабінеті — його можна слухати з журналу й з розмови.')) + '</div>'
      : '') +
    '<div class="err" id="recErr"></div></div>';
}

function recSettingsWire(){
  var save = function(){
    var keep = el('recKeep') && !el('recKeep').disabled ? el('recKeep').value : 'both';
    return api('/settings/calls/recording', { method:'PUT', body:{ record: el('recSw').checked, keep: keep } })
      .then(function(d){
        CALLREC.record = Boolean(d.record); CALLREC.keep = d.keep; CALLREC.crm = d.crm || null;
        toast(CALLREC.record ? L('Розмови записуються') : L('Запис розмов вимкнено'));
        tabCalls();
      })
      .catch(function(){ if (el('recErr')) el('recErr').textContent = L('Не вдалося зберегти') });
  };
  if (el('recSw')) el('recSw').onchange = save;
  if (el('recKeep')) el('recKeep').onchange = save;
}

function callClock(){
  var n = el('callT');
  if (!n || !CALL.since) return;
  var s = Math.max(0, Math.floor((Date.now() - CALL.since) / 1000));
  var m = Math.floor(s / 60), r = s % 60;
  n.textContent = m + ':' + (r < 10 ? '0' : '') + r;
}

/* Звонок слышно. Два коротких тона раз в две секунды — рисуются
   звуковой картой, файла нет. Браузер даёт звучать только странице, с
   которой человек уже что-то делал; на только что открытой вкладке
   звонок будет немым, и это ограничение браузера, а не наше. */
function callRing(on){
  if (!on){
    if (CALL.ring){
      clearInterval(CALL.ring.t);
      try { CALL.ring.ctx.close() } catch (e) {}
      CALL.ring = null;
    }
    return;
  }
  if (CALL.ring) return;
  var AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  try {
    var ctx = new AC();
    var beep = function(){
      if (ctx.state === 'suspended' && ctx.resume) ctx.resume().catch(function(){});
      [0, 0.28].forEach(function(at){
        var o = ctx.createOscillator(), g = ctx.createGain();
        o.type = 'sine';
        o.frequency.value = at ? 660 : 520;
        g.gain.setValueAtTime(0.0001, ctx.currentTime + at);
        g.gain.exponentialRampToValueAtTime(0.16, ctx.currentTime + at + 0.03);
        g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + at + 0.24);
        o.connect(g);
        g.connect(ctx.destination);
        o.start(ctx.currentTime + at);
        o.stop(ctx.currentTime + at + 0.26);
      });
    };
    beep();
    CALL.ring = { ctx: ctx, t: setInterval(beep, 1900) };
  } catch (e) {}
}

function callAskSend(yes){
  var a = CALL.ask;
  if (!a) return;
  if (!yes){ CALL.ask = null; paintCalls(); return }
  a.busy = true;
  paintCalls();
  api('/conversations/' + a.conv + '/call-permission',
    { method:'POST', body:{ text: L('Можна вам зателефонувати у WhatsApp?') } })
    .then(function(){
      CALL.ask = null;
      toast(L('Запит надіслано. Відповідь клієнта зʼявиться в чаті'));
      paintCalls();
      if (current === a.conv) loadThread();
    })
    .catch(function(e){
      CALL.ask = null;
      toast((e && e.payload && e.payload.message) || L('Не вдалося надіслати запит'));
      paintCalls();
    });
}

function callWho(c){
  return '<div class="cw">' +
    chAvatar(c.provider === 'tg' ? 'telegram_user' : 'whatsapp', c.contactId, c.name || c.phone) +
    '<div class="cn"><b>' + esc(c.name || c.phone || L('Без імені')) + '</b>';
}

/**
 * Карточки звонков в углу.
 *
 * Перерисовываются только когда что-то изменилось: опрос идёт раз в
 * две секунды, и карточка, которая каждый раз появляется заново,
 * мигала бы и сбрасывала нажатие, сделанное в эту секунду.
 */
function paintCalls(){
  var dock = el('callDock');
  if (!dock){
    dock = document.createElement('div');
    dock.id = 'callDock';
    /* Карточки перерисовываются целиком при каждой перемене звонка, а
       в форму клиента человек в это время печатает. Поэтому у формы
       свой узел, и перерисовка карточек её не трогает. */
    dock.innerHTML = '<div id="callCards"></div><div id="callSheet"></div>';
    document.body.appendChild(dock);
  }
  var html = '', key = '', ringing = false, fullShown = false;

  if (CALL.id && CALL.last){
    var m = CALL.last;
    var talking = Boolean(CALL.since);
    var sub = talking ? L('Розмова') + ' · ' + callChName(m)
      : CALL.dir === 'in' ? L('Зʼєднуємо…')
      : m.remoteRinging ? L('Йдуть гудки…') : L('Дзвонимо…');
    key += 'me:' + CALL.id + ':' + (talking ? 1 : 0) + ':' + (m.remoteRinging ? 1 : 0) + ':' + (CALL.muted ? 1 : 0) +
      ':' + (CALL.rec ? 'r' : '') + '|';
    html += '<div class="callc">' + callWho(m) + '<span>' + esc(sub) + '</span></div>' +
      (talking && CALL.rec ? '<div class="crec" title="' + esc(L('Розмова записується')) + '"><i></i>' + esc(L('запис')) + '</div>' : '') +
      (talking ? '<div class="ct" id="callT">0:00</div>' : '') + '</div>' +
      (talking
        ? '<div class="clv" title="' + esc(L('Рівень мікрофона')) + '"><i id="callLvl"></i></div>' +
          '<div class="cwarn" id="callWarn" style="display:none"></div>'
        : '') +
      '<div class="cb">' +
      (talking
        ? '<button class="soft' + (CALL.muted ? ' on' : '') + '" id="callMuteB">' +
          esc(CALL.muted ? L('Мікрофон вимкнено') : L('Вимкнути мікрофон')) + '</button>'
        : '') +
      '<button class="end' + (talking ? ' rnd' : '') + '" id="callEndB" title="' + esc(L('Завершити')) +
        '" aria-label="' + esc(L('Завершити')) + '">' + icon('phoneOff') +
        (talking ? '' : '<span>' + esc(L('Скасувати')) + '</span>') + '</button>' +
      '</div></div>';
  }

  CALL.list.forEach(function(c){
    if (c.id === CALL.id || c.direction !== 'in' || c.state !== 'ringing' || CALL.gone[c.id]) return;
    var wait = CALL.busy === c.id;
    if (!wait && !CALL.id) ringing = true;
    /* Входящий — на весь экран: это единственное, что сейчас важно, и
       искать его в углу не надо. Свернуть можно, если разговор по
       переписке важнее; во время своего разговора второй вызов экран
       не занимает. */
    var full = !CALL.id && !CALL.min[c.id] && !fullShown;
    key += 'in:' + c.id + ':' + (wait ? 1 : 0) + ':' + (CALL.id ? 1 : 0) + ':' + (full ? 1 : 0) + '|';
    if (full){
      fullShown = true;
      html += '<div class="callfull" role="dialog" aria-label="' + esc(L('Вхідний дзвінок')) + '"><div class="cfin">' +
        '<div class="cfav">' +
          chAvatar(c.provider === 'tg' ? 'telegram_user' : 'whatsapp', c.contactId, c.name || c.phone) + '</div>' +
        '<div class="cfn">' + esc(c.name || c.phone || L('Без імені')) + '</div>' +
        '<div class="cfs">' + esc(wait ? L('Зʼєднуємо…') : L('Вхідний дзвінок') + ' · ' + callChName(c)) + '</div>' +
        (c.phone && c.name ? '<div class="cfp">' + esc(c.phone) + '</div>' : '') +
        '<div class="cfb">' +
          '<div><button class="cfno" data-cno="' + esc(c.id) + '"' + (wait ? ' disabled' : '') +
            ' aria-label="' + esc(L('Відхилити')) + '">' + icon('phoneOff') + '</button><span>' +
            esc(L('Відхилити')) + '</span></div>' +
          '<div><button class="cfyes" data-cyes="' + esc(c.id) + '"' + (wait ? ' disabled' : '') +
            ' aria-label="' + esc(L('Прийняти')) + '">' + icon('phone') + '</button><span>' +
            esc(L('Прийняти')) + '</span></div>' +
        '</div>' +
        '<button class="cfmin" data-cmin="' + esc(c.id) + '">' + esc(L('Згорнути')) + '</button>' +
        '</div></div>';
      return;
    }
    html += '<div class="callc' + (wait ? '' : ' ring') + '">' + callWho(c) +
      '<span>' + esc(wait ? L('Зʼєднуємо…') : L('Вхідний дзвінок') + ' · ' + callChName(c)) + '</span></div></div>' +
      '<div class="cb">' +
      '<button class="no" data-cno="' + esc(c.id) + '"' + (wait ? ' disabled' : '') + '>' +
        esc(L('Відхилити')) + '</button>' +
      // Пока идёт свой разговор, второй принять нечем: микрофон один.
      '<button class="yes" data-cyes="' + esc(c.id) + '"' + (wait || CALL.id ? ' disabled' : '') + '>' +
        icon('phone') + '<span>' + esc(L('Прийняти')) + '</span></button>' +
      '</div></div>';
  });

  if (CALL.ask){
    var a = CALL.ask;
    key += 'ask:' + a.conv + ':' + (a.busy ? 1 : 0) + ':' + (a.canAsk ? 1 : 0) + '|';
    html += '<div class="callc">' + callWho({ contactId:a.contactId, name:a.name }) +
      '<span>' + esc(L('Потрібен дозвіл на дзвінки')) + '</span></div></div>' +
      '<div class="cnote">' + esc(a.canAsk
        ? L('WhatsApp дозволяє дзвонити клієнту лише після його згоди. Надішлемо запит у чат — клієнт відповість однією кнопкою.')
        : (a.granted
          ? L('На сьогодні ліміт дзвінків цьому клієнту вичерпано. Спробуйте завтра.')
          : L('Запит уже надсилали. Meta дозволяє один запит на добу і два на тиждень — зачекайте на відповідь клієнта.'))) +
      '</div><div class="cb">' +
      '<button class="soft" id="callAskNo">' + esc(a.canAsk ? L('Не зараз') : L('Зрозуміло')) + '</button>' +
      (a.canAsk
        ? '<button class="yes" id="callAskYes"' + (a.busy ? ' disabled' : '') + '>' +
          esc(L('Запросити дозвіл')) + '</button>'
        : '') +
      '</div></div>';
  }

  if (dock.dataset.key !== key){
    dock.dataset.key = key;
    el('callCards').innerHTML = html;
    Array.prototype.forEach.call(dock.querySelectorAll('[data-cmin]'), function(b){
      b.onclick = function(){ CALL.min[b.dataset.cmin] = 1; paintCalls() };
    });
    Array.prototype.forEach.call(dock.querySelectorAll('[data-cyes]'), function(b){
      b.onclick = function(){ callAccept(b.dataset.cyes) };
    });
    Array.prototype.forEach.call(dock.querySelectorAll('[data-cno]'), function(b){
      b.onclick = function(){ callReject(b.dataset.cno) };
    });
    if (el('callEndB')) el('callEndB').onclick = callHangup;
    if (el('callMuteB')) el('callMuteB').onclick = callMute;
    if (el('callAskNo')) el('callAskNo').onclick = function(){ callAskSend(false) };
    if (el('callAskYes')) el('callAskYes').onclick = function(){ callAskSend(true) };
    paintAvatars();
  }
  callRing(ringing);
  callClock();
  callMeterPaint();
  callSheetSync();
  callNav();
}

/*
 * Форма клиента на время разговора.
 *
 * Пока человек говорит, ему нужно записывать: как зовут, куда писать,
 * о чём договорились. Форма открывается вместе со звонком, уже
 * заполненная тем, что известно, и сохраняет в карточку клиента — ту
 * же, что справа в диалоге. Несохранённое сохраняется само, когда
 * разговор закончен: забытая кнопка не должна стоить записи.
 */
function callSheetSync(){
  var box = el('callSheet');
  if (!box) return;
  var conv = CALL.id && CALL.last ? CALL.last.conversationId : null;
  if (!conv){
    if (box.innerHTML) box.innerHTML = '';
    return;
  }
  if (CALL.sheet && CALL.sheet.call === CALL.id) return;
  var m = CALL.last;
  var sh = CALL.sheet = { call: CALL.id, conv: conv, contactId: m.contactId || null,
    nm: m.name || '', ph: m.phone || '', em: '', note: '', t:{}, busy:false, last:'' };
  sh.o = { nm: sh.nm, ph: sh.ph, em: '' };
  callSheetDraw();
  api('/conversations/' + conv + '/card').then(function(d){
    if (CALL.sheet !== sh || !d || !d.contact) return;
    var ct = d.contact;
    sh.contactId = ct.id;
    sh.o = { nm: ct.display_name || '', ph: ct.phone_e164 || '', em: ct.email || '' };
    // Что человек уже успел набрать, ответ сервера не затирает.
    ['nm', 'ph', 'em'].forEach(function(f){ if (!sh.t[f]) sh[f] = sh.o[f] });
    var notes = d.notes || [];
    sh.last = notes.length ? String(notes[0].body || '') : '';
    callSheetDraw();
  }).catch(function(){});
}

function callSheetDraw(){
  var box = el('callSheet'), sh = CALL.sheet;
  if (!box || !sh) return;
  // Перерисовка посреди набора сбила бы курсор: поля только дозаполняем.
  if (el('csNm')){
    [['csNm','nm'],['csPh','ph'],['csEm','em']].forEach(function(x){
      var n = el(x[0]);
      if (n && !sh.t[x[1]] && document.activeElement !== n) n.value = sh[x[1]] || '';
    });
    if (el('csLast')){
      el('csLast').textContent = sh.last ? L('Остання нотатка: ') + sh.last.slice(0, 160) : '';
      el('csLast').style.display = sh.last ? '' : 'none';
    }
    return;
  }
  var f = function(id, key, label, type){
    return '<label><span>' + esc(label) + '</span><input id="' + id + '" data-cs="' + key + '" type="' + type +
      '" autocomplete="off" value="' + esc(sh[key] || '') + '"></label>';
  };
  box.innerHTML = '<div class="callc csheet">' +
    '<div class="csh">' + esc(L('Картка клієнта')) + '</div>' +
    f('csNm', 'nm', L('Імʼя'), 'text') + f('csPh', 'ph', L('Телефон'), 'tel') + f('csEm', 'em', L('Пошта'), 'email') +
    '<label><span>' + esc(L('Нотатка до розмови')) + '</span><textarea id="csNote" data-cs="note" rows="3" placeholder="' +
      esc(L('Про що домовились')) + '">' + esc(sh.note || '') + '</textarea></label>' +
    '<div class="csl" id="csLast" style="display:none"></div>' +
    '<div class="csr"><span id="csOk"></span><button class="soft" id="csSave">' + esc(L('Зберегти')) + '</button></div>' +
    '</div>';
  Array.prototype.forEach.call(box.querySelectorAll('[data-cs]'), function(n){
    n.oninput = function(){ sh[n.dataset.cs] = n.value; sh.t[n.dataset.cs] = 1 };
  });
  el('csSave').onclick = function(){ callSheetSave(sh, false) };
}

function callSheetSave(sh, quiet){
  if (!sh || !sh.contactId || sh.busy) return Promise.resolve(false);
  var body = {}, changed = false;
  [['nm','displayName'],['ph','phone'],['em','email']].forEach(function(f){
    var v = (sh[f[0]] || '').trim();
    // Пустое поле — «не знаю», а не «сотри»: известное не затираем.
    if (v && v !== (sh.o[f[0]] || '')){ body[f[1]] = v; changed = true }
  });
  var note = (sh.note || '').trim();
  if (!changed && !note) return Promise.resolve(false);
  sh.busy = true;
  var jobs = [];
  if (changed) jobs.push(api('/contacts/' + sh.contactId, { method:'PATCH', body: body }));
  if (note) jobs.push(api('/contacts/' + sh.contactId + '/notes', { method:'POST', body:{ body: note } }));
  return Promise.all(jobs).then(function(){
    sh.busy = false;
    if (body.displayName) sh.o.nm = body.displayName;
    if (body.phone) sh.o.ph = body.phone;
    if (body.email) sh.o.em = body.email;
    if (note){
      sh.last = note; sh.note = ''; delete sh.t.note;
      if (CALL.sheet === sh && el('csNote')) el('csNote').value = '';
    }
    if (CALL.sheet === sh){
      callSheetDraw();
      if (el('csOk')){
        el('csOk').textContent = L('збережено');
        setTimeout(function(){ if (el('csOk')) el('csOk').textContent = '' }, 2000);
      }
    }
    refresh();
    if (current === sh.conv) loadCard();
    return true;
  }).catch(function(e){
    sh.busy = false;
    if (!quiet) showErr(e);
    return false;
  });
}

/*
 * Раздел «Дзвінки»: все звонки компании списком.
 *
 * Это те же отметки, что стоят в лентах диалогов, собранные в одном
 * месте: когда звонили, с кем, чем кончилось и сколько говорили.
 * Строка ведёт в диалог. Колонка записи пока пустая: записи разговоров
 * нет, но место под неё уже есть.
 */
var CALLS = { rows:[], more:false, kind:'', busy:false, has:false };

/* Пункт в меню появляется, когда звонки есть на каком-то канале или
   уже были раньше: пустой раздел тем, кто не звонит, ни к чему. */
function callNav(){
  var b = el('railCalls');
  if (!b) return;
  var on = callChannelOn() || CALLS.has;
  if ((b.style.display !== 'none') !== on) b.style.display = on ? '' : 'none';
}

function callHow(r){
  if (r.result === 'answered') return L('Поговорили');
  if (r.direction === 'in') return r.result === 'declined' ? L('Відхилили') : L('Пропущений');
  if (!r.auto) return r.result === 'no_answer' ? L('Не взяв трубку') : L('Скинув дзвінок');
  return r.result === 'declined' ? L('Клієнт відхилив') : L('Клієнт не відповів');
}

function callLen(sec){
  if (!sec) return '—';
  var m = Math.floor(sec / 60), s = sec % 60;
  return m + ':' + (s < 10 ? '0' : '') + s;
}

function tabCalls(more){
  if (CALLS.busy) return;
  CALLS.busy = true;
  var q = ['limit=50'];
  if (CALLS.kind) q.push('kind=' + CALLS.kind);
  if (more && CALLS.rows.length) q.push('before=' + encodeURIComponent(CALLS.rows[CALLS.rows.length - 1].at));
  api('/calls/history?' + q.join('&')).then(function(d){
    CALLS.busy = false;
    CALLS.rows = (more ? CALLS.rows : []).concat((d && d.calls) || []);
    CALLS.more = Boolean(d && d.more);
    if (CALLS.rows.length) CALLS.has = true;
    if (el('app').dataset.view !== 'calls') return;

    var rows = CALLS.rows.map(function(r){
      var bad = r.result !== 'answered';
      return '<tr data-conv="' + esc(r.conversationId) + '">' +
        '<td class="cwhen"><b>' + esc(clockTime(r.at)) + '</b><span>' + esc(fmtDate(r.at)) + '</span></td>' +
        '<td><div class="cwho">' + chAvatar(r.channelType, r.contactId, r.name || r.phone) +
          '<div><b>' + esc(r.name || r.phone || L('Без імені')) + '</b>' +
          (r.phone && r.name ? '<span>' + esc(r.phone) + '</span>' : '') + '</div></div></td>' +
        '<td><span class="cres' + (bad ? ' bad' : '') + '">' + icon(bad ? 'phoneOff' : 'phone') +
          esc(callHow(r)) + '</span><span class="cdir">' +
          esc(r.direction === 'in' ? L('Вхідний') : L('Вихідний')) + '</span></td>' +
        '<td style="font-variant-numeric:tabular-nums">' + esc(callLen(r.seconds)) + '</td>' +
        '<td>' + esc(r.channelName || CH[r.channelType] || '') + '</td>' +
        '<td>' + esc(r.userName || '—') + '</td>' +
        '<td>' + recCell(r.recording) + '</td></tr>';
    }).join('');

    var pill = function(k, t){
      return '<button data-ck="' + k + '"' + (CALLS.kind === k ? ' class="on"' : '') + '>' + esc(t) + '</button>';
    };
    pageBox().innerHTML = '<div class="pg">' +
      pageHead(L('Дзвінки'), esc(L('Усі дзвінки компанії: коли, з ким і скільки тривала розмова.'))) +
      recSettings() +
      '<div class="calls-f">' + pill('', L('Усі')) + pill('in', L('Вхідні')) + pill('out', L('Вихідні')) +
        pill('missed', L('Пропущені')) + '</div>' +
      '<div class="card">' +
      (rows
        ? '<div style="overflow:auto"><table class="tbl calls-t"><thead><tr>' +
          L('<th>Коли</th><th>Клієнт</th><th>Дзвінок</th><th>Тривалість</th><th>Канал</th><th>Оператор</th><th>Запис</th>') +
          '</tr></thead><tbody>' + rows + '</tbody></table></div>' +
          (CALLS.more
            ? '<div class="calls-more"><button class="ghost" id="callsMore">' + esc(L('Показати ще')) + '</button></div>'
            : '')
        : '<div class="empty">' + esc(L('Дзвінків ще не було')) + '</div>') +
      '</div></div>';

    Array.prototype.forEach.call(pageBox().querySelectorAll('[data-ck]'), function(b){
      b.onclick = function(){ CALLS.kind = b.dataset.ck; tabCalls() };
    });
    Array.prototype.forEach.call(pageBox().querySelectorAll('tr[data-conv]'), function(tr){
      tr.onclick = function(){ setView('chats'); openConv(tr.dataset.conv) };
    });
    if (el('callsMore')) el('callsMore').onclick = function(){ tabCalls(true) };
    recWire(pageBox());
    recSettingsWire();
    paintAvatars();
    callNav();
  }).catch(function(){
    CALLS.busy = false;
    if (el('app').dataset.view !== 'calls') return;
    pageBox().innerHTML = '<div class="pg">' + pageHead(L('Дзвінки')) +
      '<div class="empty">' + esc(L('Журнал дзвінків недоступний')) + '</div></div>';
  });
}

/* Вкладку закрыли посреди разговора. Соединение браузер оборвёт сам,
   но Meta об этом узнает не сразу, а клиент будет слушать тишину.
   Отбой уходит запросом, который переживает закрытие страницы. */
window.addEventListener('pagehide', function(){
  if (!CALL.id) return;
  try {
    fetch('/calls/' + encodeURIComponent(CALL.id) + '/hangup',
      { method:'POST', keepalive:true, headers:{ Authorization:'Bearer ' + TOKEN } });
  } catch (e) {}
});

/** Звонки на странице канала: включены ли и переключатель. */
function waCallPanel(id){
  var box = el('waCallBox');
  if (!box) return;
  var draw = function(d, note){
    var on = Boolean(d && d.enabled);
    box.innerHTML = '<div class="pg-sec"><h3>' + esc(L('Дзвінки')) + '</h3><div class="tile">' +
      '<div class="wacall"><div class="wtxt"><b>' + esc(L('Голосові дзвінки у WhatsApp')) + '</b>' +
      '<span>' + esc(L('Клієнт бачить кнопку дзвінка у чаті з вашим номером, а оператор відповідає прямо в кабінеті, через мікрофон браузера. Вхідні дзвінки безкоштовні. Щоб подзвонити клієнту першим, потрібна його згода — кабінет сам запропонує її запросити; хвилини таких дзвінків Meta тарифікує.')) +
      '</span></div>' +
      (isAdmin()
        ? '<input type="checkbox" class="sw" role="switch" id="waCallSw" data-on="' + (on ? 1 : 0) + '"' +
          (on ? ' checked' : '') + ' aria-label="' + esc(L('Голосові дзвінки у WhatsApp')) + '">'
        : '<span class="pill">' + esc(on ? L('увімкнено') : L('вимкнено')) + '</span>') +
      '</div>' +
      (d && d.restricted
        ? '<div class="err" style="margin-top:10px">' + esc(L('Meta тимчасово обмежила дзвінки на цьому номері: ') + d.restricted) + '</div>'
        : '') +
      (note ? '<div class="err" style="margin-top:10px">' + esc(note) + '</div>' : '') +
      '</div></div>';
    var sw = el('waCallSw');
    if (sw) sw.onchange = function(){
      var want = sw.checked;
      sw.disabled = true;
      api('/settings/channels/' + id + '/calling', { method:'POST', body:{ enabled: want } })
        .then(function(r){
          for (var i = 0; i < CHANNELS.length; i++) if (CHANNELS[i].id === id){
            CHANNELS[i].meta = CHANNELS[i].meta || {};
            CHANNELS[i].meta.calling = Boolean(r && r.enabled);
          }
          draw({ enabled: Boolean(r && r.enabled), restricted: d && d.restricted }, '');
          toast(want ? L('Дзвінки увімкнено') : L('Дзвінки вимкнено'));
        })
        .catch(function(e){
          draw(d, L('Meta не дозволила змінити налаштування: ') +
            ((e && e.payload && e.payload.message) || L('невідома причина')) + '. ' +
            L('Найчастіше причина — добовий ліміт номера менший за 2000 отримувачів: дзвінки Meta вмикає лише з нього.'));
        });
    };
  };
  box.innerHTML = '<div class="pg-sec"><h3>' + esc(L('Дзвінки')) + '</h3><div class="tile"><div class="sub">' +
    esc(L('Питаємо в Meta…')) + '</div></div></div>';
  api('/settings/channels/' + id + '/calling')
    .then(function(d){
      draw(d, d && d.known === false
        ? L('Не вдалося дізнатись стан у Meta: ') + (d.message || '') : '');
    })
    .catch(function(){ draw({ enabled:false }, L('Не вдалося дізнатись стан у Meta')) });
}

/**
 * Заметка для команды.
 *
 * Уходит своей ручкой, а не отправкой с признаком: путь отправки кладёт
 * сообщение в очередь и отдаёт каналу, и одно неверное условие в нём
 * означало бы «клієнт бреше», уехавшее клиенту. Здесь очереди нет.
 *
 * После сохранения режим выключается сам: заметка — это отступление, а
 * не разговор, и следующее, что человек напишет, почти всегда адресовано
 * клиенту.
 */
/* Знаки основного набора GSM: текст целиком из них идёт по 160 в одном
   SMS. Любой другой знак — кириллица в первую очередь — оставляет 70.
   Тот же счёт ведёт сервер; здесь он нужен, чтобы человек видел цену
   до отправки, а не после. */
var GSM_SET = '@£$¥èéùìòÇØøÅåΔ_ΦΓΛΩΠΨΣΘΞÆæßÉ !"#¤%&()*+,-./0123456789:;<=>?' +
  '¡ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÑÜ§¿abcdefghijklmnopqrstuvwxyzäöñüà' +
  String.fromCharCode(10, 13, 39);
var GSM_WIDE = '^{}[~]|€' + String.fromCharCode(92);

function smsMeasure(text){
  var uni = false, n = 0, i, ch;
  for (i = 0; i < text.length; i++){
    ch = text.charAt(i);
    if (GSM_SET.indexOf(ch) >= 0) n += 1;
    else if (GSM_WIDE.indexOf(ch) >= 0) n += 2;
    else { uni = true; break }
  }
  if (uni){
    n = text.length;
    return { chars:n, parts: n ? (n <= 70 ? 1 : Math.ceil(n / 67)) : 0, limit:661 };
  }
  return { chars:n, parts: n ? (n <= 160 ? 1 : Math.ceil(n / 153)) : 0, limit:1521 };
}

function smsCount(){
  var box = el('smsCount'), ta = el('txt');
  if (!box || !ta) return;
  var m = smsMeasure(ta.value.trim());
  box.textContent = m.chars + ' / ' + m.limit + ' · ' + m.parts + ' SMS';
  box.style.color = m.chars > m.limit ? 'var(--crit)' : '';
}

/**
 * SMS клиенту.
 *
 * Своя ручка на сервере: в очередь канала текст не попадает и уйти в
 * WhatsApp вместо SMS не может. После отправки режим выключается сам,
 * как у заметки: SMS — отступление от разговора, и следующее сообщение
 * почти всегда снова в мессенджер.
 */
function sendSms(text){
  if (!text || !current) return;
  var m = smsMeasure(text);
  if (m.chars > m.limit){
    el('sendErr').textContent = L('Текст задовгий для SMS');
    return;
  }
  busy(el('send'), true);
  el('sendErr').textContent = '';
  api('/conversations/' + current + '/sms', { method:'POST', body:{ text: text } })
    .then(function(){
      smsMode = false;
      el('txt').value = '';
      renderComposer(true);
      lastThread = null;
      loadThread();
      toast(L('SMS надіслано'));
    })
    .catch(function(e){
      var p = e.payload || {};
      el('sendErr').textContent =
        p.error === 'no_phone' ? L('У картці клієнта немає телефону — додайте його, щоб надіслати SMS') :
        p.error === 'not_connected' ? L('TurboSMS не підключено — це робиться в інтеграціях') :
        p.error === 'text_too_long' ? L('Текст задовгий для SMS') :
        p.error === 'too_many' ? L('Забагато SMS за хвилину — зачекайте трохи') :
        p.detail || L('Не вдалося надіслати SMS');
      busy(el('send'), false);
      // Отказ TurboSMS уже лежит в ленте отметкой — показываем её.
      if (p.error === 'sms_failed'){ lastThread = null; loadThread() }
    });
}

/**
 * «Надіслати SMS» под закрытым окном WhatsApp.
 *
 * Окно закрыто — свободный текст в WhatsApp не уйдёт, остаются
 * шаблоны. SMS идёт мимо канала и окна не знает, поэтому предложить
 * его надо именно здесь, а не только в поле, которого сейчас нет.
 */
function smsOffer(box, c){
  if (!SMS.ready || !c || !c.phone_e164) return;
  var b = document.createElement('button');
  b.className = 'ghost';
  b.id = 'smsOffer';
  b.style.margin = '0 16px 12px';
  b.textContent = L('Надіслати SMS');
  b.onclick = function(){ smsMode = true; noteMode = false; renderComposer(true) };
  box.appendChild(b);
}

function saveNote(text){
  if (!text || !current) return;
  busy(el('send'), true);
  el('sendErr').textContent = '';
  api('/conversations/' + current + '/notes', { method:'POST', body:{ text: text } })
    .then(function(){
      noteMode = false;
      el('txt').value = '';
      renderComposer(true);
      lastThread = null;
      loadThread();
    })
    .catch(function(e){
      el('sendErr').textContent = (e.payload && e.payload.detail) ||
        L('Не вдалося зберегти нотатку');
    })
    .then(function(){ if (el('send')) busy(el('send'), false) });
}

/**
 * Черновик от ИИ.
 *
 * Текст подставляется в поле ответа и не уходит клиенту: последнее
 * слово за оператором. Уже набранное не затирается — дописываем ниже,
 * иначе одно нажатие стёрло бы готовую фразу.
 */
function aiDraft(){
  var b = el('ai'), ta = el('txt');
  if (!b || !current) return;
  busy(b, true);
  api('/conversations/' + current + '/ai-draft', { method:'POST' })
    .then(function(r){
      var text = (r && r.text) || '';
      if (!text) return;
      ta.value = ta.value.trim() ? ta.value.trim() + NL + text : text;
      ta.style.height = 'auto';
      ta.style.height = Math.min(ta.scrollHeight, 150) + 'px';
      ta.focus();
    })
    .catch(function(e){
      var p = e.payload || {};
      alertLine(p.error === 'not_connected'
        ? L('ШІ не підключений — увімкніть його в розділі «Інтеграції»')
        : p.error === 'nothing_to_answer' ? L('У діалозі ще немає тексту, на який відповідати')
        : p.detail ? p.detail
        /* Отказ без причины бывает один: до нашей ручки запрос не
           дошёл. Тогда полезен хотя бы код — по нему видно, это
           устаревшая страница (404) или упавший сервер. */
        : e.status ? L('ШІ не відповів (') + e.status + ')'
        : L('Не вдалося звернутися до сервера'));
    })
    .then(function(){ busy(b, false) });
}

function expand(ta){
  var t = ta.value.trim();
  if (t.charAt(0) !== '/') return false;
  var hit = QR.filter(function(q){ return q.shortcut === t.slice(1) })[0];
  if (!hit) return false;
  useTemplate(hit);
  return true;
}

/**
 * Подстановка шаблона в поле ответа.
 *
 * Файл шаблона не скачивается в браузер и не загружается заново: он уже
 * лежит в хранилище, и при отправке уходит ссылка на него. Оператор
 * видит прикреплённый файл ровно так же, как если бы выбрал его с диска,
 * и может снять его крестиком.
 */
function useTemplate(q){
  var ta = el('txt');
  ta.value = q.body;
  ta.style.height = 'auto';
  ta.style.height = Math.min(ta.scrollHeight, 150) + 'px';
  var f = (q.attachments || [])[0];
  dropPending();
  pendingFile = f
    ? { qr: { id: q.id, index: 0 }, name: f.filename || L('файл'), size: f.size || 0, type: f.mime }
    : null;
  renderComposer(true);
  var t2 = el('txt');
  if (t2) { t2.focus(); t2.setSelectionRange(t2.value.length, t2.value.length) }
}

function toggleTemplates(){
  var b = el('tplBox');
  if (b.style.display !== 'none'){ b.style.display='none'; return }
  if (!QR.length){
    b.innerHTML = L('<div class="qr" style="cursor:default"><b>Шаблонів поки немає.</b> ') +
      L('<span class="x">Створіть їх у розділі «Шаблони» — потім вставляються командою /імʼя ') +
      L('або звідси, разом з файлом.</span></div>');
    b.style.display = 'block';
    return;
  }
  /* Папки и здесь: список в поле ответа — тот же список, что в
     настройках, и порядок в них обязан совпадать. Заголовок папки
     показывается только тогда, когда папка есть: в плоском списке
     лишняя строка сверху была бы просто шумом. */
  b.innerHTML = qrGroups().map(function(g){
    return (g.folder ? '<div class="qfdl">' + esc(g.folder) + '</div>' : '') +
      g.items.map(function(q){
        var n = (q.attachments || []).length;
        return '<div class="qr" data-i="' + QR.indexOf(q) + '"><b>/' + esc(q.shortcut) + '</b>' +
          (n ? '<span class="chip">📎 ' + n + '</span> ' : '') +
          '<span class="x">' + esc(q.body) + '</span></div>';
      }).join('');
  }).join('');
  b.style.display = 'block';
  Array.prototype.forEach.call(b.querySelectorAll('[data-i]'), function(node){
    node.onclick = function(){
      useTemplate(QR[Number(node.dataset.i)]);
      b.style.display = 'none';
    };
  });
}


/* ── Шаблоны WhatsApp ─────────────────────────────────────────────
   Вне суточного окна WhatsApp разрешает только их. Список берём у Meta
   при каждом открытии: шаблон могли одобрить или отклонить только что,
   а устаревший список означает отказ при отправке. */

var WATPL = { list:[], conv:null };

function waTemplates(box, c){
  WATPL.conv = c;
  box.innerHTML = L('<div class="blocked"><b>Вікно 24 години закрито.</b> ') +
    L('WhatsApp дозволяє продовжити розмову лише погодженим шаблоном.</div>') +
    L('<div id="waPick" class="hint">Завантажую шаблони...</div>');

  api('/channels/' + c.channel_id + '/whatsapp-templates')
    .then(function(d){
      WATPL.list = d.templates || [];
      if (!WATPL.list.length){
        el('waPick').innerHTML = L('<div class="hint">Погоджених шаблонів немає. ') +
          L('Створіть їх у кабінеті Meta: WhatsApp → Message templates.</div>');
        return;
      }
      el('waPick').innerHTML =
        '<div class="row2"><select id="waTpl">' +
        WATPL.list.map(function(t, i){
          return '<option value="' + i + '">' + esc(t.name) + ' · ' + esc(t.language) + '</option>';
        }).join('') + '</select></div><div id="waVars"></div>' +
        L('<div class="acts"><button id="waSend">Надіслати шаблон</button></div>') +
        '<div class="err" id="waTplErr"></div>';

      el('waTpl').onchange = waVars;
      el('waSend').onclick = waSendTemplate;
      waVars();
    })
    .catch(function(){
      el('waPick').innerHTML = L('<div class="hint">Не вдалося отримати шаблони від Meta.</div>');
    });
}

/* Значения переменных. Показываем и сам текст шаблона: по имени вроде
   order_update_v3 оператор не поймёт, что именно уйдёт клиенту. */
function waVars(){
  var t = WATPL.list[Number(el('waTpl').value)] || {};
  var rows = '';
  for (var i = 1; i <= (t.variables || 0); i++){
    rows += '<div class="row2"><input class="waVar" data-n="' + i + '" placeholder="{{' + i + '}}"></div>';
  }
  el('waVars').innerHTML =
    '<div class="hint" style="white-space:pre-wrap">' + esc(t.body || '') + '</div>' + rows;
}

/* Подстановка значений вместо {{1}}, {{2}} …
   Без регулярного выражения намеренно: обратные слэши в этом файле
   запрещены — он целиком попадает в шаблонную строку, и «слэш эс»
   доехал бы до браузера просто буквой «эс». */
function waFill(text, params){
  var out = String(text || '');
  for (var i = 0; i < params.length; i++){
    var n = String(i + 1);
    out = out.split('{{' + n + '}}').join(params[i]);
    out = out.split('{{ ' + n + ' }}').join(params[i]);
  }
  return out;
}

function waSendTemplate(){
  var t = WATPL.list[Number(el('waTpl').value)];
  if (!t) return;

  var params = Array.prototype.map.call(document.querySelectorAll('.waVar'), function(x){
    return x.value.trim();
  });
  if (params.some(function(v){ return !v })){
    el('waTplErr').textContent = L('Заповніть усі значення шаблону');
    return;
  }

  // В ленте показываем текст с подставленными значениями: оператор
  // должен видеть, что именно ушло клиенту, а не имя шаблона.
  var shown = waFill(t.body || t.name, params);

  busy(el('waSend'), true);
  api('/conversations/' + current + '/messages', { method:'POST', body:{
    text: shown,
    template: { name:t.name, language:t.language, params:params }
  }})
    .then(function(){ lastThread = null; loadThread(); renderComposer(true) })
    .catch(function(e){
      busy(el('waSend'), false);
      el('waTplErr').textContent = ((e.payload||{}).detail) || L('Не вдалося надіслати');
    });
}


/* ── Смайлы ───────────────────────────────────────────────────────
   Набор и вставка — общие с виджетом в карточке Zoho, они приходят
   из theme.ts. Здесь остаётся только показ и скрытие панели. */

function toggleEmoji(){
  var b = el('emoBox');
  if (!b) return;
  if (b.style.display !== 'none'){ b.style.display = 'none'; return }
  b.innerHTML = emoPanel();
  b.style.display = 'block';
  Array.prototype.forEach.call(b.querySelectorAll('[data-e]'), function(x){
    x.onclick = function(){ emoInsert(el('txt'), x.dataset.e) };
  });
}

/* ── Ответ на сообщение и реакции ────────────────────────────────── */

/**
 * Набор эмодзи не произвольный. Telegram принимает только фиксированный
 * список; всё остальное отклоняется с 400. Здесь — самые ходовые из него.
 */
var EMOJI = ['👍','👎','❤','🔥','🎉','😁','😢','🙏','👌','🤔'];

function bindMessageTools(){
  Array.prototype.forEach.call(el('msgs').querySelectorAll('[data-stt]'), function(b){
    b.onclick = function(){
      busy(b, true);
      api('/messages/' + b.dataset.stt + '/transcribe', { method:'POST', body:{ index: Number(b.dataset.i) } })
        .then(function(){ lastThread = null; loadThread() })
        .catch(function(e){
          var p = e.payload || {};
          busy(b, false);
          toast(p.detail || L('Не вдалося розшифрувати'));
          if (p.error && p.error !== 'limit' && p.error !== 'network'){ lastThread = null; loadThread() }
        });
    };
  });
  Array.prototype.forEach.call(el('msgs').querySelectorAll('[data-retry]'), function(x){
    x.onclick = function(){
      x.textContent = L('ставлю в чергу...');
      api('/media/' + x.dataset.retry + '/' + x.dataset.i + '/retry', { method:'POST' })
        .then(function(){
          x.textContent = L('завантажую...');
          setTimeout(function(){ lastThread = null; loadThread() }, 2500);
        })
        .catch(function(e){
          // Показываем причину, а не «не вышло». Разница между
          // «нет ссылки на файл» и «сообщение не найдено» — это разница
          // между двумя совершенно разными поломками.
          var p = e.payload || {};
          x.textContent =
            p.error === 'no_file_reference' ? L('немає посилання на файл у Telegram')
            : p.error === 'not_found' ? L('повідомлення не знайдено')
            : p.error === 'unauthorized' ? L('немає доступу')
            : L('помилка ') + (e.status || '');
        });
    };
  });

  Array.prototype.forEach.call(el('msgs').querySelectorAll('[data-reply]'), function(b){
    b.onclick = function(){
      var wrap = b.closest('.mwrap');
      replyTo = {
        id: wrap.dataset.mid,
        ext: wrap.dataset.ext,
        text: wrap.dataset.text,
        mine: wrap.classList.contains('out')
      };
      renderComposer(true);
      if (el('txt')) el('txt').focus();
    };
  });

  Array.prototype.forEach.call(el('msgs').querySelectorAll('[data-react]'), function(b){
    b.onclick = function(e){
      e.stopPropagation();
      showPicker(b, b.dataset.react);
    };
  });
}

/*
 * Касание сообщения открывает его кнопки.
 *
 * На широком экране их показывает наведение, и этот обработчик там
 * ничего не меняет: стили держат кнопки видимыми по :hover, а класс
 * читается только в телефонных правилах.
 *
 * Слушаем ленту целиком: сообщения перерисовываются при каждом
 * обновлении, и привязка к самим пузырям терялась бы вместе с ними.
 * Открыт всегда один: две открытые строки кнопок подряд читаются как
 * часть переписки.
 */
el('msgs').addEventListener('click', function(e){
  var t = e.target;
  if (!t || !t.closest) return;
  // Нажали кнопку, ссылку или вложение — это их дело, а не наше.
  if (t.closest('.mtools, a, button, .att')) return;
  moreClose();
  var wrap = t.closest('.mwrap');
  var was = wrap && wrap.classList.contains('act');
  Array.prototype.forEach.call(el('msgs').querySelectorAll('.mwrap.act'), function(w){
    w.classList.remove('act');
  });
  if (wrap && !was) wrap.classList.add('act');
});

/**
 * Всплывающее окошко у элемента.
 *
 * Одно на страницу: второе открытое окошко — это всегда вопрос «какое
 * из них слушает мои щелчки». Закрывается щелчком мимо, но не внутри:
 * в списке с галочками внутрь щёлкают много раз подряд.
 */
function popBox(anchor, cls){
  var old = document.querySelector('.picker');
  if (old) old.remove();

  var box = document.createElement('div');
  box.className = 'picker' + (cls ? ' ' + cls : '');
  document.body.appendChild(box);
  box.onclick = function(ev){ ev.stopPropagation() };

  setTimeout(function(){
    document.addEventListener('click', function once(){
      box.remove();
      document.removeEventListener('click', once);
    });
  }, 0);
  return box;
}

/** Поставить окошко под элементом, а если внизу не помещается — над. */
function popAt(box, anchor){
  var r = anchor.getBoundingClientRect();
  box.style.left = Math.max(8, Math.min(r.left, window.innerWidth - box.offsetWidth - 8)) + 'px';
  var below = r.bottom + 6;
  box.style.top = (below + box.offsetHeight < window.innerHeight - 8
    ? below : Math.max(8, r.top - box.offsetHeight - 6)) + 'px';
}

/**
 * Выбор цвета.
 *
 * Квадратами, а не списком: в выпадающем списке браузер рисует строки
 * своим цветом, и выбор превращался в «Колір 7» — число, которое не
 * значит ничего, пока не выберешь и не посмотришь.
 */
function openPalette(anchor, current, onPick){
  var box = popBox(anchor, 'pal');
  box.innerHTML = SCOLORS.map(function(c){
    return '<button data-c="' + c + '"' + (c === current ? ' class="on"' : '') +
      ' style="background-color:' + c + '"></button>';
  }).join('');
  popAt(box, anchor);

  Array.prototype.forEach.call(box.children, function(btn){
    btn.onclick = function(){
      box.remove();
      onPick(btn.dataset.c);
    };
  });
}

/** Квадрат текущего цвета: он же кнопка выбора. */
function swatch(id, color){
  return '<button class="swatch" id="' + id + '" data-c="' + esc(color) + '" title="' +
    L('Колір') + '" style="background-color:' + esc(color) + '"></button>';
}

function wireSwatch(id, onPick){
  var b = el(id);
  if (!b) return;
  b.onclick = function(ev){
    ev.stopPropagation();
    openPalette(b, b.dataset.c, function(c){
      b.dataset.c = c;
      b.style.backgroundColor = c;
      if (onPick) onPick(c);
    });
  };
}

function showPicker(anchor, messageId){
  var box = popBox(anchor, 'emo');
  box.innerHTML = EMOJI.map(function(x){
    return '<button data-e="' + x + '">' + x + '</button>';
  }).join('') + '<button data-e="">✖</button>';
  popAt(box, anchor);

  Array.prototype.forEach.call(box.children, function(btn){
    btn.onclick = function(){
      box.remove();
      api('/messages/' + messageId + '/reactions', {
        method:'POST', body:{ emoji: btn.dataset.e || null }
      }).then(function(){
        // Реакция уходит в очередь: в ленте она появится, когда Telegram
        // подтвердит. Обновляем чуть позже, а не мгновенно.
        setTimeout(function(){ lastThread = null; loadThread() }, 900);
      }).catch(function(e){
        var p = e.payload || {};
        if (p.error === 'message_not_delivered_yet') alertLine(L('Повідомлення ще не доставлено'));
      });
    };
  });
}

function alertLine(text){
  var e = el('sendErr');
  if (!e) return;
  e.textContent = text;
  setTimeout(function(){ if (el('sendErr')) el('sendErr').textContent = '' }, 3000);
}

/** Тип вложения по MIME — от него зависит, как файл покажут у клиента. */
/**
 * Принять файл в поле ответа.
 *
 * Одна дорога на три входа: скрепка, вставка из буфера и
 * перетаскивание. Раньше проверка размера стояла только у скрепки, и
 * любой второй вход означал бы, что про двадцать мегабайт узнают уже
 * после долгой загрузки — от сервера.
 *
 * У снимка экрана из буфера имени нет: браузер отдаёт файл, который
 * называется «image.png» или не называется никак. Своё имя со
 * временем лучше по двум причинам: в переписке видно, когда снимок
 * сделан, и два снимка подряд не выглядят одним и тем же файлом.
 */
/*
 * Запись голосового.
 *
 * Микрофон включается по нажатию и выключается сразу после записи:
 * значок записи в браузере не должен гореть, пока человек печатает.
 * Запись не уходит сама — она ложится в поле как выбранный файл, её
 * можно прослушать и отменить. Отправленное голосом уже не вернёшь.
 *
 * Состояние записи живёт вне поля ответа: поле перерисовывается при
 * каждом обновлении разговора, а запись в этот момент идёт.
 */
var REC = null;
var VOICE_CH = { telegram_bot:1, telegram_user:1, whatsapp:1 };
var REC_MAX = 5 * 60;

function recType(){
  if (!window.MediaRecorder) return '';
  var list = ['audio/ogg;codecs=opus', 'audio/webm;codecs=opus', 'audio/mp4'];
  for (var i = 0; i < list.length; i++){
    try { if (MediaRecorder.isTypeSupported(list[i])) return list[i] } catch (e) {}
  }
  return '';
}

function recCan(c){
  return Boolean(c && VOICE_CH[c.channel_type] && navigator.mediaDevices &&
    navigator.mediaDevices.getUserMedia && recType());
}

function recClock(){
  var s = REC ? Math.floor((Date.now() - REC.at) / 1000) : 0;
  return Math.floor(s / 60) + ':' + (s % 60 < 10 ? '0' : '') + (s % 60);
}

function recStart(){
  if (REC) return;
  var type = recType();
  navigator.mediaDevices.getUserMedia({ audio:{ echoCancellation:true, noiseSuppression:true } })
    .then(function(stream){
      var rec = new MediaRecorder(stream, { mimeType: type });
      REC = { rec: rec, stream: stream, chunks: [], at: Date.now(), type: type, keep: true, conv: current };
      rec.ondataavailable = function(e){ if (e.data && e.data.size) REC.chunks.push(e.data) };
      rec.onstop = recDone;
      rec.start();
      REC.tick = setInterval(function(){
        if (!REC) return;
        if (el('recT')) el('recT').textContent = recClock();
        if (Date.now() - REC.at > REC_MAX * 1000) recStop(true);
      }, 500);
      renderComposer(true);
    })
    .catch(function(){
      alertLine(L('Браузер не дав доступу до мікрофона. Дозвольте його для цієї сторінки й спробуйте ще раз.'));
    });
}

function recStop(keep){
  if (!REC) return;
  REC.keep = keep;
  try { REC.rec.stop() } catch (e) { recDone() }
}

function recDone(){
  var r = REC;
  if (!r) return;
  REC = null;
  clearInterval(r.tick);
  try { r.stream.getTracks().forEach(function(t){ t.stop() }) } catch (e) {}
  // Ушли в другой разговор, пока шла запись, — она не должна попасть туда.
  if (!r.keep || r.conv !== current || !r.chunks.length){ renderComposer(true); return }
  var base = r.type.split(';')[0];
  var ext = base === 'audio/ogg' ? 'ogg' : base === 'audio/mp4' ? 'm4a' : 'webm';
  var f;
  try { f = new File(r.chunks, 'voice.' + ext, { type: base }) } catch (e) { renderComposer(true); return }
  dropPending();
  pendingFile = f;
  pendingVoice = Math.max(1, Math.round((Date.now() - r.at) / 1000));
  try { pendingUrl = URL.createObjectURL(f) } catch (e) { pendingUrl = null }
  renderComposer(true);
}

function takeFile(f){
  if (!f) return;
  // Двадцать мегабайт — предел Telegram для бота. Проверяем здесь,
  // чтобы человек узнал об этом до долгой загрузки, а не после.
  if (f.size > 20 * 1024 * 1024){
    alertLine(L('Файл більший за 20 МБ — Telegram не пропустить'));
    return;
  }
  var name = f.name || '';
  if (!name || name === 'image.png'){
    var d = new Date();
    var p = function(n){ return (n < 10 ? '0' : '') + n };
    var ext = (String(f.type || '').split('/')[1] || 'png').replace(/[^a-z0-9]/gi, '');
    name = 'screenshot-' + d.getFullYear() + p(d.getMonth() + 1) + p(d.getDate()) +
      '-' + p(d.getHours()) + p(d.getMinutes()) + p(d.getSeconds()) + '.' + ext;
    // File переименовать нельзя: имя у него только для чтения. Новый
    // объект с тем же содержимым — единственный честный способ.
    try { f = new File([f], name, { type: f.type }) } catch (e) { /* старый браузер — останется как есть */ }
  }
  dropPending();
  pendingFile = f;
  // Миниатюра нужна только картинке, и ссылка на неё живёт ровно
  // столько же, сколько сам файл: иначе каждая перерисовка поля
  // оставляла бы в памяти ещё одну.
  if (fileKind(f.type, f.name) === 'image'){
    try { pendingUrl = URL.createObjectURL(f) } catch (e) { pendingUrl = null }
  }
  renderComposer(true);
}

/** Забыть выбранный файл вместе со ссылкой на него. */
function dropPending(){
  if (pendingUrl){ try { URL.revokeObjectURL(pendingUrl) } catch (e) {} }
  pendingUrl = null;
  pendingFile = null;
  pendingVoice = 0;
}

function fileKind(mime, name){
  var m = String(mime || '');
  if (m.indexOf('image/') === 0) return 'image';
  if (m.indexOf('video/') === 0) return 'video';
  if (m.indexOf('audio/') === 0) return 'audio';
  return 'document';
}

function readAsBase64(file){
  return new Promise(function(resolve, reject){
    var fr = new FileReader();
    fr.onload = function(){
      // readAsDataURL отдаёт «data:тип;base64,ДАННЫЕ» — нужен хвост.
      var s = String(fr.result);
      resolve(s.slice(s.indexOf(',') + 1));
    };
    fr.onerror = function(){ reject(new Error('read_failed')) };
    fr.readAsDataURL(file);
  });
}

function send(){
  var ta = el('txt'), text = ta.value.trim();
  if (noteMode) return saveNote(text);
  if (smsMode) return sendSms(text);
  if (!text && !pendingFile) return;
  busy(el('send'), true);
  el('sendErr').textContent = '';

  var payload = { text: text };
  if (replyTo && replyTo.ext) payload.replyToExternalId = replyTo.ext;
  if (el('priv') && el('priv').checked) payload.privateReply = true;

  if (pendingFile && pendingFile.qr) {
    payload.attachment = { fromQuickReply: pendingFile.qr };
  }

  var prepared = pendingFile && !pendingFile.qr
    ? readAsBase64(pendingFile).then(function(b64){
        payload.attachment = {
          filename: pendingFile.name,
          mime: pendingFile.type || 'application/octet-stream',
          type: pendingVoice ? 'voice' : fileKind(pendingFile.type, pendingFile.name),
          dataBase64: b64
        };
      })
    : Promise.resolve();

  prepared
    .then(function(){
      return api('/conversations/' + current + '/messages', { method:'POST', body: payload });
    })
    .then(function(){
      ta.value = ''; ta.style.height = 'auto';
      replyTo = null; dropPending();
      renderComposer(true);
      lastThread = null;
      loadThread();
    })
    .catch(function(e){
      // Окно могло закрыться, пока оператор печатал — показываем причину,
      // а не «ошибка 409».
      var p = e.payload || {};
      el('sendErr').textContent =
        p.error === 'file_too_large' ? L('Файл більший за 20 МБ')
        : p.error === 'storage_write_failed' ? p.detail
        : p.error === 'comment_text_only' ? L('У коментарі йде тільки текст')
        : p.error === 'voice_not_supported' ? L('У цей канал голосові не надсилаються')
        : p.error === 'voice_format' ? p.detail
        : p.error === 'not_a_comment' ? L('В особисті відповідають лише на коментар')
        : p.reason || p.error || L('Не вдалося надіслати');
    })
    .then(function(){ busy(el('send'), false) });
}

/* ══════════════ Написать первым ══════════════
 *
 * Обычно диалог заводит клиент. Три канала разрешают обратное, и это
 * ровно те, ради которых компании держат номер: перезвонить по заявке
 * с сайта, прислать накладную, ответить на пропущенный звонок.
 *
 * Кнопки нет, пока нет ни одного такого канала: кнопка, которой некуда
 * вести, хуже отсутствующей. Сам список каналов в окне — тоже только
 * из умеющих: выбор, который потом ответит «этим нельзя», — это
 * вопрос, заданный впустую.
 */
/* Список тот же, что на сервере. Разойдись они — кнопка появлялась бы
   ради отказа, а это вопрос, заданный впустую. */
var START_TYPES = { telegram_user:1, whatsapp_user:1, whatsapp:1 };

function startChannels(){
  return CHANNELS.filter(function(c){
    return START_TYPES[c.type] && c.status !== 'disabled' && c.is_active !== false;
  });
}

function paintStartBtn(){
  var b = el('newConv');
  if (b) b.style.display = startChannels().length ? '' : 'none';
}

function startOpen(){
  var list = startChannels();
  if (!list.length) return;
  if (el('nVeil')) return;
  var v = document.createElement('div');
  v.className = 'veil';
  v.id = 'nVeil';
  v.innerHTML =
    '<div class="sheet" id="nSheet">' +
      L('<div class="nhead"><b>Написати першим</b>') +
      L('<button class="ghost mini" id="nX">Закрити</button></div>') +
      L('<div class="fld2"><label>Канал</label><select id="nCh">') +
        list.map(function(c){
          return '<option value="' + esc(c.id) + '" data-type="' + esc(c.type) + '">' +
            esc(c.display_name || CH[c.type] || c.type) + '</option>';
        }).join('') +
      '</select></div>' +
      L('<div class="fld2"><label>Телефон</label>') +
      L('<input id="nPh" placeholder="+380 67 000 00 00" inputmode="tel" autocomplete="off"></div>') +
      L('<div class="fld2"><label>Імʼя</label>') +
      L('<input id="nNm" placeholder="не обовʼязково" autocomplete="off"></div>') +
      '<div class="hint" id="nHint"></div>' +
      '<div class="err" id="nErr"></div>' +
      L('<div class="row2" style="margin-top:14px"><button id="nGo">Створити діалог</button></div>') +
    '</div>';
  document.body.appendChild(v);
  v.onclick = function(ev){ if (ev.target === v) startClose() };
  document.addEventListener('keydown', startEsc);
  el('nX').onclick = startClose;
  el('nCh').onchange = startHint;
  el('nGo').onclick = startGo;
  el('nPh').onkeydown = function(e){ if (e.key === 'Enter') startGo() };
  startHint();
  el('nPh').focus();
}

function startClose(){
  var v = el('nVeil');
  if (v) v.parentNode.removeChild(v);
  document.removeEventListener('keydown', startEsc);
}

function startEsc(e){ if (e.key === 'Escape') startClose() }

/* Чем уйдёт первое сообщение — говорим до того, как человек наберёт
   номер. WhatsApp Business принимает от нас только утверждённый
   шаблон, и узнать об этом после набора текста — значит набрать его
   зря. */
function startHint(){
  var o = el('nCh').options[el('nCh').selectedIndex];
  var t = o ? o.dataset.type : '';
  /* В Telegram человека находят и по имени пользователя. Поле одно:
     вставляют то, что есть, — номер, @нік или посилання t.me. */
  var tg = t === 'telegram_user';
  var lab = el('nPh').parentNode.querySelector('label');
  if (lab) lab.textContent = tg ? L('Телефон або @нік') : L('Телефон');
  el('nPh').placeholder = tg ? L('+380 67 000 00 00 або @username') : '+380 67 000 00 00';
  el('nPh').setAttribute('inputmode', tg ? 'text' : 'tel');
  el('nHint').innerHTML = (t === 'whatsapp' || t === 'whatsapp_cloud')
    ? L('WhatsApp Business дозволяє першим лише погоджений шаблон — його оберете у діалозі.')
    : t === 'telegram_user'
    ? L('Telegram знайде людину за номером або за іменем користувача: @нік чи посилання t.me. ' +
        'Номер потрапить у контакти цього акаунта — інакше Telegram адресата не віддає; ' +
        'з ніком контакт не створюється. Якщо людину не знайдено, повідомлення не піде, і ми це покажемо.')
    : L('Повідомлення піде звичайним текстом.');
}

function startGo(){
  var b = el('nGo');
  var channelId = el('nCh').value;
  var phone = el('nPh').value.trim();
  el('nErr').textContent = '';
  if (!phone){
    var ot = el('nCh').options[el('nCh').selectedIndex];
    el('nErr').textContent = ot && ot.dataset.type === 'telegram_user' ? L('Вкажіть номер або @нік') : L('Вкажіть номер');
    return;
  }
  busy(b, true);
  api('/conversations', { method:'POST', body:{
    channelId: channelId, phone: phone, name: el('nNm').value.trim()
  }})
    .then(function(r){
      startClose();
      // Список обновляем до открытия: новый диалог должен стоять в нём,
      // а не появиться через три секунды опроса.
      lastList = null;
      return refresh().then(function(){ openConv(r.id) });
    })
    .catch(function(e){
      var p = e.payload || {};
      el('nErr').textContent =
        p.error === 'bad_phone' ? L('Номер не схожий на телефон')
        : p.error === 'bad_username' ? L('Це не схоже ні на номер, ні на імʼя користувача Telegram')
        : p.error === 'username_not_supported' ? L('За ніком пише тільки Telegram — цьому каналу потрібен номер')
        : p.error === 'channel_cannot_start' ? L('Цим каналом першим написати не можна')
        : p.error === 'channel_inactive' ? L('Канал вимкнено')
        : p.error === 'channel_not_found' ? L('Канал не знайдено')
        : p.detail || L('Не вдалося створити діалог');
    })
    .then(function(){ if (el('nGo')) busy(b, false) });
}

/* ══════════════ Заказы клиента из CRM ══════════════ */

/* Заказы привязаны к диалогу, как и посылки: при смене разговора
   список прошлого клиента не должен мелькнуть в карточке нового. */
var ORDL = { conv:null, data:null };

/**
 * Последние заказы клиента из CRM — под кнопкой «Зібрати замовлення».
 *
 * Читаются из CRM при открытии карточки и не хранятся у нас: стадию
 * меняют там, и показывать сохранённую значило бы отвечать клиенту
 * вчерашним состоянием.
 */
function ordListLoad(force){
  if (!el('oList')) return;
  var conv = current;
  if (ORDL.conv === conv && ORDL.data && !force){ ordListPaint(); return }
  if (ORDL.conv !== conv){ ORDL.conv = conv; ORDL.data = null }
  ordListPaint();
  api('/conversations/' + conv + (ORD.crm === 'bitrix24' ? '/bitrix-orders' : '/orders'))
    .then(function(d){ if (current === conv){ ORDL.data = d; ordListPaint() } })
    .catch(function(e){
      if (current !== conv) return;
      ORDL.data = { orders:[], failed:(e.payload && e.payload.detail) || L('Не вдалося отримати замовлення з CRM') };
      ordListPaint();
    });
}

function ordListPaint(){
  var box = el('oList');
  if (!box) return;
  var d = ORDL.conv === current ? ORDL.data : null;
  if (!d){ box.innerHTML = L('<div class="dim" style="font-size:12.5px;margin-top:8px">Шукаємо замовлення в CRM…</div>'); return }
  var list = d.orders || [];
  box.innerHTML = d.failed
    ? '<div class="err" style="margin-top:8px">' + esc(d.failed) + '</div>'
    : !list.length
      ? L('<div class="dim" style="font-size:12.5px;margin-top:8px">У CRM замовлень цього клієнта ще немає.</div>')
      : list.map(function(o){
          var head = (o.number && o.number !== o.id ? '№' + o.number + ' · ' : '') + (o.title || L('Без назви'));
          return '<div class="npp">' +
            '<div><b>' + esc(head) + '</b>' +
              (o.stage ? '<span class="nps">' + esc(o.stage) + '</span>' : '') + '</div>' +
            '<div class="npm">' +
              esc([o.amount ? (Math.round(o.amount * 100) / 100) + (o.currency ? ' ' + o.currency : '') : '',
                   o.createdAt ? fmtDate(o.createdAt) : ''].filter(Boolean).join(' · ')) + '</div>' +
            (o.url ? '<div class="npa"><a href="' + esc(o.url) + '" target="_blank" rel="noopener">' +
              L('відкрити в CRM') + '</a></div>' : '') +
            '</div>';
        }).join('');
}

/* ══════════════ Нова пошта ══════════════ */

function npLoad(){
  return api('/settings/novaposhta').then(function(d){
    NP.accounts = (d && d.accounts) || [];
    NP.ready = NP.accounts.length > 0;
    if (cardData) renderCard();
    return d;
  }).catch(function(){ return null });
}

function npMoney(n){ return (Math.round(n * 100) / 100) + L(' грн') }

/** Одна посылка строкой: номер, состояние словами Новой почты, куда и когда. */
function npRow(p, extra){
  var where = [p.cityTo, p.placeTo].filter(Boolean).join(', ');
  var when = p.receivedAt ? L('отримано ') + p.receivedAt
    : p.eta ? L('очікується ') + p.eta : '';
  var money = [
    p.cod ? L('післяплата ') + npMoney(p.cod) : '',
    p.declared ? L('оголошена вартість ') + npMoney(p.declared) : ''
  ].filter(Boolean).join(' · ');
  var from = p.source === 'created' ? L('створена тут')
    : p.source === 'manual' ? L('привʼязана вручну') : L('знайдена за телефоном');
  return '<div class="npp g-' + esc(p.group) + '">' +
    '<div><b>' + esc(p.number) + '</b><span class="nps">' + esc(p.status || L('стан невідомий')) + '</span></div>' +
    (where ? '<div class="npm">' + esc(where) + '</div>' : '') +
    (when || money ? '<div class="npm">' + esc([when, money].filter(Boolean).join(' · ')) + '</div>' : '') +
    (p.recipient || p.description
      ? '<div class="npm">' + esc([p.recipient, p.description].filter(Boolean).join(' · ')) + '</div>' : '') +
    '<div class="npa">' + (extra === 'one' ? '' : esc(from) + (p.account ? ' · ' + esc(p.account) : '') + ' · ') +
      '<span data-npcopy="' + esc(p.number) + '">' + L('копіювати') + '</span> · ' +
      '<span data-npsay="' + esc(p.number) + '">' + L('у відповідь') + '</span>' +
      (extra === 'one' ? ' · <span data-nppin="' + esc(p.number) + '">' + L('привʼязати до клієнта') + '</span>' : '') +
      (p.source === 'manual' || p.source === 'created'
        ? ' · <span data-npdel="' + esc(p.number) + '">' + L('відкріпити') + '</span>' : '') +
    '</div></div>';
}

function npPaint(){
  var box = el('npList');
  if (!box) return;
  var d = NP.conv === current ? NP.data : null;
  if (!d){ box.innerHTML = L('<div class="dim" style="font-size:12.5px">Шукаємо посилки…</div>'); return }
  var list = d.parcels || [];
  box.innerHTML =
    (list.length ? list.map(function(p){ return npRow(p) }).join('')
      : '<div class="dim" style="font-size:12.5px">' +
        (d.phone ? L('За телефоном клієнта посилок за останні ') + esc(d.days) + L(' днів не знайдено.')
                 : L('У картці немає телефону — пошук посилок за номером клієнта неможливий.')) + '</div>') +
    (d.truncated ? L('<div class="hint">Відправок дуже багато — переглянуто лише найновіші.</div>') : '') +
    ((d.problems || []).length
      ? '<div class="err" style="margin-top:6px">' + esc(d.problems.join(' · ')) + '</div>' : '') +
    L('<div class="npa" style="font-size:11.5px;margin-top:6px;color:var(--t3)"><span id="npFresh" style="cursor:pointer;text-decoration:underline">оновити</span></div>');
  if (el('npOne')) el('npOne').innerHTML = NP.one && NP.conv === current ? npRow(NP.one, 'one') : '';
  npWireRows();
}

function npFetch(fresh){
  var conv = current;
  if (!conv || !NP.ready) return;
  if (NP.conv !== conv){ NP.conv = conv; NP.data = null; NP.one = null }
  npPaint();
  api('/conversations/' + conv + '/parcels' + (fresh ? '?fresh=1' : '')).then(function(d){
    if (current !== conv) return;
    NP.data = d;
    npPaint();
  }).catch(function(e){
    if (current !== conv) return;
    NP.data = { parcels:[], problems:[(e.payload && e.payload.detail) || L('Не вдалося отримати посилки')], phone:'x', days:'' };
    npPaint();
  });
}

function npWireRows(){
  var sec = el('npList') && el('npList').parentNode;
  if (!sec) return;
  if (el('npFresh')) el('npFresh').onclick = function(){ npFetch(true) };
  Array.prototype.forEach.call(sec.querySelectorAll('[data-npcopy]'), function(b){
    b.onclick = function(){ copyText(b.dataset.npcopy); toast(L('Номер скопійовано')) };
  });
  Array.prototype.forEach.call(sec.querySelectorAll('[data-npsay]'), function(b){
    b.onclick = function(){ npSay(b.dataset.npsay) };
  });
  Array.prototype.forEach.call(sec.querySelectorAll('[data-nppin]'), function(b){
    b.onclick = function(){ npCheck(b.dataset.nppin, true) };
  });
  Array.prototype.forEach.call(sec.querySelectorAll('[data-npdel]'), function(b){
    b.onclick = function(){
      api('/conversations/' + current + '/parcels/' + b.dataset.npdel, { method:'DELETE' })
        .then(function(){ npFetch(false) }).catch(function(){});
    };
  });
}

/** Номер накладной — в поле ответа. Отправляет оператор сам. */
function npSay(number){
  var ta = el('txt');
  if (!ta){ copyText(number); toast(L('Номер скопійовано')); return }
  var line = L('ТТН Нової пошти: ') + number;
  ta.value = ta.value ? ta.value + ' ' + line : line;
  ta.focus();
}

function npCheck(number, pin){
  var err = el('npErr');
  if (err) err.textContent = '';
  var digits = String(number || '').replace(/[^0-9]/g, '');
  if (digits.length < 11){ if (err) err.textContent = L('Номер ТТН — щонайменше 11 цифр'); return }
  var b = el('npCheck');
  if (b) busy(b, true);
  var conv = current;
  api('/conversations/' + conv + '/parcels/check', { method:'POST', body:{ number: digits, pin: !!pin } })
    .then(function(r){
      if (current !== conv) return;
      if (pin){ NP.one = null; if (el('npNum')) el('npNum').value = ''; npFetch(false); toast(L('Посилку привʼязано до клієнта')) }
      else { NP.one = r.parcel; npPaint() }
    })
    .catch(function(e){
      var p = e.payload || {};
      if (el('npErr')) el('npErr').textContent =
        p.error === 'parcel_not_found' ? L('Нова пошта не знає такої накладної') :
        p.error === 'bad_number' ? L('Номер ТТН — щонайменше 11 цифр') :
        p.detail || L('Не вдалося перевірити ТТН');
    })
    .then(function(){ if (el('npCheck')) busy(el('npCheck'), false) });
}

function wireNp(ct){
  if (!NP.ready || !el('npList')) return;
  if (NP.conv === current && NP.data) npPaint(); else npFetch(false);
  el('npCheck').onclick = function(){ npCheck(el('npNum').value, false) };
  el('npNum').onkeydown = function(ev){ if (ev.key === 'Enter'){ ev.preventDefault(); npCheck(el('npNum').value, false) } };
  el('npNew').onclick = function(){ npFormOpen(ct) };
}

/**
 * Выбор города и отделения.
 *
 * Один и тот же для формы накладной и для настроек отправителя:
 * сначала город по первым буквам, потом отделение по номеру или
 * улице. Отделение без города не ищется — у Новой почты оно привязано
 * к городу.
 */
function npPlaceHtml(px, place){
  return '<div class="full"><label>' + L('Місто') + '</label>' +
    '<input id="' + px + 'City" autocomplete="off" placeholder="' + L('почніть вводити назву') + '" value="' + esc(place.cityName || '') + '">' +
    '<div class="nppick" id="' + px + 'CityList" style="display:none"></div></div>' +
    '<div class="full"><label>' + L('Відділення або поштомат') + '</label>' +
    '<input id="' + px + 'Wh" autocomplete="off" placeholder="' + L('номер або вулиця') + '" value="' + esc(place.warehouseName || '') + '">' +
    '<div class="nppick" id="' + px + 'WhList" style="display:none"></div></div>';
}

function npPlaceWire(px, account, place){
  var tC = null, tW = null;
  var q = account ? '&account=' + encodeURIComponent(account) : '';
  function show(id, rows, pick){
    var box = el(id);
    if (!box) return;
    box.style.display = rows.length ? 'block' : 'none';
    box.innerHTML = rows.map(function(r, i){ return '<div data-i="' + i + '">' + esc(r.name) + '</div>' }).join('');
    Array.prototype.forEach.call(box.children, function(n){
      n.onclick = function(){ box.style.display = 'none'; pick(rows[Number(n.dataset.i)]) };
    });
  }
  function warehouses(){
    if (!place.cityRef) return;
    api('/np/warehouses?city=' + encodeURIComponent(place.cityRef) + '&q=' + encodeURIComponent(el(px + 'Wh').value) + q)
      .then(function(r){
        show(px + 'WhList', r.warehouses || [], function(w){
          place.warehouseRef = w.ref; place.warehouseName = w.name; el(px + 'Wh').value = w.name;
        });
      }).catch(function(){});
  }
  el(px + 'City').oninput = function(){
    place.cityRef = ''; place.warehouseRef = '';
    clearTimeout(tC);
    var v = this.value;
    tC = setTimeout(function(){
      if (v.trim().length < 2){ show(px + 'CityList', [], null); return }
      api('/np/cities?q=' + encodeURIComponent(v) + q).then(function(r){
        show(px + 'CityList', r.cities || [], function(c){
          place.cityRef = c.ref; place.cityName = c.name; el(px + 'City').value = c.name;
          place.warehouseRef = ''; place.warehouseName = ''; el(px + 'Wh').value = '';
          warehouses();
        });
      }).catch(function(){});
    }, 300);
  };
  el(px + 'Wh').oninput = function(){
    place.warehouseRef = '';
    clearTimeout(tW);
    tW = setTimeout(warehouses, 300);
  };
  el(px + 'Wh').onfocus = function(){ if (place.cityRef && !place.warehouseRef) warehouses() };
}

/**
 * Форма накладной.
 *
 * Имя и телефон подставлены из карточки: переписывать их руками из
 * мессенджера — то, ради чего форму и делали. Платит по умолчанию
 * получатель: так устроено у большинства магазинов, и ошибка в другую
 * сторону — это доставка за свой счёт.
 */
function npFormOpen(ct){
  if (el('npVeil')) return;
  var can = NP.accounts.filter(function(a){ return a.canCreate });
  var v = document.createElement('div');
  v.className = 'veil';
  v.id = 'npVeil';
  var names = String(ct.display_name || '').trim().split(' ').filter(Boolean);
  var place = { cityRef:'', cityName:'', warehouseRef:'', warehouseName:'' };
  v.innerHTML = '<div class="sheet" id="npSheet">' +
    '<div class="orow">' + L('<b>Накладна Нової пошти</b>') +
      '<span class="x" id="npX" style="cursor:pointer;font-size:18px">×</span></div>' +
    (!can.length
      ? L('<div class="hint" style="margin-top:12px">Щоб створювати накладні, вкажіть місто й відділення відправника: Інтеграції → Нова пошта.</div>')
      : '<div class="npform">' +
        (can.length > 1
          ? '<div class="full"><label>' + L('Відправник') + '</label><select id="npAcc">' +
            can.map(function(a){ return '<option value="' + esc(a.id) + '">' + esc(a.title) + ' — ' + esc(a.sender.city) + '</option>' }).join('') +
            '</select></div>'
          : '<div class="full hint" style="margin:0">' + L('Відправник: ') + esc(can[0].title) + ' — ' +
            esc(can[0].sender.city) + ', ' + esc(can[0].sender.warehouse) + '</div>') +
        '<div><label>' + L('Прізвище') + '</label><input id="npLast" value="' + esc(names.slice(1).join(' ')) + '"></div>' +
        '<div><label>' + L('Імʼя') + '</label><input id="npFirst" value="' + esc(names[0] || '') + '"></div>' +
        '<div class="full"><label>' + L('Телефон отримувача') + '</label><input id="npPhone" inputmode="tel" value="' + esc(ct.phone_e164 || '') + '"></div>' +
        npPlaceHtml('npF', place) +
        '<div><label>' + L('Вага, кг') + '</label><input id="npWeight" inputmode="decimal" value="1"></div>' +
        '<div><label>' + L('Місць') + '</label><input id="npSeats" inputmode="numeric" value="1"></div>' +
        '<div><label>' + L('Оголошена вартість, грн') + '</label><input id="npDecl" inputmode="decimal" placeholder="500"></div>' +
        '<div><label>' + L('Післяплата, грн') + '</label><input id="npCod" inputmode="decimal" placeholder="' + L('0 — без післяплати') + '"></div>' +
        '<div class="full"><label>' + L('Що всередині') + '</label><input id="npDesc" maxlength="100" placeholder="' + L('Одяг, взуття, запчастини…') + '"></div>' +
        '<div class="full"><label>' + L('Доставку оплачує') + '</label><select id="npPayer">' +
          '<option value="Recipient">' + L('Отримувач') + '</option>' +
          '<option value="Sender">' + L('Відправник') + '</option></select></div>' +
        '</div>' +
        '<div class="err" id="npFErr" style="margin-top:10px"></div>' +
        '<div class="acts" style="margin-top:12px;display:flex;gap:9px">' +
          L('<button id="npGo">Створити накладну</button>') +
          L('<button class="ghost" id="npNo">Скасувати</button>') + '</div>') +
    '</div>';
  document.body.appendChild(v);
  function close(){ if (v.parentNode) v.parentNode.removeChild(v) }
  v.onclick = function(ev){ if (ev.target === v) close() };
  el('npX').onclick = close;
  if (!can.length) return;
  el('npNo').onclick = close;
  npPlaceWire('npF', el('npAcc') ? el('npAcc').value : can[0].id, place);

  var FIELD = {
    name:L('Вкажіть імʼя та прізвище отримувача'), phone:L('Перевірте телефон отримувача'),
    place:L('Оберіть місто й відділення зі списку'), weight:L('Вага — від 0,1 до 1000 кг'),
    seats:L('Кількість місць — від 1 до 50'), declared:L('Вкажіть оголошену вартість'),
    cod:L('Перевірте суму післяплати'), description:L('Напишіть, що всередині')
  };
  el('npGo').onclick = function(){
    var conv = current;
    el('npFErr').textContent = '';
    var num = function(id){ return Number(String(el(id).value || '').replace(',', '.')) };
    busy(el('npGo'), true);
    api('/conversations/' + conv + '/parcels', { method:'POST', body:{
      account: el('npAcc') ? el('npAcc').value : can[0].id,
      firstName: el('npFirst').value, lastName: el('npLast').value, phone: el('npPhone').value,
      cityRef: place.cityRef, warehouseRef: place.warehouseRef,
      weight: num('npWeight'), seats: num('npSeats'), declared: num('npDecl'), cod: num('npCod') || 0,
      description: el('npDesc').value, payer: el('npPayer').value
    }}).then(function(r){
      close();
      toast(L('Накладну створено: ') + r.number);
      if (current === conv){ npSay(r.number); npFetch(true) }
    }).catch(function(e){
      var p = e.payload || {};
      el('npFErr').textContent =
        p.error === 'bad_field' ? (FIELD[p.field] || L('Перевірте поля форми')) :
        p.error === 'sender_not_ready' ? L('У відправника не вказано місто й відділення — це робиться в інтеграціях') :
        p.detail || L('Не вдалося створити накладну');
      busy(el('npGo'), false);
    });
  };
}

/**
 * Нова пошта в интеграциях: ключи и откуда шлёт каждый отправитель.
 *
 * Ключ обратно не показывается — только хвост. Отправителя и его
 * контактное лицо берём у Новой почты сами при добавлении ключа;
 * руками остаётся выбрать город и отделение отправки.
 */
function npSection(np){
  var list = (np && np.accounts) || [];
  return L('<div class="pg-sec"><h3>Нова пошта</h3><div class="card">') +
    '<div class="s" style="color:var(--t2);line-height:1.7">' +
    L('Посилки клієнта, перевірка ТТН і створення накладної прямо в картці клієнта. ') +
    L('Ключів може бути кілька — по одному на відправника.</div>') +
    list.map(function(a){
      return '<div class="int-row" style="align-items:flex-start;margin-top:12px"><div style="min-width:0;flex:1">' +
        '<div class="int-n">' + esc(a.title) + ' <span class="dim" style="font-weight:400">' + esc(a.keyHint) + '</span></div>' +
        '<div class="int-s" style="white-space:normal">' +
          esc([a.sender.name, a.sender.contact, a.sender.phone ? '+' + a.sender.phone : ''].filter(Boolean).join(' · ') ||
              L('відправника в кабінеті Нової пошти не знайдено')) + '</div>' +
        '<div class="int-s" style="white-space:normal">' +
          (a.canCreate ? esc(a.sender.city + ', ' + a.sender.warehouse)
            : '<span style="color:var(--warn)">' + L('Щоб створювати накладні, вкажіть місто й відділення відправки.') + '</span>') + '</div>' +
        (a.lastError ? '<div class="err">' + esc(a.lastError) + '</div>' : '') +
        '<div class="npform" id="npEd' + esc(a.id) + '" style="display:none"></div>' +
        '</div><div class="int-rb">' +
        '<button class="ghost mini" data-npplace="' + esc(a.id) + '">' + L('Місто й відділення') + '</button>' +
        '<button class="ghost mini" data-npoff="' + esc(a.id) + '">' + L('Видалити') + '</button></div></div>';
    }).join('') +
    L('<div class="row2" style="margin-top:14px"><label class="lbl">Назва</label>') +
    '<input id="npTitle" maxlength="60" placeholder="' + L('напр. ФОП Іваненко або Склад Львів') + '"></div>' +
    L('<div class="row2" style="margin-top:9px"><label class="lbl">Ключ API</label>') +
    '<input id="npKey" type="password" autocomplete="new-password" placeholder="' + L('ключ з кабінету Нової пошти') + '"></div>' +
    L('<div class="hint">Бізнес-кабінет Нової пошти: Налаштування → Безпека → Створити ключ.</div>') +
    '<div class="acts" style="margin-top:10px">' + L('<button id="npAdd">Додати ключ</button>') + '</div>' +
    '<div class="err" id="npSErr"></div>' +
    '</div></div>';
}

function wireNpSettings(np){
  var list = (np && np.accounts) || [];
  el('npAdd').onclick = function(){
    el('npSErr').textContent = '';
    busy(el('npAdd'), true);
    api('/settings/novaposhta', { method:'POST', body:{ title: el('npTitle').value, apiKey: el('npKey').value } })
      .then(function(){ toast(L('Ключ Нової пошти додано')); npLoad(); pageIntegrations() })
      .catch(function(e){
        var p = e.payload || {};
        el('npSErr').textContent =
          p.error === 'bad_key' ? L('Це не схоже на ключ API Нової пошти') :
          p.error === 'too_many' ? L('Забагато ключів — видаліть зайвий') :
          p.detail || L('Не вдалося додати ключ');
        busy(el('npAdd'), false);
      });
  };
  Array.prototype.forEach.call(document.querySelectorAll('[data-npplace]'), function(b){
    b.onclick = function(){
      var id = b.dataset.npplace, box = el('npEd' + id);
      if (box.style.display !== 'none'){ box.style.display = 'none'; return }
      var acc = list.filter(function(x){ return x.id === id })[0];
      var place = { cityRef:'', cityName:(acc && acc.sender.city) || '', warehouseRef:'', warehouseName:'' };
      box.style.display = 'grid';
      box.innerHTML = npPlaceHtml('npS' + id, place) +
        '<div class="full"><button class="mini" id="npPS' + id + '">' + L('Зберегти') + '</button>' +
        '<span class="err" id="npPE' + id + '" style="margin-left:8px"></span></div>';
      el('npS' + id + 'City').value = '';
      npPlaceWire('npS' + id, id, place);
      el('npPS' + id).onclick = function(){
        if (!place.cityRef || !place.warehouseRef){
          el('npPE' + id).textContent = L('Оберіть місто й відділення зі списку');
          return;
        }
        api('/settings/novaposhta/' + id, { method:'PATCH', body: place })
          .then(function(){ toast(L('Місце відправки збережено')); npLoad(); pageIntegrations() })
          .catch(function(){ el('npPE' + id).textContent = L('Не вдалося зберегти') });
      };
    };
  });
  Array.prototype.forEach.call(document.querySelectorAll('[data-npoff]'), function(b){
    armDelete([b], function(){
      return api('/settings/novaposhta/' + b.dataset.npoff, { method:'DELETE' })
        .then(function(){ npLoad(); pageIntegrations() });
    });
  });
}

/* ══════════════ Карточка клиента ══════════════ */

var cardData = null;

function loadCard(){
  if (!current) return;
  api('/conversations/' + current + '/card').then(function(d){
    cardData = d;
    renderCard();
  }).catch(function(){});
}

function renderCard(){
  var d = cardData;
  if (!d || !d.contact){ el('card').innerHTML = L('<div class="empty">Немає даних</div>'); return }
  var ct = d.contact, c = currentConv();

  el('card').innerHTML =
    '<div class="chead">' +
      chAvatar(c && c.channel_type, ct.id, ct.display_name, 'lg') +
      '<div class="cnm">' + esc(ct.display_name || L('Без імені')) + '</div>' +
      L('<div class="csub">клієнт з ') + esc(fmtDate(ct.created_at)) + '</div>' +
    '</div>' +

    L('<div class="sec"><div class="sh">Контакт</div>') +
    L('<div class="fld"><label>Імʼя</label><input id="cNm" placeholder="+ додати" value="') + esc(ct.display_name || '') + '"></div>' +
    L('<div class="fld"><label>Телефон</label><input id="cPh" placeholder="+ додати" value="') + esc(ct.phone_e164 || '') + '"></div>' +
    L('<div class="fld"><label>Пошта</label><input id="cEm" placeholder="+ додати" value="') + esc(ct.email || '') + '"></div>' +
    L('<button class="ghost mini" id="cSave">Зберегти</button>') +
    '<span class="ok" id="cOk"></span>' +

    L('</div><div class="sec"><div class="sh">Канали клієнта</div>') +
    '<div class="kv2">' + (d.identities || []).map(function(i){
      var p = i.raw_profile || {};
      return '<div class="k">' + esc(CH[i.channel_type] || i.channel_type) + '</div>' +
        '<div>' + esc(p.username ? '@' + p.username : i.external_id) + '</div>';
    }).join('') + '</div>' +

    L('</div><div class="sec"><div class="sh">Мітки</div>') +
    '<div class="tags" id="cTags">' +
      ((c && c.tags) || []).map(function(t){
        return '<span class="tag">' + esc(t) + '<span class="x" data-tag="' + esc(t) + '">×</span></span>';
      }).join('') +
      L('<button class="tagadd" id="cTagOpen">+ мітка</button>') +
    '</div>' +
    '<div class="row2" id="cTagRow" style="display:none">' +
      L('<input id="cTag" placeholder="нова мітка" style="font-size:12.5px;padding:6px 9px">') +
      L('<button class="ghost mini" id="cTagAdd">Додати</button>') +
    '</div>' +

    L('</div><div class="sec"><div class="sh">Нотатки команди</div>') +
    L('<textarea id="cNote" rows="2" placeholder="Видно тільки вашій команді"></textarea>') +
    L('<button class="ghost mini" id="cNoteAdd" style="margin-top:7px">Додати</button>') +
    '<div style="margin-top:12px">' +
      ((d.notes || []).length ? d.notes.map(function(n){
        return '<div class="note">' + esc(n.body) +
          '<div class="who">' + esc(n.author_name || L('хтось')) + ' · ' + esc(fmtTime(n.created_at)) +
          ' · <span class="x" data-note="' + n.id + L('" style="cursor:pointer">видалити</span></div></div>');
      }).join('') : L('<div class="dim" style="font-size:12.5px">Поки немає.</div>')) +
    '</div>' +

    '</div><div class="sec"><div class="sh">CRM</div>' +
    /* Битрикс: карточка та же, а вокруг неё другое. Компания у сделки
       не обязательна, лида конвертировать не нужно — сделка умеет
       ссылаться и на него. Поэтому здесь своя короткая ветка, а не
       десять условий внутри общей. */
    (d.crmUrl && d.crmKind === 'bitrix24'
      ? L('<div class="kv2"><div class="k">Картка</div>') +
        '<div><a href="' + esc(d.crmUrl) + L('" target="_blank" rel="noopener">відкрити в Бітріксі</a></div></div>') +
        L('<button class="ghost mini" id="cUnlink" style="margin-top:6px">Відвʼязати від CRM</button>') +
        L('</div><div class="sec"><div class="sh">Замовлення</div>') +
        L('<button class="ghost mini" id="oOpen">Зібрати замовлення</button>') +
        '<span class="dim" id="oCnt" style="margin-left:8px;font-size:12.5px"></span>' +
        '<span class="ok" id="oDone"></span>' +
        '<div class="err" id="oErr"></div>' +
        '<div id="oList"></div>'
      : d.crmUrl
      ? L('<div class="kv2"><div class="k">Картка</div>') +
        '<div><a href="' + esc(d.crmUrl) + L('" target="_blank" rel="noopener">відкрити в Zoho</a></div></div>') +
        L('<button class="ghost mini" id="cUnlink" style="margin-top:6px">Відвʼязати від CRM</button>') +
        /* Компания. Стоит здесь, а не в «Контакті»: это поле не наше,
           оно живёт в CRM, и меняется там же. Показываем последнее, что
           отправляли, — переименование в CRM сюда не приедет. */
        L('<div class="fld" style="margin-top:8px"><label>Компанія</label>') +
        '<input id="cCo" value="' + esc((ct.attributes && ct.attributes.company) || '') + '"' +
        L(' placeholder="назва компанії"></div>') +
        L('<button class="ghost mini" id="cCoSave">Привʼязати компанію</button>') +
        '<span class="ok" id="cCoOk" style="margin-left:8px"></span>' +
        '<div class="err" id="cCoErr"></div>' +

        /* Заказ. Стоит под CRM, а не отдельной страницей: заказ
           собирается в разговоре, глядя на то, что человек пишет. */
        L('</div><div class="sec"><div class="sh">Замовлення</div>') +
        (ct.crm_module === 'Contacts'
          ? L('<button class="ghost mini" id="oOpen">Зібрати замовлення</button>') +
            '<span class="dim" id="oCnt" style="margin-left:8px;font-size:12.5px"></span>' +
            '<span class="ok" id="oDone"></span>' +
            '<div class="err" id="oErr"></div>' +
        '<div id="oList"></div>'
          : L('<div class="hint">Клієнт у Zoho — лід, а замовлення робиться на контакт.</div>') +
            '<div class="row2" style="margin-top:7px">' +
            L('<button class="ghost mini" id="cConv">Зробити контактом</button>') +
            L('<button class="ghost mini" id="cReSync">Оновити звʼязок</button>') +
            '</div>' +
            L('<div class="hint" style="margin-top:6px">Перша кнопка конвертує ліда в Zoho ') +
            L('звідси. Друга — якщо його вже сконвертували там.</div>') +
            '<div class="err" id="oErr"></div>')
      /* Связь есть, а CRM, в которую она ведёт, больше не подключена.
         Кнопка «надіслати в CRM» здесь бесполезна: связь липкая, и
         сервер ответит «уже привязан». Нужна ровно одна кнопка — та,
         что эту связь рвёт. */
      : ct.crm_record_id
      ? '<div class="hint">' +
        (d.crmKind === 'bitrix24' ? L('Клієнта заведено в Бітрікс24, який зараз не підключений. ')
          : d.crmKind === 'pipedrive' ? L('Клієнта заведено в Pipedrive, який зараз не підключений. ')
          : L('Клієнта заведено в Zoho CRM — у тій організації, що була підключена раніше; зараз її серед підключених немає. ')) +
        L('Відвʼяжіть — і його можна буде надіслати в ту CRM, що підключена зараз.</div>') +
        L('<button class="ghost mini" id="cUnlink" style="margin-top:8px">Відвʼязати від CRM</button>') +
        '<div class="err" id="cCrmErr"></div>'
      : L('<div class="row2"><button class="ghost mini" id="cCrm">Надіслати в CRM</button></div>') +
        L('<div class="hint" style="margin-top:6px">Знайдемо за номером і привʼяжемо картку, ') +
        L('а якщо такого клієнта ще немає — створимо лід.</div>') +
        '<div class="err" id="cCrmErr"></div>') +

    /* Нова пошта. Раздел есть, только когда ключ подключён: кнопка,
       которая на нажатие отвечает «не налаштовано», — лишний шум в
       карточке, которую читают между двумя сообщениями. */
    (NP.ready
      ? L('</div><div class="sec"><div class="sh">Нова пошта</div>') +
        '<div id="npList"></div>' +
        '<div class="row2" style="margin-top:8px">' +
        L('<input id="npNum" inputmode="numeric" placeholder="номер ТТН" style="font-size:12.5px;padding:6px 9px">') +
        L('<button class="ghost mini" id="npCheck">Перевірити</button>') +
        '</div>' +
        '<div id="npOne"></div><div class="err" id="npErr"></div>' +
        L('<button class="ghost mini" id="npNew" style="margin-top:8px">Створити ТТН</button>')
      : '') +

    L('</div><div class="sec"><div class="sh">Діалог</div>') +
    '<div class="kv2">' +
      L('<div class="k">Повідомлень</div><div>') + esc((d.stats && d.stats.messages) || 0) + '</div>' +
      L('<div class="k">Перше</div><div>') + esc(fmtDate(d.stats && d.stats.first_at)) + '</div>' +
      L('<div class="k">Останнє</div><div>') + esc(fmtDate(d.stats && d.stats.last_at)) + '</div>' +
    '</div></div>';

  paintAvatars();
  ORD.crm = d.crmKind === 'bitrix24' ? 'bitrix24' : 'zoho';
  wireOrder();
  wireNp(ct);
  ordListLoad();

  if (el('cReSync')) el('cReSync').onclick = function(){
    var b = el('cReSync');
    busy(b, true);
    el('oErr').textContent = '';
    api('/contacts/' + ct.id + '/crm/refresh', { method:'POST' })
      .then(function(){ toast(L('Звʼязок оновлено')); loadCard() })
      .catch(function(e){
        var p = (e && e.payload) || {};
        el('oErr').textContent = p.error === 'still_lead'
          ? L('У Zoho це досі лід — сконвертуйте його там')
          : ordWhy(e);
        busy(b, false);
      });
  };

  /*
   * Конвертация лида. Одна кнопка вместо похода в Zoho: найти
   * карточку, нажать Convert, вернуться и обновить связь — пять
   * действий в разгар разговора с клиентом.
   */
  if (el('cConv')) el('cConv').onclick = function(){
    var b = el('cConv');
    busy(b, true);
    el('oErr').textContent = '';
    api('/contacts/' + ct.id + '/crm/convert', { method:'POST' })
      .then(function(r){
        toast(r && r.already ? L('Уже сконвертований — звʼязок оновлено') : L('Тепер це контакт'));
        loadCard();
      })
      .catch(function(e){
        el('oErr').textContent = ordWhy(e);
        busy(b, false);
      });
  };

  if (el('cCoSave')) el('cCoSave').onclick = function(){
    var name = el('cCo').value.trim();
    el('cCoErr').textContent = '';
    el('cCoOk').textContent = '';
    if (!name){ el('cCoErr').textContent = L('Впишіть назву компанії'); return }
    busy(el('cCoSave'), true);
    api('/contacts/' + ct.id + '/company', { method:'POST', body:{ name: name } })
      .then(function(){
        el('cCoOk').textContent = L('готово');
        busy(el('cCoSave'), false);
        loadCard();
      })
      .catch(function(e){
        var p = e.payload || {};
        el('cCoErr').textContent =
          p.error === 'not_linked' ? L('Спершу надішліть клієнта в Zoho')
          : p.error === 'zoho_not_connected' ? L('Zoho не підключена')
          : p.error === 'token_rejected' ? L('Zoho відкликала доступ — перепідключіть на сторінці інтеграцій')
          : L('Zoho не прийняла компанію');
        busy(el('cCoSave'), false);
      });
  };

  /* Имена разделам. Разметка разделов лежит внутри переводимых строк,
     и класс туда не добавить, не сломав ключ перевода; а оформлены
     разделы по-разному: контакт — серая плитка, заметки — жёлтая,
     остальное — просто подпись и содержимое. */
  [['cNm', 'c-contact'], ['cNote', 'c-notes'], ['cTags', 'c-tags']].forEach(function(x){
    var n = el(x[0]);
    n = n && n.closest('.sec');
    if (n) n.classList.add(x[1]);
  });

  el('cSave').onclick = function(){
    busy(el('cSave'), true);
    api('/contacts/' + ct.id, { method:'PATCH', body:{
      displayName: el('cNm').value.trim(),
      phone: el('cPh').value.trim(),
      email: el('cEm').value.trim()
    }}).then(function(){
      el('cOk').textContent = L('збережено');
      setTimeout(function(){ if (el('cOk')) el('cOk').textContent = '' }, 2000);
      refresh();
    }).catch(showErr).then(function(){ busy(el('cSave'), false) });
  };

  /* Отвязка нужна, когда сменили CRM: связь липкая и сама не
     перезаводится, а прежние клиенты остались бы в старой навсегда. */
  if (el('cUnlink')) el('cUnlink').onclick = function(){
    var b = el('cUnlink');
    busy(b, true);
    api('/contacts/' + ct.id + '/crm', { method:'DELETE' })
      .then(function(){ toast(L('Відвʼязано')); loadCard() })
      .catch(function(){ busy(b, false); toast(L('Не вдалося відвʼязати')) });
  };

  if (el('cCrm')) el('cCrm').onclick = function(){
    busy(el('cCrm'), true);
    el('cCrmErr').textContent = '';
    api('/contacts/' + ct.id + '/crm', { method:'POST' })
      .then(function(){
        toast(L('Надсилаю в Zoho...'));
        // Связка идёт задачей: ответ приходит не мгновенно, и карточку
        // имеет смысл перечитать через пару секунд, а не сразу.
        setTimeout(loadCard, 2500);
        setTimeout(loadCard, 6000);
      })
      .catch(function(e){
        var p = e.payload || {};
        el('cCrmErr').textContent = p.error === 'crm_not_connected'
          ? L('Zoho не підключена — зробіть це на сторінці «Інтеграції»')
          : p.error === 'already_linked' ? L('Картка вже звʼязана') : L('Не вдалося надіслати');
        busy(el('cCrm'), false);
      });
  };

  el('cTagOpen').onclick = function(){
    el('cTagOpen').style.display = 'none';
    el('cTagRow').style.display = '';
    el('cTag').focus();
  };
  // Enter в поле метки — то же, что «Додати»: тянуться мышью к кнопке
  // после каждого слова никто не станет.
  el('cTag').onkeydown = function(e){ if (e.key === 'Enter') el('cTagAdd').click() };
  el('cTagAdd').onclick = function(){
    var t = el('cTag').value.trim();
    if (t) patchConv({ addTag: t }).then(renderCard);
  };
  Array.prototype.forEach.call(el('card').querySelectorAll('[data-tag]'), function(x){
    x.onclick = function(){ patchConv({ removeTag: x.dataset.tag }).then(renderCard) };
  });

  el('cNoteAdd').onclick = function(){
    var body = el('cNote').value.trim();
    if (!body) return;
    api('/contacts/' + ct.id + '/notes', { method:'POST', body:{ body: body } })
      .then(loadCard).catch(showErr);
  };
  Array.prototype.forEach.call(el('card').querySelectorAll('[data-note]'), function(x){
    x.onclick = function(){
      api('/notes/' + x.dataset.note, { method:'DELETE' }).then(loadCard).catch(showErr);
    };
  });
}

/* ══════════════ Заказ из разговора ══════════════ */

/**
 * Окно заказа: слева каталог, справа собранный заказ.
 *
 * Раньше в карточке была строка поиска: впиши две буквы — спросим у
 * Zoho, что на них начинается. Это работает, только если человек
 * помнит, как товар записан в CRM. В разговоре он помнит «та сама
 * сироватка», а в прайсе это HYDRAFUSION-50, и поиск по началу
 * названия не находит ничего.
 *
 * Поэтому каталог тянется целиком и лежит в окне: искать можно по
 * любому куску строки, а можно просто листать глазами. Узкая колонка
 * карточки для этого мала — отсюда окно во весь экран.
 *
 * Поля заказа спрашиваются у самой Zoho: в каждой организации разметка
 * своя, и обязательное «Кому доставити» мы бы не угадали. Свой список
 * обязательных полей устарел бы в день, когда клиент добавил своё.
 *
 * Корзина живёт в браузере, пока оператор её собирает, и привязана к
 * разговору: переключился на другого клиента — начинаем заново. Иначе
 * товары из чужого разговора уедут не тому человеку. Нигде не
 * сохраняется намеренно: недособранный заказ не нужен ни отчётам, ни
 * второму оператору.
 */
var ORD = { conv:null, crm:'zoho', lines:[], subject:'', vals:{}, off:'', amount:'',
  cat:[], truncated:false, form:null, pipe:'', ready:false, q:'', all:false, err:'' };

function ordFresh(){
  // Какая CRM — не забываем: карточка её уже определила, а окно
  // открывается позже и спрашивать второй раз не у кого.
  var crm = ORD.crm || 'zoho';
  ORD = { conv:current, crm:crm, lines:[], subject:'', vals:{}, off:'', amount:'',
    cat:[], truncated:false, form:null, pipe:'', ready:false, q:'', all:false, err:'' };
}

/** Адреса окна заказа у каждой CRM свои, а поведение общее. */
function ordApi(what){
  var bx = ORD.crm === 'bitrix24';
  if (what === 'products') return bx ? '/crm/bitrix/products' : '/crm/products';
  if (what === 'form') return bx ? '/crm/bitrix/order-form' : '/crm/order-form';
  return bx ? '/bitrix-order' : '/order';
}

/**
 * Поля выбранной воронки.
 *
 * Одно место на весь код окна: заголовок, форма и отправка обязаны
 * понимать «какие сейчас поля» одинаково.
 */
function ordFields(){
  var f = ORD.form;
  if (!f) return [];
  if (f.module !== 'Deals') return f.fields || [];
  var p = (f.pipelines || []).filter(function(x){ return x.id === ORD.pipe })[0];
  return p ? p.fields : (f.fields || []);
}

/**
 * Скидка: деньгами или процентом.
 *
 * «Минус двести» и «минус десять процентов» — одна и та же фраза в
 * разговоре, и переводить проценты в уме оператор не должен. Больше
 * суммы скидка не бывает: отрицательная строка — это возврат, а не
 * скидка.
 */
function ordOff(raw, base){
  var v = String(raw == null ? '' : raw).trim();
  if (!v) return 0;
  var pc = v.charAt(v.length - 1) === '%';
  var n = Number((pc ? v.slice(0, -1) : v).split(',').join('.'));
  if (!isFinite(n) || n <= 0) return 0;
  var off = pc ? base * n / 100 : n;
  return Math.min(Math.round(off * 100) / 100, Math.round(base * 100) / 100);
}

/** Сумма строк до скидок. */
function ordSum(){
  return ORD.lines.reduce(function(s, l){ return s + l.qty * l.price }, 0);
}

/** Скидки строк вместе. */
function ordOffLines(){
  return ORD.lines.reduce(function(s, l){ return s + ordOff(l.off, l.qty * l.price) }, 0);
}

/** Сумма — только для глаз оператора. Настоящую считает Zoho. */
function ordTotal(){
  var afterLines = ordSum() - ordOffLines();
  return afterLines - ordOff(ORD.off, afterLines);
}

function ordMoney(n){
  return (Math.round(n * 100) / 100).toFixed(2);
}

function ordEsc(ev){ if (ev.key === 'Escape') ordClose() }

function ordOpen(){
  if (ORD.conv !== current) ordFresh();
  if (el('oVeil')) return;
  var v = document.createElement('div');
  v.className = 'veil';
  v.id = 'oVeil';
  v.innerHTML = '<div class="sheet wide" id="oSheet"></div>';
  document.body.appendChild(v);
  // Нажатие мимо окна закрывает его, нажатие внутри — нет.
  v.onclick = function(ev){ if (ev.target === v) ordClose() };
  document.addEventListener('keydown', ordEsc);
  ordPaint();
  if (!ORD.ready) ordLoad();
}

function ordClose(){
  var v = el('oVeil');
  if (v) v.parentNode.removeChild(v);
  document.removeEventListener('keydown', ordEsc);
  ordCount();
}

/** Сколько собрано — видно и после закрытия окна. */
function ordCount(){
  var s = el('oCnt');
  if (s) s.textContent = ORD.lines.length ? L('у замовленні: ') + ORD.lines.length : '';
}

/**
 * Каталог и поля тянутся один раз на разговор.
 *
 * Поля — необязательная часть: если Zoho не дала их описание, заказ
 * всё равно собирается, просто без своих полей. Каталог — обязательная:
 * без него собирать нечего, и отказ показывается прямо в окне.
 */
function ordLoad(){
  api(ordApi('products')).then(function(r){
    ORD.cat = r.products || [];
    ORD.truncated = !!r.truncated;
    for (var i = 0; i < ORD.cat.length; i++) ORD.cat[i].i = i;
    return api(ordApi('form'))
      .then(function(f){
        ORD.form = f;
        var ps = f.pipelines || [];
        ORD.pipe = ps.length ? ps[0].id : '';
      })
      .catch(function(){ ORD.form = null });
  }).then(function(){
    ORD.ready = true;
    ordPaint();
  }).catch(function(e){
    ORD.ready = true;
    ORD.err = ordWhy(e);
    ordPaint();
  });
}

function ordPaint(){
  var sh = el('oSheet');
  if (!sh) return;

  sh.innerHTML =
    '<div class="orow">' +
      L('<b>Замовлення</b>') +
      '<span class="x" id="oX" style="cursor:pointer;font-size:18px">×</span>' +
    '</div>' +
    (ORD.err
      ? '<div class="err" style="margin-top:10px">' + esc(ORD.err) + '</div>'
      : !ORD.ready
        ? (ORD.crm === 'bitrix24'
            ? L('<div class="empty">Тягнемо каталог із Бітрікса...</div>')
            : L('<div class="empty">Тягнемо каталог із Zoho...</div>'))
        : '<div class="ocols">' +
            '<div class="ocol">' +
              L('<div class="ocol-t">Каталог</div>') +
              L('<input id="oQ" placeholder="пошук: назва або артикул">') +
              '<div class="hint" id="oNum" style="margin:6px 0 7px"></div>' +
              '<div id="oList" class="olist"></div>' +
            '</div>' +
            '<div class="ocol">' +
              L('<div class="ocol-t">Замовлення</div>') +
              '<div id="oCart"></div>' +
              '<div id="oFlds"></div>' +
              '<span class="ok" id="oDone2"></span>' +
              '<div class="err" id="oErr2"></div>' +
            '</div>' +
          '</div>');

  el('oX').onclick = ordClose;
  if (ORD.err || !ORD.ready) return;

  el('oQ').value = ORD.q;
  el('oQ').oninput = function(){ ORD.q = el('oQ').value; ordList(); ordSeek() };
  ordList();
  ordCart();
  ordFlds();
  el('oQ').focus();
}

/*
 * Поиск по большому каталогу.
 *
 * Тысяча товаров — это двадцать страниц у Битрикса, и тянуть их на
 * каждое открытие окна незачем. Взяли первые, а дальше ищет сам
 * портал: он умеет по части названия. Спрашиваем не на каждую букву —
 * человек печатает быстрее, чем отвечает чужой сервер.
 */
var ORD_SEEK = null;

function ordSeek(){
  if (ORD.crm !== 'bitrix24' || !ORD.truncated) return;
  if (ORD_SEEK) clearTimeout(ORD_SEEK);
  var q = ORD.q;
  if (q.length < 2) return;
  ORD_SEEK = setTimeout(function(){
    api('/crm/bitrix/products?q=' + encodeURIComponent(q)).then(function(r){
      if (ORD.q !== q || !el('oList')) return;
      ORD.cat = r.products || [];
      for (var i = 0; i < ORD.cat.length; i++) ORD.cat[i].i = i;
      ordList();
    }).catch(function(){});
  }, 400);
}

/** Сколько строк каталога показываем разом. */
var ORD_SHOW = 200;

function ordList(){
  var box = el('oList');
  if (!box) return;

  var q = ORD.q.trim().toLowerCase();
  var hit = ORD.cat.filter(function(p){
    if (!q) return true;
    return (p.name + ' ' + p.code).toLowerCase().indexOf(q) >= 0;
  });
  var shown = hit.slice(0, ORD_SHOW);

  // Сколько всего товаров — ответ на немой вопрос «а всё ли подтянулось».
  el('oNum').textContent = ORD.cat.length
    ? (q ? hit.length + L(' з ') + ORD.cat.length : L('товарів у каталозі: ') + ORD.cat.length)
    : '';

  box.innerHTML = (!ORD.cat.length
    ? L('<div class="empty">У Zoho немає жодного товару.</div>')
    : !hit.length
      ? L('<div class="empty">Нічого не знайшли.</div>')
      : shown.map(function(p){
          return '<div class="oitem" data-oadd="' + p.i + '">' +
            '<span class="on">' + esc(p.name || p.code) +
              (p.name && p.code ? ' <span class="dim">' + esc(p.code) + '</span>' : '') +
              (p.active ? '' : L(' <span class="dim">· неактивний</span>')) +
            '</span>' +
            '<span class="dim">' + esc(ordMoney(p.price)) + '</span>' +
          '</div>';
        }).join('') +
        (hit.length > shown.length
          ? L('<div class="hint" style="padding:8px 10px">Показані перші 200 — уточніть пошук.</div>')
          : '') +
        (ORD.truncated
          ? L('<div class="hint" style="padding:8px 10px">Каталог великий: взяли перші 2000 товарів.</div>')
          : ''));

  Array.prototype.forEach.call(box.querySelectorAll('[data-oadd]'), function(x){
    x.onclick = function(){ ordAdd(ORD.cat[Number(x.dataset.oadd)]) };
  });
}

/**
 * Один товар — одна строка. Повтор увеличивает количество, а не
 * заводит вторую строку того же товара: вторая строка в заказе
 * означает другую цену, а не нажатие дважды.
 */
function ordAdd(p){
  if (!p) return;
  var same = ORD.lines.filter(function(l){ return l.id === p.id })[0];
  if (same) same.qty += 1;
  else ORD.lines.push({ id:p.id, name:p.name || p.code, qty:1, price:p.price || 0, off:'' });
  ordCart();
}

function ordCart(){
  var cart = el('oCart');
  if (!cart) return;

  cart.innerHTML = '<div class="ocart">' + (!ORD.lines.length
    ? L('<div class="empty">Порожньо. Натисніть товар зліва — він стане рядком.</div>')
    : ORD.lines.map(function(l, i){
        return '<div class="oline">' +
          '<span class="on">' + esc(l.name) + '</span>' +
          '<input data-oqty="' + i + '" value="' + esc(String(l.qty)) + '" ' +
            'style="width:44px;text-align:center">' +
          '<input data-oprc="' + i + '" value="' + esc(ordMoney(l.price)) + '" ' +
            'style="width:70px;text-align:right">' +
          (ORD.form && ORD.form.lineOff
            ? '<input data-ooff="' + i + '" value="' + esc(l.off || '') + '"' +
              L(' placeholder="знижка" style="width:66px;text-align:right">')
            : '') +
          '<span class="x" data-odel="' + i + '" style="cursor:pointer">×</span>' +
        '</div>';
      }).join('') +
      L('<div class="osum"><span>Сума</span><span>') + esc(ordMoney(ordSum())) + '</span></div>' +
      (ordOffLines() > 0
        ? L('<div class="osum" style="border-top:0;padding-top:0;margin-top:4px"><span>Знижки рядків</span>') +
          '<span>−' + esc(ordMoney(ordOffLines())) + '</span></div>'
        : '') +
      (ORD.form && ORD.form.wholeOff
        ? L('<div class="oline" style="margin-top:7px"><span class="on">Знижка на замовлення</span>') +
        '<input id="oOff" value="' + esc(ORD.off || '') + '"' +
        L(' placeholder="грн або %" style="width:96px;text-align:right"></div>')
        : '') +
      L('<div class="osum"><b>Разом</b><b>') + esc(ordMoney(ordTotal())) + '</b></div>') +
    '</div>';

  Array.prototype.forEach.call(cart.querySelectorAll('[data-oqty]'), function(x){
    x.onchange = function(){
      var n = Math.round(Number(x.value) || 0);
      ORD.lines[x.dataset.oqty].qty = n > 0 ? n : 1;
      ordCart();
    };
  });
  Array.prototype.forEach.call(cart.querySelectorAll('[data-oprc]'), function(x){
    x.onchange = function(){
      var n = Number(String(x.value).split(',').join('.'));
      ORD.lines[x.dataset.oprc].price = n > 0 ? n : 0;
      ordCart();
    };
  });
  Array.prototype.forEach.call(cart.querySelectorAll('[data-ooff]'), function(x){
    x.onchange = function(){ ORD.lines[x.dataset.ooff].off = x.value; ordCart() };
  });
  Array.prototype.forEach.call(cart.querySelectorAll('[data-odel]'), function(x){
    x.onclick = function(){ ORD.lines.splice(Number(x.dataset.odel), 1); ordCart() };
  });
  if (el('oOff')) el('oOff').onchange = function(){ ORD.off = el('oOff').value; ordCart() };

  /*
   * Сумма сделки. У заказа её считает Zoho по строкам товаров, а у
   * сделки такого правила нет: поле Amount обычное, и сделка без него
   * не попадает ни в воронку по деньгам, ни в отчёт. Подставляем итог
   * корзины, пока человек не вписал своё — после этого не трогаем.
   */
  var amount = ordFields().filter(function(f){ return f.api === 'Amount' })[0];
  if (amount && ORD.autoAmount !== false){
    var was = ORD.vals.Amount;
    ORD.vals.Amount = ordMoney(ordTotal());
    if (was !== ORD.vals.Amount) ordFlds();
  }
}

/**
 * Поля заказа и воронка.
 *
 * Какие поля показывать, решено в настройках: там отмечены нужные под
 * каждую воронку. Обязательные Zoho добавляются к ним сама — их не
 * отметить забыли бы ровно один раз, и заказ перестал бы создаваться.
 *
 * Воронка спрашивается, только если их открыто больше одной: выбор из
 * одного варианта — не выбор, а лишнее поле на экране.
 */
function ordFlds(){
  var box = el('oFlds');
  if (!box) return;

  var f = ORD.form;
  var flds = ordFields();
  var ps = (f && f.pipelines) || [];

  box.innerHTML =
    (f && !f.ready
      ? L('<div class="hint" style="margin-top:9px">Замовлення ще не налаштоване: ') +
        L('у «Інтеграціях» вкажіть, куди його створювати.</div>')
      : '') +
    /* Название — первое поле деталей, а не хвост корзины: корзина
       перерисовывается на каждое изменение количества, и поле, в
       котором в этот момент печатают, ей не место. */
    L('<div class="fld" style="margin-top:11px"><label>Назва замовлення</label>') +
      '<input id="oSub" value="' + esc(ORD.subject || '') + '"' +
      L(' placeholder="залишіть пустим — назвемо самі"></div>') +
    /* Сумма — только пока позиций нет: с позициями её считает CRM, и
       поле рядом обещало бы, что итог назначает оператор. */
    (f && f.askAmount && !ORD.lines.length
      ? L('<div class="fld"><label>Сума</label>') +
        '<input id="oAmt" inputmode="decimal" value="' + esc(ORD.amount || '') + '"' +
        L(' placeholder="без товарів — просто сума"></div>')
      : '') +
    (ps.length > 1
      ? L('<div class="fld"><label>Воронка</label><select id="oPipe">') +
        ps.map(function(p){
          return '<option value="' + esc(p.id) + '"' + (p.id === ORD.pipe ? ' selected' : '') +
            '>' + esc(p.name) + '</option>';
        }).join('') + '</select></div>'
      : '') +
    flds.map(ordFld).join('') +
    L('<div style="margin-top:12px"><button class="primary" id="oMake" style="width:100%">') +
    L('Створити замовлення</button></div>');

  if (el('oPipe')) el('oPipe').onchange = function(){
    ORD.pipe = el('oPipe').value;
    ordFlds();
  };
  if (el('oAmt')) el('oAmt').oninput = function(){ ORD.amount = el('oAmt').value };
  el('oSub').oninput = function(){ ORD.subject = el('oSub').value };

  Array.prototype.forEach.call(box.querySelectorAll('[data-off]'), function(x){
    x.onchange = function(){
      ORD.vals[x.dataset.off] = x.value;
      if (x.dataset.off === 'Amount') ORD.autoAmount = false;
    };
  });
  Array.prototype.forEach.call(box.querySelectorAll('[data-ofb]'), function(x){
    x.onchange = function(){ ORD.vals[x.dataset.ofb] = x.checked };
  });
  Array.prototype.forEach.call(box.querySelectorAll('[data-ofm]'), function(x){
    x.onchange = function(){
      ORD.vals[x.dataset.ofm] = Array.prototype.filter
        .call(x.options, function(o){ return o.selected })
        .map(function(o){ return o.value });
    };
  });
  el('oMake').onclick = ordCreate;
}

/*
 * Что видит человек в списке.
 *
 * У Zoho значение списка — оно же подпись. У Битрикса в поле уезжает
 * номер значения, и показывать номер человеку бессмысленно.
 */
function ordTitle(f, i, fallback){
  return (f.titles && f.titles[i]) || fallback;
}

function ordFld(f){
  var v = ORD.vals[f.api];
  var lab = esc(f.label) + (f.required ? ' <span class="req">*</span>' : '');

  if (f.kind === 'bool')
    return '<label class="ochk"><input type="checkbox" data-ofb="' + esc(f.api) + '"' +
      (v === true ? ' checked' : '') + '> ' + lab + '</label>';

  var body =
    f.kind === 'pick'
      ? '<select data-off="' + esc(f.api) + '"><option value=""></option>' +
        f.options.map(function(o, i){
          return '<option value="' + esc(o) + '"' + (v === o ? ' selected' : '') + '>' +
            esc(ordTitle(f, i, o)) + '</option>';
        }).join('') + '</select>'
      : f.kind === 'multi'
        ? '<select multiple size="3" data-ofm="' + esc(f.api) + '">' +
          f.options.map(function(o, i){
            var on = Array.isArray(v) && v.indexOf(o) >= 0;
            return '<option value="' + esc(o) + '"' + (on ? ' selected' : '') + '>' +
              esc(ordTitle(f, i, o)) + '</option>';
          }).join('') + '</select>'
        : f.kind === 'long'
          ? '<textarea rows="2" data-off="' + esc(f.api) + '">' +
            esc(v == null ? '' : String(v)) + '</textarea>'
          : '<input data-off="' + esc(f.api) + '"' +
            (f.kind === 'date' ? ' type="date"' : '') +
            (f.kind === 'num' ? ' inputmode="decimal"' : '') +
            ' value="' + esc(v == null ? '' : String(v)) + '">';

  return '<div class="fld"><label>' + lab + '</label>' + body + '</div>';
}

/**
 * Отказы разбираются по одному.
 *
 * «Не получилось» отправляет оператора спрашивать, а каждая из этих
 * причин лечится по-разному, и лечит её сам оператор.
 */
function ordWhy(e){
  var p = (e && e.payload) || {};
  if (ORD.crm === 'bitrix24') return bxWhy(p);
  return p.error === 'not_linked' ? L('Спершу надішліть клієнта в Zoho')
    : p.error === 'lead_not_converted' ? L('У Zoho це лід — сконвертуйте його в контакт')
    : p.error === 'lead_has_no_company' ? L('У ліда немає компанії — сконвертуйте його в контакт')
    : p.error === 'no_company' ? L('У картці клієнта в Zoho не вказана компанія')
    : p.error === 'zoho_not_connected' ? L('Zoho не підключена')
    : p.error === 'zoho_not_configured' ? L('Zoho не налаштована')
    : p.error === 'zoho_scope' ? L('Zoho видала менше прав, ніж потрібно для товарів і замовлень — перепідключіть Zoho на сторінці інтеграцій')
    : p.error === 'zoho_no_permission' ? L('У вашого користувача Zoho немає доступу до товарів або замовлень — увімкніть модуль у правах профілю Zoho')
    : p.error === 'fields_required' ? L('Заповніть обовʼязкові поля: ') + (p.detail || '')
    : p.error === 'order_not_set_up' ? L('Замовлення не налаштоване: у «Інтеграціях» вкажіть модуль, воронку і таблицю товарів')
    : p.error === 'pipeline_not_allowed' ? L('Ця воронка закрита для замовлень')
    : p.error === 'product_unknown' ? L('Не вдалося дізнатися назву товару в Zoho')
    : p.error === 'token_rejected' ? L('Zoho відкликала доступ — перепідключіть на сторінці інтеграцій')
    : p.detail ? L('Zoho відмовила: ') + p.detail
    : L('Zoho не прийняла запит');
}

/** Отказы Битрикса: каждый лечится по-своему, и лечит их оператор. */
function bxWhy(p){
  return p.error === 'not_linked' ? L('Спершу надішліть клієнта в Бітрікс')
    : p.error === 'bitrix_not_connected' ? L('Бітрікс не підключений')
    : p.error === 'order_not_set_up' ? L('Замовлення не налаштоване: у «Інтеграціях» виберіть воронку і стадію')
    : p.error === 'pipeline_not_allowed' ? L('Ця воронка закрита для замовлень')
    : p.error === 'empty_order' ? L('Додайте товар або вкажіть суму')
    : p.error === 'fields_required' ? L('Заповніть обовʼязкові поля: ') + (p.detail || '')
    : p.error === 'expired_token' || p.error === 'bad_key' || p.error === 'bad_app'
      ? L('Доступ до Бітрікса треба поновити — відкрийте застосунок у Бітріксі ще раз')
    : p.error === 'scope' ? L('Застосунку в Бітріксі не вистачає прав: crm, placement, user')
    : p.detail ? L('Бітрікс відмовив: ') + p.detail
    : L('Бітрікс не прийняв запит');
}

function ordCreate(){
  var noItemsOk = ORD.form && ORD.form.askAmount;
  if (!ORD.lines.length && !(noItemsOk && ORD.amount)){
    el('oErr2').textContent = noItemsOk
      ? L('Додайте товар або вкажіть суму')
      : L('Замовлення порожнє');
    return;
  }
  el('oErr2').textContent = '';
  el('oDone2').textContent = '';
  busy(el('oMake'), true);

  api('/conversations/' + current + ordApi('make'), { method:'POST', body:{
    subject: ORD.subject || '',
    pipeline: ORD.pipe || '',
    fields: ORD.vals,
    discount: ORD.off || '',
    amount: ORD.amount || '',
    items: ORD.lines.map(function(l){
      return { productId: l.id, quantity: l.qty, price: l.price, discount: l.off || '' };
    })
  }}).then(function(r){
    // Каталог и поля оставляем: следующий заказ тому же клиенту
    // собирается сразу, без похода в Zoho.
    ORD.lines = [];
    ORD.subject = '';
    ORD.vals = {};
    ORD.off = '';
    ORD.amount = '';
    ORD.q = '';
    ORD.autoAmount = true;
    ordClose();
    ordListLoad(true);
    if (el('oDone')) el('oDone').innerHTML = r.url
      ? '<a href="' + esc(r.url) + L('" target="_blank" rel="noopener">замовлення створено</a>')
      : L('замовлення створено');
  }).catch(function(e){
    if (el('oErr2')) el('oErr2').textContent = ordWhy(e);
  }).then(function(){ if (el('oMake')) busy(el('oMake'), false) });
}

function wireOrder(){
  if (!el('oOpen')) return;
  if (ORD.conv !== current) ordFresh();
  el('oOpen').onclick = ordOpen;
  ordCount();
}

/* ══════════════ Заказ в Битриксе ══════════════ */

/**
 * Куда уезжает заказ в Битриксе.
 *
 * Здесь описывается чужая разметка, а не наша: воронки, стадии и поля
 * придумали в CRM клиента. Поэтому всё, что выбирается, приходит из
 * самого портала — списки, а не поля ввода. Вписанное руками имя поля
 * ошибается молча и находится на первом заказе.
 */
var BOS = { set:null, meta:null, err:'', open:'' };

function bosLoad(){
  return Promise.all([
    api('/settings/orders/bitrix'),
    api('/crm/bitrix/order-meta').catch(function(e){
      BOS.err = bxWhy((e && e.payload) || {});
      return null;
    })
  ]).then(function(r){
    BOS.set = r[0].settings;
    BOS.meta = r[1];
    bosPaint();
  }).catch(function(e){
    var box = el('bosBox');
    if (box) box.innerHTML = '<div class="err">' + esc(bxWhy((e && e.payload) || {})) + '</div>';
  });
}

/** Выбрана ли воронка и на какой стадии заводим. */
function bosPipe(id){
  var list = (BOS.set && BOS.set.pipelines) || [];
  return list.filter(function(p){ return p.id === id })[0] || null;
}

function bosPaint(){
  var box = el('bosBox');
  if (!box) return;

  if (!BOS.meta){
    box.innerHTML = '<div class="err">' + esc(BOS.err || L('Не вдалося прочитати воронки')) + '</div>';
    return;
  }

  var s = BOS.set;
  var pipes = BOS.meta.pipelines || [];
  var fields = BOS.meta.fields || [];

  box.innerHTML =
    L('<div class="int-s" style="white-space:normal">Замовлення в Бітріксі — це угода у воронці. ') +
    L('Відмітьте воронки, у які її можна заводити, і стадію, з якої вона починається.</div>') +

    '<div style="margin-top:12px">' +
    pipes.map(function(p){
      var on = bosPipe(p.id);
      var stages = p.stages || [];
      return '<div class="osp">' +
        '<label class="ochk"><input type="checkbox" data-bxp="' + esc(p.id) + '"' +
          (on ? ' checked' : '') + '> <b>' + esc(p.name) + '</b></label>' +
        (on
          ? L('<div class="fld" style="margin:6px 0 0 22px"><label>Стадія нової угоди</label>') +
            '<select data-bxs="' + esc(p.id) + '">' +
            stages.map(function(st){
              return '<option value="' + esc(st.id) + '"' +
                (on.stage === st.id ? ' selected' : '') + '>' + esc(st.name) + '</option>';
            }).join('') + '</select></div>' +
            (s.sameFields ? '' :
              '<div style="margin:8px 0 0 22px">' +
              L('<div class="hint" style="margin:0 0 4px">Поля цієї воронки</div>') +
              bosFields(fields, on.fields || [], p.id) + '</div>')
          : '') +
        '</div>';
    }).join('') +
    '</div>' +

    '<label class="ochk" style="margin-top:10px"><input type="checkbox" id="bxSame"' +
      (s.sameFields ? ' checked' : '') + L('> Однакові поля у всіх воронках</label>') +

    (s.sameFields
      ? L('<div style="margin-top:10px"><div class="hint" style="margin:0 0 4px">Поля, які питати в оператора</div>') +
        bosFields(fields, s.fields || [], '') + '</div>'
      : '') +

    '<label class="ochk" style="margin-top:10px"><input type="checkbox" id="bxAmt"' +
      (s.askAmount ? ' checked' : '') + L('> Питати суму, коли товарів немає</label>') +
    L('<div class="hint">Угода без позицій — звичайна річ: тоді сума єдине, що в ній є. ') +
    L('Коли позиції є, суму рахує Бітрікс.</div>') +

    '<div class="acts"><button id="bxOsSave">' + L('Зберегти') + '</button>' +
    '<span class="ok" id="bxOsOk"></span><span class="err" id="bxOsErr"></span></div>';

  Array.prototype.forEach.call(box.querySelectorAll('[data-bxp]'), function(x){
    x.onchange = function(){
      var id = x.dataset.bxp;
      var list = BOS.set.pipelines || [];
      if (x.checked){
        var live = pipes.filter(function(p){ return p.id === id })[0] || {};
        var first = (live.stages || [])[0];
        list.push({ id:id, name:live.name || '', stage:first ? first.id : '', fields:[] });
      } else {
        list = list.filter(function(p){ return p.id !== id });
      }
      BOS.set.pipelines = list;
      bosPaint();
    };
  });

  Array.prototype.forEach.call(box.querySelectorAll('[data-bxs]'), function(x){
    x.onchange = function(){
      var p = bosPipe(x.dataset.bxs);
      if (p) p.stage = x.value;
    };
  });

  Array.prototype.forEach.call(box.querySelectorAll('[data-bxf]'), function(x){
    x.onchange = function(){
      var where = x.dataset.bxfp;
      var target = where ? (bosPipe(where) || {}) : BOS.set;
      var list = (target.fields || []).filter(function(a){ return a !== x.dataset.bxf });
      if (x.checked) list.push(x.dataset.bxf);
      target.fields = list;
    };
  });

  el('bxSame').onchange = function(){
    BOS.set.sameFields = el('bxSame').checked;
    bosPaint();
  };
  el('bxAmt').onchange = function(){ BOS.set.askAmount = el('bxAmt').checked };

  el('bxOsSave').onclick = function(){
    el('bxOsErr').textContent = ''; el('bxOsOk').textContent = '';
    busy(el('bxOsSave'), true);
    api('/settings/orders/bitrix', { method:'PATCH', body: BOS.set })
      .then(function(r){
        BOS.set = r.settings;
        el('bxOsOk').textContent = L('Збережено');
        bosPaint();
      })
      .catch(function(e){
        el('bxOsErr').textContent = bxWhy((e && e.payload) || {});
        busy(el('bxOsSave'), false);
      });
  };
}

/* Обязательные поля Битрикс добавит сам — отмечать их не нужно. */
function bosFields(fields, chosen, pipeId){
  if (!fields.length) return L('<div class="hint">У цій угоді немає полів, які можна питати.</div>');
  return '<div class="osf">' + fields.map(function(f){
    var on = chosen.indexOf(f.api) >= 0;
    return '<label class="ochk"><input type="checkbox" data-bxf="' + esc(f.api) + '"' +
      (pipeId ? ' data-bxfp="' + esc(pipeId) + '"' : '') +
      (on ? ' checked' : '') + (f.required ? ' checked disabled' : '') + '> ' +
      esc(f.label) + (f.required ? L(' <span class="dim">обовʼязкове</span>') : '') + '</label>';
  }).join('') + '</div>';
}

/* ══════════════ Настройка заказа ══════════════ */

/**
 * Куда уезжает заказ.
 *
 * Эта страница описывает чужую разметку, а не нашу: модуль, воронки,
 * поля и таблицу товаров придумали в CRM клиента. Поэтому всё, что
 * здесь выбирается, приходит из самой Zoho — списки, а не поля ввода.
 * Вписанное руками имя поля ошибается молча и обнаруживается на
 * первом заказе.
 */
var OS = { set:null, meta:null, metaFor:'', busy:false, err:'', open:'' };

function osLoad(){
  return api('/settings/orders').then(function(r){
    OS.set = r.settings;
    return osMeta(OS.set.module);
  });
}

function osMeta(module){
  OS.meta = null;
  OS.metaFor = module;
  OS.err = '';
  osPaint();
  return api('/crm/order-meta?module=' + encodeURIComponent(module))
    .then(function(m){ OS.meta = m })
    .catch(function(e){ OS.err = ordWhy(e) })
    .then(osPaint);
}

/** Колонки выбранной таблицы товаров. */
function osSub(){
  var m = OS.meta, s = OS.set;
  if (!m || !s) return null;
  return (m.subforms || []).filter(function(x){ return x.api === s.subform.api })[0] || null;
}

function osPaint(){
  var box = el('osBox');
  if (!box || !OS.set) return;
  var s = OS.set, m = OS.meta;

  box.innerHTML =
    L('<div class="fld"><label>Куди створювати замовлення</label><select id="osMod">') +
    '<option value="Sales_Orders"' + (s.module === 'Sales_Orders' ? ' selected' : '') + '>' +
      L('Замовлення (Sales Orders)') + '</option>' +
    '<option value="Deals"' + (s.module === 'Deals' ? ' selected' : '') + '>' +
      L('Угоди (Deals)') + '</option></select></div>' +

    (OS.err
      ? '<div class="err">' + esc(OS.err) + '</div>'
      : !m
        ? L('<div class="hint">Питаємо Zoho, як влаштований цей модуль...</div>')
        : osFieldsBox(s, m) + (s.module === 'Deals' ? osPipes(s, m) : '') + osSubBox(s, m)) +

    L('<div class="acts"><button id="osSave">Зберегти</button></div>') +
    '<span class="ok" id="osOk"></span><div class="err" id="osErr"></div>';

  el('osMod').onchange = function(){
    s.module = el('osMod').value;
    // Воронки и поля принадлежат модулю: переносить отмеченное в
    // сделках на заказы значит сохранить имена полей, которых там нет.
    s.pipelines = [];
    s.fields = [];
    s.discountField = '';
    // Таблицу товаров и её колонки выбирают заново: имена принадлежат
    // модулю, и перенос их в другой — это имена полей, которых там нет.
    s.subform = { api:'', product:'', quantity:'', price:'', discount:'' };
    osMeta(s.module);
  };

  Array.prototype.forEach.call(box.querySelectorAll('[data-ospipe]'), function(x){
    x.onchange = function(){
      var id = x.dataset.ospipe;
      var live = (m.pipelines || []).filter(function(p){ return p.id === id })[0];
      if (x.checked && live)
        s.pipelines.push({ id:id, name:live.name, layout:live.layout,
          stage:live.stages[0].value, fields:[] });
      else s.pipelines = s.pipelines.filter(function(p){ return p.id !== id });
      osPaint();
    };
  });
  Array.prototype.forEach.call(box.querySelectorAll('[data-osstage]'), function(x){
    x.onchange = function(){
      var p = s.pipelines.filter(function(o){ return o.id === x.dataset.osstage })[0];
      if (p) p.stage = x.value;
    };
  });
  Array.prototype.forEach.call(box.querySelectorAll('[data-osfld]'), function(x){
    x.onchange = function(){
      var api = x.dataset.osfld, into = x.dataset.osfor;
      var list = into ? (s.pipelines.filter(function(p){ return p.id === into })[0] || {}).fields : s.fields;
      if (!list) return;
      var at = list.indexOf(api);
      if (x.checked && at < 0) list.push(api);
      if (!x.checked && at >= 0) list.splice(at, 1);
    };
  });
  if (el('osSame')) el('osSame').onchange = function(){
    s.sameFields = el('osSame').checked;
    osPaint();
  };
  if (el('osTab')) el('osTab').onchange = function(){
    s.subform.api = el('osTab').value;
    var sub = osSub();
    // Догадку Zoho подставляем сразу: три пустых списка там, где два
    // очевидны, — это работа, которую человек делает за нас.
    s.subform.product = sub ? sub.guess.product : '';
    s.subform.quantity = sub ? sub.guess.quantity : '';
    s.subform.price = sub ? sub.guess.price : '';
    s.subform.discount = sub ? sub.guess.discount : '';
    osPaint();
  };
  Array.prototype.forEach.call(box.querySelectorAll('[data-oscol]'), function(x){
    x.onchange = function(){ s.subform[x.dataset.oscol] = x.value };
  });
  if (el('osWhole')) el('osWhole').onchange = function(){ s.discountField = el('osWhole').value };

  el('osSave').onclick = function(){
    el('osErr').textContent = '';
    busy(el('osSave'), true);
    api('/settings/orders', { method:'PATCH', body:s })
      .then(function(r){
        // Берём то, что вернул сервер: он мог поправить настройку, и
        // показывать человеку своё значение вместо сохранённого —
        // значит врать ему о том, что записано.
        OS.set = r.settings || s;
        toast(L('Збережено'));
        if (OS.metaFor !== OS.set.module) osMeta(OS.set.module); else osPaint();
      })
      .catch(function(e){ el('osErr').textContent = ordWhy(e) })
      .then(function(){ if (el('osSave')) busy(el('osSave'), false) });
  };
}

function osPipes(s, m){
  var live = m.pipelines || [];
  if (!live.length) return L('<div class="hint">У цієї Zoho немає воронок — угода створиться у стандартній.</div>');

  return L('<h4>Воронки, куди можна створювати</h4>') +
    live.map(function(p){
      var on = s.pipelines.filter(function(x){ return x.id === p.id })[0];
      return '<div class="osp">' +
        '<label class="ochk"><input type="checkbox" data-ospipe="' + esc(p.id) + '"' +
          (on ? ' checked' : '') + '> ' + esc(p.name) +
          (p.layoutName ? ' <span class="dim">' + esc(p.layoutName) + '</span>' : '') +
        '</label>' +
        (on
          ? L('<div class="fld" style="margin:6px 0 0 23px"><label>Стадія нового замовлення</label>') +
            '<select data-osstage="' + esc(p.id) + '">' +
            p.stages.map(function(st){
              return '<option value="' + esc(st.value) + '"' +
                (st.value === on.stage ? ' selected' : '') + '>' + esc(st.label) + '</option>';
            }).join('') + '</select></div>' +
            (s.sameFields
              ? ''
              : L('<div class="k" style="margin:8px 0 0 23px">Поля цієї воронки</div>') +
                osFieldList(s, m, p.id, on.fields))
          : '') +
      '</div>';
    }).join('');
}

function osFieldsBox(s, m){
  return L('<h4>Поля, які питати в оператора</h4>') +
    (s.module === 'Deals'
      ? '<label class="ochk"><input type="checkbox" id="osSame"' +
        (s.sameFields ? ' checked' : '') + '> ' + L('Поля однакові для всіх воронок') + '</label>'
      : '') +
    (s.module !== 'Deals' || s.sameFields ? osFieldList(s, m, '', s.fields) : '') +
    L('<div class="hint">Обовʼязкові поля Zoho додаються самі — відмічати їх не треба.</div>');
}

function osFieldList(s, m, into, chosen){
  var list = m.fields || [];
  if (!list.length) return L('<div class="hint">У цьому модулі немає полів, які можна заповнити.</div>');
  return '<div class="osf">' + list.map(function(f){
    return '<label class="ochk" style="margin-top:4px">' +
      '<input type="checkbox" data-osfld="' + esc(f.api) + '" data-osfor="' + esc(into) + '"' +
      (f.required ? ' checked disabled' : (chosen.indexOf(f.api) >= 0 ? ' checked' : '')) + '> ' +
      esc(f.label) + (f.required ? L(' <span class="dim">обовʼязкове</span>') : '') + '</label>';
  }).join('') + '</div>';
}

function osSubBox(s, m){
  var subs = m.subforms || [];
  var sub = osSub();
  return L('<h4>Де лежать товари</h4>') +
    (!subs.length
      ? L('<div class="hint">У цьому модулі немає таблиці товарів. Створіть у Zoho підформу з ') +
        L('товаром, кількістю і ціною — вона зʼявиться тут.</div>')
      : L('<div class="fld"><label>Таблиця товарів</label><select id="osTab"><option value=""></option>') +
        subs.map(function(x){
          return '<option value="' + esc(x.api) + '"' + (x.api === s.subform.api ? ' selected' : '') +
            '>' + esc(x.label) + '</option>';
        }).join('') + '</select></div>' +
        (sub
          ? '<div class="osc">' +
            L('<div class="fld"><label>Товар</label>') + osCol(sub, 'product', s.subform.product) + '</div>' +
            L('<div class="fld"><label>Кількість</label>') + osCol(sub, 'quantity', s.subform.quantity) + '</div>' +
            L('<div class="fld"><label>Ціна</label>') + osCol(sub, 'price', s.subform.price) + '</div>' +
            L('<div class="fld"><label>Знижка на товар</label>') +
              osCol(sub, 'discount', s.subform.discount) + '</div>' +
            '</div>' +
            L('<div class="hint">Знижку на рядок можна не вказувати — тоді її не питають ') +
            L('в оператора.</div>') +
            osWhole(s, m)
          : ''));
}

/**
 * Скидка на весь заказ.
 *
 * Отдельным полем, а не галочкой в списке полей: это не «ещё одно
 * поле Zoho», а уступка сверх позиций, и оператор вписывает её под
 * суммой, а не среди перевозчиков и сроков.
 */
function osWhole(s, m){
  var nums = (m.fields || []).filter(function(f){ return f.kind === 'num' });
  if (!nums.length) return '';
  return L('<div class="fld" style="margin-top:10px"><label>Поле знижки на все замовлення</label>') +
    '<select id="osWhole"><option value="">' + L('не питати') + '</option>' +
    nums.map(function(f){
      return '<option value="' + esc(f.api) + '"' +
        (f.api === s.discountField ? ' selected' : '') + '>' + esc(f.label) + '</option>';
    }).join('') + '</select></div>';
}

function osCol(sub, role, value){
  return '<select data-oscol="' + role + '"><option value=""></option>' +
    sub.columns.map(function(c){
      return '<option value="' + esc(c.api) + '"' + (c.api === value ? ' selected' : '') + '>' +
        esc(c.label) + '</option>';
    }).join('') + '</select>';
}

/* ══════════════ Сценарии ══════════════ */

/**
 * Сценарий — цепочка шагов, а не одно правило «слово → ответ».
 *
 * Редактор устроен как сама цепочка: шаги идут сверху вниз, каждый можно
 * поднять, опустить и убрать. Формы у шагов разные, но карточка одна —
 * так видно, что это один и тот же механизм, а не семь разных настроек.
 *
 * Состояние правки живёт в одной переменной SC. Пока она не пуста,
 * на странице редактор; как только сохранили или отменили — список.
 */

var TRIG = {
  welcome:{ t:L('Привітання'), h:L('Перше повідомлення в діалозі, один раз') },
  keyword:{ t:L('Містить слово'), h:L('У повідомленні зустрілося одне зі слів') },
  exact:{ t:L('Точний збіг'), h:L('Повідомлення цілком дорівнює слову') },
  off_hours:{ t:L('Поза графіком'), h:L('Повідомлення надійшло в неробочий час') },
  fallback:{ t:L('Нічого не підійшло'), h:L('Перевіряється останнім') }
};

var KINDS = {
  message:{ t:L('Повідомлення'), i:'💬' },
  ask:{ t:L('Питання і очікування відповіді'), i:'❓' },
  delay:{ t:L('Пауза'), i:'⏱' },
  condition:{ t:L('Розгалуження'), i:'🔀' },
  tag:{ t:L('Мітка на діалог'), i:'🏷' },
  handoff:{ t:L('Передати оператору'), i:'🙋' },
  close:{ t:L('Закрити діалог'), i:'✅' }
};

var SC = null;
var SCENARIOS = [];

/** Короткая сводка цепочки для карточки в списке. */
/* Слово по числу: 1 блок, 2 блоки, 5 блоків. */
function plural(n, one, few, many){
  var a = Math.abs(n) % 100, b = a % 10;
  if (a > 10 && a < 20) return many;
  if (b === 1) return one;
  if (b > 1 && b < 5) return few;
  return many;
}

/* Шаги сценария блоками: что делает шаг и с чем. */
function stepBlocks(steps){
  return (steps || []).map(function(st){
    var name = st.kind === 'message' ? L('Відповісти')
      : st.kind === 'ask' ? L('Запитати')
      : st.kind === 'delay' ? L('Почекати')
      : st.kind === 'condition' ? L('Якщо')
      : st.kind === 'tag' ? L('Мітка')
      : st.kind === 'handoff' ? L('Передати')
      : st.kind === 'close' ? L('Закрити') : st.kind;
    var text = st.kind === 'message' || st.kind === 'ask' ? (st.text || '')
      : st.kind === 'delay'
        ? (st.seconds >= 3600 ? Math.round(st.seconds / 3600) + L(' год')
          : st.seconds >= 60 ? Math.round(st.seconds / 60) + L(' хв') : st.seconds + L(' с'))
      : st.kind === 'condition' ? (st.contains || []).join(', ')
      : st.kind === 'tag' ? (st.tag || '')
      : st.kind === 'handoff' ? (st.note || L('Вільному операторові'))
      : L('Діалог закривається');
    return '<div class="fl"><small>' + esc(name) + '</small>' + esc(text) + '</div>';
  }).join('');
}

function stepsSummary(steps){
  return (steps || []).map(function(st){
    var k = KINDS[st.kind] || { i:'•', t:st.kind };
    var extra = st.kind === 'delay'
      ? ' ' + (st.seconds >= 3600 ? Math.round(st.seconds / 3600) + L(' год')
          : st.seconds >= 60 ? Math.round(st.seconds / 60) + L(' хв') : st.seconds + L(' с'))
      : '';
    return '<span class="chip">' + k.i + ' ' + esc(k.t.split(' ')[0]) + extra + '</span>';
  }).join(' ');
}

/**
 * Пауза бота после ответа оператора.
 *
 * Стоит первой на странице сценариев, потому что объясняет их
 * молчание. Самая частая жалоба «сценарии не работают» — это проверка
 * в том же диалоге, где человек только что отвечал сам: бот честно
 * молчит, а выглядит это как поломка. Теперь число видно и его можно
 * поставить в ноль на время проверки.
 */
function pauseRow(){
  var minutes = (ME && ME.tenant && typeof ME.tenant.bot_pause_minutes === 'number')
    ? ME.tenant.bot_pause_minutes : 30;
  var opts = [0, 5, 15, 30, 60, 180];
  if (opts.indexOf(minutes) < 0) opts.push(minutes);

  return '<div class="card" style="margin-bottom:14px">' +
    '<div class="row2">' +
    '<div class="lbl" style="width:auto">' + L('Пауза після відповіді оператора') + '</div>' +
    '<select id="scPause" style="max-width:200px">' +
    opts.sort(function(a, b){ return a - b }).map(function(m){
      return '<option value="' + m + '"' + (m === minutes ? ' selected' : '') + '>' +
        (m === 0 ? L('без паузи') : m + ' ' + L('хв')) + '</option>';
    }).join('') + '</select></div>' +
    '<div class="hint">' +
    L('Поки пауза йде, бот мовчить у цьому діалозі — щоб не влізти в живу розмову. ') +
    L('Для перевірки сценарію поставте «без паузи».') + '</div>' +
    '<div class="err" id="scPauseErr"></div></div>';
}

function wirePause(){
  if (!el('scPause')) return;
  el('scPause').onchange = function(){
    var value = Number(this.value);
    api('/settings/bot', { method:'PATCH', body:{ botPauseMinutes: value } })
      .then(function(r){
        if (ME && ME.tenant) ME.tenant.bot_pause_minutes = r.botPauseMinutes;
        toast(value ? L('Пауза збережена') : L('Пауза вимкнена'));
      })
      .catch(function(){ el('scPauseErr').textContent = L('Не вдалося зберегти') });
  };
}

function renderBots(){
  if (SC) return renderScEditor();
  api('/scenarios').then(function(d){
    SCENARIOS = d.scenarios || [];
    pageBox().innerHTML = '<div class="pg">' +
      pageHead(L('Сценарії'),
        L('Ланцюжок кроків, який веде розмову за оператора: привітатися, запитати, ') +
        L('почекати, поставити мітку і покликати людину, коли справа дійшла до справи.'),
        '<button id="scNew">' + L('Новий сценарій') + '</button>') +

      pauseRow() +

      (SCENARIOS.length
        ? '<div class="sclist">' + SCENARIOS.map(function(sc){
            var tr = TRIG[sc.trigger_type] || { t:sc.trigger_type };
            var kw = (sc.keywords || []).join(', ');
            var blocks = (sc.steps || []).length + 1;
            return '<div class="sc' + (sc.is_active ? '' : ' off') + '">' +
              '<div class="sc-h">' +
                '<b>' + esc(sc.name) + '</b>' +
                '<span class="s">' + blocks + ' ' + plural(blocks, L('блок'), L('блоки'), L('блоків')) + '</span>' +
                '<input type="checkbox" class="sw" role="switch" data-sctog="' + sc.id + '" data-on="' +
                  (sc.is_active ? 'false' : 'true') + '"' + (sc.is_active ? ' checked' : '') +
                  ' aria-label="' + (sc.is_active ? L('Вимкнути') : L('Увімкнути')) + '">' +
              '</div>' +
              /* Сценарий показан тем, чем он является: цепочкой блоков.
                 Первый блок — когда он срабатывает, дальше шаги по
                 порядку своими словами, а не значками. */
              '<div class="sc-flow">' +
                '<div class="fl"><small>' + L('Коли') + '</small>' + esc(tr.t) +
                  (kw ? ': ' + esc(kw) : '') + ' · ' + esc(sc.channel_name || L('всі канали')) + '</div>' +
                stepBlocks(sc.steps) +
              '</div>' +
              '<div class="sc-f">' +
                L('<span class="dim">запусків ') + esc(sc.runs_started) +
                  L(' · дійшли до кінця ') + esc(sc.runs_finished) +
                  (Number(sc.live) ? L(' · зараз триває ') + esc(sc.live) : '') + '</span>' +
                '<span class="row" style="gap:6px">' +
                  '<button class="ghost mini" data-scedit="' + sc.id + L('">Змінити</button>') +
                  '<button class="ghost mini" data-scdel="' + sc.id + L('">Видалити</button>') +
                '</span>' +
              '</div></div>';
          }).join('') + '</div>'
        : L('<div class="card"><div class="empty"><div class="ttl">Сценаріїв поки немає</div>') +
          L('Почніть з привітання: клієнт пише вперше — бот вітається і обіцяє, ') +
          L('що оператор відповість. Це одна хвилина і відразу видимий ефект.</div></div>')) +
      '</div>';

    wirePause();

    el('scNew').onclick = function(){
      SC = { name:'', channel_id:null, trigger_type:'welcome', keywords:[],
             schedule:{ from:'09:00', to:'19:00', days:[1,2,3,4,5], tzOffset:3 },
             steps:[{ kind:'message', text:'' }], is_active:true, priority:100 };
      renderScEditor();
    };

    Array.prototype.forEach.call(pageBox().querySelectorAll('[data-scedit]'), function(b){
      b.onclick = function(){
        var found = SCENARIOS.filter(function(x){ return x.id === b.dataset.scedit })[0];
        if (!found) return;
        SC = JSON.parse(JSON.stringify(found));
        SC.schedule = SC.schedule && SC.schedule.from ? SC.schedule
          : { from:'09:00', to:'19:00', days:[1,2,3,4,5], tzOffset:3 };
        renderScEditor();
      };
    });

    Array.prototype.forEach.call(pageBox().querySelectorAll('[data-sctog]'), function(b){
      b.onclick = function(){
        api('/scenarios/' + b.dataset.sctog, { method:'PATCH',
          body:{ isActive: b.dataset.on === 'true' } }).then(renderBots).catch(showErr);
      };
    });

    armDelete(pageBox().querySelectorAll('[data-scdel]'), function(b){
      return api('/scenarios/' + b.dataset.scdel, { method:'DELETE' }).then(renderBots);
    });
  }).catch(showErr);
}

/** Поле шага: одна строка разметки на все виды, отличается содержимым. */
function stepFields(st, i){
  if (st.kind === 'message') {
    return '<textarea data-f="text" data-i="' + i + '" rows="2" ' +
      L('placeholder="Що надіслати клієнту">') + esc(st.text || '') + '</textarea>';
  }
  if (st.kind === 'ask') {
    return '<textarea data-f="text" data-i="' + i + '" rows="2" ' +
      L('placeholder="Про що запитати">') + esc(st.text || '') + '</textarea>' +
      '<div class="row2" style="margin-top:8px">' +
      '<input data-f="save" data-i="' + i + L('" placeholder="Запамʼятати відповідь як (необовʼязково)" value="') +
        esc(st.save || '') + '">' +
      '<input data-f="timeoutMinutes" data-i="' + i + '" type="number" min="0" ' +
        L('placeholder="Чекати, хвилин" value="') + esc(st.timeoutMinutes || '') + '">' +
      '</div>';
  }
  if (st.kind === 'delay') {
    return '<div class="row2"><input data-f="minutes" data-i="' + i + '" type="number" min="1" ' +
      L('placeholder="Пауза у хвилинах" value="') + esc(Math.max(1, Math.round((st.seconds || 60) / 60))) +
      L('"><div class="hint" style="margin:0;align-self:center">Довше за добу — це вже розсилка, а не розмова</div></div>');
  }
  if (st.kind === 'condition') {
    return '<div class="row2">' +
      '<input data-f="contains" data-i="' + i + L('" placeholder="Слова через кому: так, хочу, беру" value="') +
        esc((st.contains || []).join(', ')) + '">' +
      '<input data-f="goto" data-i="' + i + '" type="number" min="1" ' +
        L('placeholder="Якщо так — на крок" value="') + esc(st.goto !== undefined ? st.goto + 1 : '') + '">' +
      '<input data-f="elseGoto" data-i="' + i + '" type="number" min="1" ' +
        L('placeholder="Якщо ні — на крок" value="') +
        esc(st.elseGoto !== undefined ? st.elseGoto + 1 : '') + '">' +
      L('</div><div class="hint">Дивиться на останню відповідь клієнта. Порожньо в «якщо ні» — просто йдемо далі.</div>');
  }
  if (st.kind === 'tag') {
    return '<input data-f="tag" data-i="' + i + L('" placeholder="Назва мітки, наприклад «опт»" value="') +
      esc(st.tag || '') + '">';
  }
  if (st.kind === 'handoff') {
    return '<input data-f="note" data-i="' + i + L('" placeholder="Нотатка оператору (необовʼязково)" value="') +
      esc(st.note || '') + '">' +
      L('<div class="hint">Бот замовкає в цьому діалозі, далі відповідає людина.</div>');
  }
  return L('<div class="hint">Діалог іде в «Закриті». Повернеться сам, коли клієнт напише знову.</div>');
}

function renderScEditor(){
  var chOpts = L('<option value="">Всі канали</option>') + CHANNELS.map(function(c){
    return '<option value="' + c.id + '"' + (SC.channel_id === c.id ? ' selected' : '') + '>' +
      esc(c.display_name) + '</option>';
  }).join('');
  var trOpts = Object.keys(TRIG).map(function(k){
    return '<option value="' + k + '"' + (SC.trigger_type === k ? ' selected' : '') + '>' +
      TRIG[k].t + '</option>';
  }).join('');
  var needKw = SC.trigger_type === 'keyword' || SC.trigger_type === 'exact';
  var needSchedule = SC.trigger_type === 'off_hours';
  var sch = SC.schedule || {};

  var steps = SC.steps.map(function(st, i){
    var k = KINDS[st.kind] || { t:st.kind, i:'•' };
    return '<div class="step"><div class="st-h">' +
      '<span class="n">' + (i + 1) + '</span>' +
      '<span class="ic">' + k.i + '</span>' +
      '<b>' + esc(k.t) + '</b>' +
      '<span class="grow"></span>' +
      '<button class="quiet mini" data-up="' + i + L('" title="Вище"') + (i ? '' : ' disabled') + '>↑</button>' +
      '<button class="quiet mini" data-down="' + i + L('" title="Нижче"') +
        (i === SC.steps.length - 1 ? ' disabled' : '') + '>↓</button>' +
      '<button class="quiet mini" data-drop="' + i + L('" title="Прибрати">×</button>') +
      '</div><div class="st-b">' + stepFields(st, i) + '</div></div>';
  }).join('<div class="st-link"></div>');

  pageBox().innerHTML = '<div class="pg">' +
    pageHead(SC.id ? L('Сценарій') : L('Новий сценарій'),
      L('Кроки виконуються зверху вниз. Пауза і питання зупиняють ланцюжок до строку ') +
      L('або до відповіді клієнта — все це переживає перезапуск сервісу.'),
      L('<button class="ghost" id="scBack">До списку</button>')) +

    '<div class="card">' +
      L('<div class="row2"><input id="scName" placeholder="Назва, наприклад «Привітання»" value="') +
        esc(SC.name) + '"></div>' +
      '<div class="row2" style="margin-top:9px">' +
        '<select id="scTr">' + trOpts + '</select>' +
        '<select id="scCh">' + chOpts + '</select>' +
      '</div>' +
      '<div class="hint">' + esc((TRIG[SC.trigger_type] || {}).h || '') + '</div>' +
      (needKw
        ? '<div class="row2" style="margin-top:9px"><input id="scKw" ' +
          L('placeholder="Слова через кому: ціна, прайс, вартість" value="') +
          esc((SC.keywords || []).join(', ')) + '"></div>'
        : '') +
      (needSchedule
        ? '<div class="row2" style="margin-top:9px">' +
          L('<input id="scFrom" placeholder="з 09:00" value="') + esc(sch.from || '09:00') + '">' +
          L('<input id="scTo" placeholder="до 19:00" value="') + esc(sch.to || '19:00') + '">' +
          L('<input id="scTz" type="number" placeholder="часовий пояс" value="') +
            esc(sch.tzOffset === undefined ? 3 : sch.tzOffset) + '">' +
          L('</div><div class="hint">Часовий пояс зсувом від UTC: для Києва — 3. ') +
          L('Робочі дні — з понеділка по пʼятницю.</div>')
        : '') +
    '</div>' +

    L('<div class="card"><h3>Кроки</h3><div class="chain">') + steps + '</div>' +
      '<div class="addrow">' + Object.keys(KINDS).map(function(k){
        return '<button class="ghost mini" data-add="' + k + '">' + KINDS[k].i + ' ' +
          esc(KINDS[k].t) + '</button>';
      }).join('') + '</div>' +
    '</div>' +

    '<div class="card"><div class="row" style="gap:8px">' +
      L('<button id="scSave">Зберегти</button>') +
      L('<button class="ghost" id="scCancel">Скасувати</button>') +
      '<span class="grow"></span>' +
      '<label class="row" style="gap:6px;font-size:12.5px;color:var(--t2)">' +
      '<input type="checkbox" id="scOn" style="width:auto"' + (SC.is_active ? ' checked' : '') +
      L('> увімкнено</label>') +
      '</div><div class="err" id="scErr"></div></div>' +
    '</div>';

  // Собираем значения полей в SC при каждом изменении: иначе правка
  // текста шага терялась бы при добавлении следующего.
  function collect(){
    SC.name = el('scName').value;
    SC.trigger_type = el('scTr').value;
    SC.channel_id = el('scCh').value || null;
    if (el('scKw')) SC.keywords = el('scKw').value.split(',').map(function(x){ return x.trim() })
      .filter(Boolean);
    if (el('scFrom')) SC.schedule = { from: el('scFrom').value, to: el('scTo').value,
      days:[1,2,3,4,5], tzOffset: Number(el('scTz').value) || 0 };
    SC.is_active = el('scOn').checked;
    Array.prototype.forEach.call(pageBox().querySelectorAll('[data-f]'), function(f){
      var st = SC.steps[Number(f.dataset.i)];
      if (!st) return;
      var v = f.value;
      if (f.dataset.f === 'minutes') st.seconds = Math.max(1, Number(v) || 1) * 60;
      else if (f.dataset.f === 'contains') st.contains = v.split(',').map(function(x){ return x.trim() })
        .filter(Boolean);
      else if (f.dataset.f === 'goto' || f.dataset.f === 'elseGoto') {
        if (String(v).trim() === '') delete st[f.dataset.f];
        else st[f.dataset.f] = Math.max(0, (Number(v) || 1) - 1);
      }
      else if (f.dataset.f === 'timeoutMinutes') st.timeoutMinutes = Number(v) || 0;
      else st[f.dataset.f] = v;
    });
  }

  el('scBack').onclick = function(){ SC = null; renderBots() };
  el('scCancel').onclick = function(){ SC = null; renderBots() };
  el('scTr').onchange = function(){ collect(); renderScEditor() };

  Array.prototype.forEach.call(pageBox().querySelectorAll('[data-add]'), function(b){
    b.onclick = function(){
      collect();
      var k = b.dataset.add;
      var blank = { message:{ kind:'message', text:'' },
        ask:{ kind:'ask', text:'' },
        delay:{ kind:'delay', seconds:300 },
        condition:{ kind:'condition', contains:[], goto:0 },
        tag:{ kind:'tag', tag:'' },
        handoff:{ kind:'handoff' },
        close:{ kind:'close' } };
      SC.steps.push(blank[k]);
      renderScEditor();
    };
  });

  Array.prototype.forEach.call(pageBox().querySelectorAll('[data-up]'), function(b){
    b.onclick = function(){
      collect();
      var i = Number(b.dataset.up);
      var t = SC.steps[i - 1]; SC.steps[i - 1] = SC.steps[i]; SC.steps[i] = t;
      renderScEditor();
    };
  });
  Array.prototype.forEach.call(pageBox().querySelectorAll('[data-down]'), function(b){
    b.onclick = function(){
      collect();
      var i = Number(b.dataset.down);
      var t = SC.steps[i + 1]; SC.steps[i + 1] = SC.steps[i]; SC.steps[i] = t;
      renderScEditor();
    };
  });
  Array.prototype.forEach.call(pageBox().querySelectorAll('[data-drop]'), function(b){
    b.onclick = function(){
      collect();
      SC.steps.splice(Number(b.dataset.drop), 1);
      if (!SC.steps.length) SC.steps.push({ kind:'message', text:'' });
      renderScEditor();
    };
  });

  el('scSave').onclick = function(){
    collect();
    el('scErr').textContent = '';
    busy(el('scSave'), true);
    var body = { name: SC.name, triggerType: SC.trigger_type, channelId: SC.channel_id,
      keywords: SC.keywords || [], schedule: SC.schedule || {}, steps: SC.steps,
      isActive: SC.is_active, priority: SC.trigger_type === 'fallback' ? 900 : 100 };
    var req = SC.id
      ? api('/scenarios/' + SC.id, { method:'PUT', body: body })
      : api('/scenarios', { method:'POST', body: body });
    req.then(function(){ SC = null; renderBots(); toast(L('Сценарій збережено')) })
      .catch(function(e){
        var p = e.payload || {};
        el('scErr').textContent = p.detail || L('Не вдалося зберегти');
        busy(el('scSave'), false);
      });
  };
}

/**
 * Удаление подтверждается вторым кликом по той же кнопке, а не окном
 * браузера: окно блокирует страницу и внутри iframe Zoho ведёт себя
 * непредсказуемо.
 */
function armDelete(nodes, action){
  Array.prototype.forEach.call(nodes, function(b){
    var armed = false, label = b.textContent;
    b.onclick = function(){
      if (!armed){
        armed = true; b.textContent = L('Точно?');
        setTimeout(function(){ armed = false; b.textContent = label }, 4000);
        return;
      }
      busy(b, true);
      action(b).catch(function(){ busy(b, false) });
    };
  });
}

/* ══════════════ Настройки ══════════════ */

/* Разделы рисуются в одном контейнере #page. Заголовок страницы
   задаётся здесь, чтобы каждый раздел не собирал его заново. */
function pageHead(title, sub, right){
  /* Кнопка разделов стоит перед заголовком: на телефоне рейла на
     экране нет, и без неё из «Каналів» некуда уйти, кроме как назад
     кнопкой браузера — а в приложении с домашнего экрана её тоже
     нет. На широком экране кнопка скрыта стилями. */
  return '<div class="pg-head"><div class="pg-ttl">' +
    '<button class="burg" data-burg="1" aria-label="' + esc(L('Розділи')) + '">' +
    icon('menu') + '</button>' +
    '<div><h2>' + esc(title) + '</h2>' +
    (sub ? '<p>' + sub + '</p>' : '') + '</div></div>' + (right || '') + '</div>';
}

/*
 * Настройки — это раздел, а не четыре соседних пункта в рейле.
 *
 * Команда, статусы и оповещения стояли там же, где чаты и отчёты:
 * между работой и настройкой работы не было границы, а сам рейл вырос
 * до одиннадцати пунктов и у владельца перестал помещаться в экран
 * телефона. Настройка — дело редкое, и ей место в одном месте со
 * своим переключателем страниц.
 *
 * Порядок здесь не случайный: сначала своё, потом люди, потом правила
 * работы. Так его и ищут.
 */
var SET_PAGES = [
  { v:'profile',  t:'Профіль',    admin:false },
  { v:'users',    t:'Команда',    admin:true  },
  { v:'statuses', t:'Статуси',    admin:true  },
  { v:'notify',   t:'Сповіщення', admin:true  },
  /* Журнал стоит рядом с «Командою» не случайно: вопрос, на который
     он отвечает, — «хто з ваших співробітників читав нашу
     переписку», — человек идёт искать именно туда. */
  { v:'audit',    t:'Журнал',     admin:true  }
];

/** Есть ли такая страница в настройках. По ней подсвечивается рейл. */
function isSetView(view){
  return SET_PAGES.some(function(p){ return p.v === view });
}

/*
 * Оператору видна одна страница из четырёх, и переключатель из одной
 * кнопки — это не переключатель, а украшение. Поэтому для него его
 * просто нет.
 */
function setNav(cur){
  var mine = SET_PAGES.filter(function(p){ return isAdmin() || !p.admin });
  if (mine.length < 2) return '';
  return '<div class="setnav">' + mine.map(function(p){
    return '<button class="snav' + (p.v === cur ? ' on' : '') + '" data-set="' +
      p.v + '">' + esc(L(p.t)) + '</button>';
  }).join('') + '</div>';
}

/*
 * Реквизиты плательщика.
 *
 * Отдельной функцией, потому что нужны в двух местах, и места эти
 * далеки друг от друга: в карточке организации их вписывают заранее, а
 * на стене оплаты — в тот момент, когда счёт понадобился впервые.
 *
 * Второе важнее. Без реквизитов счёт не выставить, а карточка
 * организации закрыта той самой стеной: человек упирался в «виставити
 * рахунок», шёл за реквизитами и не мог до них дойти.
 */
function reqCard(t){
  t = t || {};
  return L('<div class="pg-sec"><h3>Реквізити для рахунків</h3><div class="card">') +
    L('<div class="hint">Їх бачить ваша бухгалтерія у рахунку. Без коду та адреси ') +
    L('рахунок не проведуть.</div>') +
    '<div class="row2" style="margin-top:8px">' +
      L('<input id="rqName" placeholder="повна назва, напр. ТОВ «Ромашка»" value="') +
        esc(t.legal_name || t.name || '') + '">' +
      L('<input id="rqTax" placeholder="ЄДРПОУ або РНОКПП" value="') +
        esc(t.tax_id || '') + '">' +
    '</div>' +
    '<div class="row2" style="margin-top:8px">' +
      L('<input id="rqVat" placeholder="ІПН (якщо платник ПДВ)" value="') +
        esc(t.vat_id || '') + '">' +
      L('<input id="rqAddr" placeholder="юридична адреса" value="') +
        esc(t.legal_address || '') + '">' +
    '</div>' +
    '<div class="row2" style="margin-top:8px">' +
      L('<input id="rqIban" placeholder="IBAN" value="') + esc(t.iban || '') + '">' +
      L('<input id="rqBank" placeholder="банк" value="') + esc(t.bank_name || '') + '">' +
      L('<input id="rqMfo" placeholder="МФО" style="max-width:120px" value="') +
        esc(t.bank_code || '') + '">' +
    '</div>' +
    '<div class="row2" style="margin-top:8px">' +
      L('<input id="rqSign" placeholder="хто підписує, напр. директор Іваненко І. І." value="') +
        esc(t.signer || '') + '">' +
      '<label class="ochk" style="align-self:center"><input type="checkbox" id="rqVatp"' +
        (t.vat_payer ? ' checked' : '') + '> ' + L('платник ПДВ') + '</label>' +
    '</div>' +
    L('<div class="row2" style="margin-top:8px"><button class="ghost mini" id="rqSave">Зберегти</button></div>') +
    '<span class="ok" id="rqOk"></span><div class="err" id="rqErr"></div>' +
    '</div></div>';
}

/* Реквизиты сохраняются целиком, одной кнопкой: это один документ, а
   не девять настроек, и вписывают их за один подход. */
function wireReq(){
  if (!el('rqSave')) return;
  el('rqSave').onclick = function(){
    var b = el('rqSave');
    el('rqErr').textContent = '';
    el('rqOk').textContent = '';
    busy(b, true);
    api('/tenant/requisites', { method:'PATCH', body:{
      legalName: el('rqName').value,
      taxId: el('rqTax').value,
      vatId: el('rqVat').value,
      legalAddress: el('rqAddr').value,
      bankName: el('rqBank').value,
      iban: el('rqIban').value,
      bankCode: el('rqMfo').value,
      vatPayer: el('rqVatp').checked,
      signer: el('rqSign').value
    }}).then(function(){
      el('rqOk').textContent = L('збережено');
      // Счета читают реквизиты при печати, поэтому список перечитываем:
      // иначе только что исправленный код уедет в старом виде.
      INV = null;
      if (el('invs')) invLoad();
    }).catch(function(e){
      el('rqErr').textContent = ((e && e.payload) || {}).error || L('Не вдалося зберегти');
    }).then(function(){ busy(b, false) });
  };
}

function pageBox(){ return el('page') }

function sErr(e){
  pageBox().innerHTML = L('<div class="pg"><div class="empty">Не вдалося завантажити: ') +
    esc((e && e.message) || L('помилка')) + '</div></div>';
}

/**
 * Профиль.
 *
 * Было три карточки-колонки с двоеточиями — витрина, на которой ничего
 * нельзя тронуть. Стало обычное представление: шапка с именем и ролью,
 * под ней строки данных, у изменяемых — кнопка «Изменить». Правится на
 * месте, без перехода на другую страницу: правка тут одна-две, и ради
 * неё открывать отдельный экран незачем.
 *
 * Название организации меняет только администратор — это вывеска
 * компании, а не подпись оператора. Почта не меняется вовсе: по ней
 * приходит код входа, и её смена — это смена ключа от аккаунта.
 */
function tabProfile(){
  api('/me').then(function(d){
    ME = d;
    ROLE = (d && d.user && d.user.role) || 'agent';
    applyRole();

    var t = d.tenant || {}, u = d.user || {}, c = d.counts || {};
    var admin = isAdmin();

    pageBox().innerHTML = '<div class="pg">' + setNav('profile') +
      pageHead(L('Профіль'), L('Ваші дані і дані організації.')) +

      '<div class="prof">' +
      '<div class="prof-av" style="' + avStyle(u.full_name || u.email || 'x') + '">' +
        esc(initials(u.full_name || u.email)) + '</div>' +
      '<div style="min-width:0">' +
      '<div class="prof-nm" id="pfName">' + esc(u.full_name || L('Без імені')) + '</div>' +
      '<div class="prof-sub">' + esc(u.email || '') + '</div>' +
      '</div>' +
      '<div class="grow"></div>' +
      '<span class="pill">' + esc(ROLES[u.role] || u.role || '') + '</span>' +
      '</div>' +

      L('<div class="pg-sec"><h3>Ви</h3><div class="card">') +
      row(L('Імʼя'), esc(u.full_name || '—'), 'nm', true) +
      row(L('Пошта'), esc(u.email || '—'), 'em', false,
        L('Пошта — це вхід в акаунт. Змінити її може адміністратор, надіславши запрошення на нову.')) +
      langRow() +
      passRow(u) +
      row(L('Роль'), esc(ROLES[u.role] || u.role || '—'), 'rl', false,
        admin ? L('Ролі роздаються в розділі «Команда».')
              : L('Роль призначає власник або адміністратор.')) +
      row(L('У системі з'), esc(fmtDate(u.created_at)), 'sn', false) +
      /* Конец смены. Кнопка живёт здесь, а не в списке чатов: это
         действие раз в день, и рядом с ежедневными оно только
         напрашивалось бы на случайное нажатие. Показываем её лишь
         тогда, когда снимать есть что. */
      '<div class="prow"><div class="pk">' + L('Чати на вас') + '</div>' +
      '<div class="pv">' + (Number(COUNTS.mine || 0) || L('немає')) +
      L('<div class="hint" style="margin-top:2px">Наприкінці зміни зніміться з усіх: ') +
      L('інакше вони виглядають зайнятими, і наступна зміна їх не бере.</div></div>') +
      (Number(COUNTS.mine || 0)
        ? L('<button class="ghost mini" id="pfFree">Знятись з усіх</button>')
        : '<span></span>') +
      '</div>' +
      '<div class="err" id="pfErr"></div>' +
      '</div></div>' +

      L('<div class="pg-sec"><h3>Організація</h3><div class="card">') +
      row(L('Назва'), esc(t.name || '—'), 'org', admin) +
      row(L('Ідентифікатор'), '<code>' + esc(t.slug || '') + '</code>', 'sl', false,
        L('За ним адреса вашої компанії в сервісі. Вона не змінюється.')) +
      row(L('Тариф'), esc(t.plan || 'trial') + L(' · місць: ') + esc(t.seats_limit), 'pl', false) +
      row(L('Регіон даних'), esc((t.region || 'eu').toUpperCase()), 'rg', false,
        L('Де фізично лежать листування і файли.')) +
      /* Пояс — свойство компании, а не расписания: по нему считаются и
         рабочие часы, и время ответа в отчётах. Поэтому он стоит здесь,
         рядом с регионом данных, а в расписании только упоминается. */
      (admin
        ? '<div class="row2"><div class="lbl">' + L('Часовий пояс') + '</div>' +
          '<select id="orgTz" style="max-width:240px">' + tzOptions(whOf(t).tz) + '</select></div>' +
          L('<div class="hint">За ним рахуються робочі години та час відповіді у звітах.</div>')
        : row(L('Часовий пояс'), esc(whOf(t).tz), 'tz', false)) +
      row(L('Підключена'), esc(fmtDate(t.created_at)), 'cr', false) +
      '<div class="err" id="orgErr"></div>' +
      '</div></div>' +

      (admin ? whPanel(t) : '') +

      /* Реквизиты для счетов. Только администратору и только рядом с
         подпиской: их вписывают один раз, в тот день, когда впервые
         понадобился счёт, — и больше не вспоминают. */
      (admin ? reqCard(t) : '') +

      /* Подписка. Только администратору: оператор не решает, чем платит
         компания, и кнопка оплаты у него была бы тупиком. */
      (admin
        ? L('<div class="pg-sec"><h3>Підписка</h3><div class="card" id="bill">') +
          L('<div class="hint">Завантажую...</div></div></div>')
        : '') +

      L('<div class="pg-sec"><h3>Зараз в акаунті</h3>') +
      '<div class="nums">' +
      num(c.channels, L('каналів')) + num(c.users, L('співробітників')) +
      num(c.conversations, L('діалогів')) + num(c.messages, L('повідомлень')) +
      '</div></div>' +
      '</div>';

    wirePass();
    wireWh();
    if (el('bill')) billLoad();

    wireReq();

    if (el('pfFree')) el('pfFree').onclick = function(){
      var b = el('pfFree');
      busy(b, true);
      api('/me/unassign', { method:'POST' }).then(function(r){
        var n = (r && r.freed) || 0;
        // Закрытые не трогаем, и об этом говорим сразу: иначе человек
        // увидит, что число не сошлось с тем, что он помнил.
        toast(n ? L('Знято з чатів: ') + n + L(' · закриті залишилися за вами')
                : L('Активних чатів на вас немає'));
        refresh();
        tabProfile();
      }).catch(function(e){ busy(b, false); sErr(e) });
    };

    el('langSel').onchange = function(){
      langSet(this.value);
      /* Запоминаем и на сервере: письма о сроке и оплате пишутся тогда,
         когда человека нет на экране, и язык браузера им недоступен. */
      api('/me', { method:'PATCH', body:{ lang: this.value } }).catch(function(){});
      // Перерисовываем всё, а не только профиль: подписи внутри уже
      // собранных разделов переводятся при сборке, и без этого список
      // чатов и поле ответа оставались на прежнем языке до обновления
      // страницы.
      redrawAll();
    };

    // Правка имени человека.
    if (el('edit-nm')) el('edit-nm').onclick = function(){
      editRow('nm', u.full_name || '', function(value){
        return api('/me', { method:'PATCH', body:{ fullName: value } }).then(function(){
          toast(L('Імʼя змінено'));
          tabProfile();
        });
      }, 'pfErr');
    };

    // Правка названия организации — только у администратора.
    if (el('edit-org')) el('edit-org').onclick = function(){
      editRow('org', t.name || '', function(value){
        return api('/tenant', { method:'PATCH', body:{ name: value } }).then(function(){
          toast(L('Назву змінено'));
          tabProfile();
        });
      }, 'orgErr');
    };
  }).catch(sErr);
}

/* ══════════════ Робочі години ══════════════ */

var WH_DAYS = ['Понеділок','Вівторок','Середа','Четвер','Пʼятниця','Субота','Неділя'];

/* Список поясов короткий и намеренно: это не географический справочник,
   а выбор из тех, где на самом деле сидят команды наших клиентов.
   Нужного нет — впишут руками, поле принимает любой известный браузеру. */
var WH_ZONES = ['Europe/Kyiv','Europe/Warsaw','Europe/Berlin','Europe/London',
  'Europe/Lisbon','Europe/Bucharest','Asia/Dubai','Asia/Tbilisi','UTC'];

function tzOptions(current){
  var zones = WH_ZONES.slice();
  if (zones.indexOf(current) < 0) zones.unshift(current);
  return zones.map(function(z){
    return '<option value="' + esc(z) + '"' + (z === current ? ' selected' : '') + '>' + esc(z) + '</option>';
  }).join('');
}

function whOf(t){
  var raw = (t && t.work_hours) || {};
  var days = Array.isArray(raw.days) ? raw.days : [];
  return {
    tz: raw.tz || 'Europe/Kyiv',
    days: WH_DAYS.map(function(_unused, i){
      var d = days[i];
      /* Дня в настройке нет — значит её ещё не трогали, и это
         круглосуточно: ровно то же, что решает сервер. В полях времени
         при этом показываем 9–18, чтобы при снятии галочки «цілодобово»
         человек получил осмысленное начало, а не полночь. */
      if (!d || typeof d !== 'object') return { on: true, allDay: true, from: 540, to: 1080 };
      return {
        on: d.on !== false,
        allDay: d.allDay === true,
        from: typeof d.from === 'number' && d.from < 1440 ? d.from : 540,
        to: typeof d.to === 'number' && d.to <= 1440 && d.to > 0 && d.to < 1440 ? d.to : 1080
      };
    })
  };
}

function hhmmOf(m){
  var h = Math.floor(m / 60), mm = m % 60;
  return (h < 10 ? '0' : '') + h + ':' + (mm < 10 ? '0' : '') + mm;
}

/**
 * Рабочие часы компании.
 *
 * Стоят в профиле рядом с организацией, а не в каналах: клиент пишет в
 * компанию, а не в Telegram, и «по будням до шести» — свойство
 * компании. Здесь же объясняется, на что это влияет, иначе расписание
 * выглядит украшением, которое никто не заполнит.
 */
function whPanel(t){
  var wh = whOf(t);
  return L('<div class="pg-sec"><h3>Робочі години</h3><div class="card">') +
    L('<div class="hint" style="margin-bottom:10px">Поза цими годинами ми не турбуємо сповіщенням ') +
    L('«клієнт чекає»: воно все одно нікого не підніме, а вимикають після нього всі сповіщення разом. ') +
    L('Час відповіді в майбутніх звітах теж рахуватиметься за цими годинами.</div>') +
    L('<div class="hint" style="margin-bottom:10px">Години вказані за поясом компанії: ') +
    '<b>' + esc(wh.tz) + '</b>' + L('. Змінити його можна вище, у профілі організації.</div>') +
    '<div class="whdays">' +
    wh.days.map(function(d, i){
      return '<div class="whrow">' +
        '<label class="ntev"><input type="checkbox" data-wh-on="' + i + '"' + (d.on ? ' checked' : '') +
          '> ' + L(WH_DAYS[i]) + '</label>' +
        '<label class="ntev"><input type="checkbox" data-wh-all="' + i + '"' + (d.allDay ? ' checked' : '') +
          '> ' + L('цілодобово') + '</label>' +
        '<input type="time" data-wh-from="' + i + '" value="' + hhmmOf(d.from) + '">' +
        '<input type="time" data-wh-to="' + i + '" value="' + hhmmOf(d.to) + '">' +
      '</div>';
    }).join('') +
    '</div>' +
    L('<div class="acts"><button id="whSave">Зберегти</button>') +
    L('<button class="ghost" id="whCopy">Скопіювати понеділок на всі дні</button></div>') +
    '<div class="ok" id="whOk"></div></div></div>';
}

function whRead(){
  return {
    days: WH_DAYS.map(function(_unused, i){
      var on = document.querySelector('[data-wh-on="' + i + '"]').checked;
      var all = document.querySelector('[data-wh-all="' + i + '"]').checked;
      var from = document.querySelector('[data-wh-from="' + i + '"]').value;
      var to = document.querySelector('[data-wh-to="' + i + '"]').value;
      return { on: on, allDay: all, from: whMin(from), to: whMin(to) };
    })
  };
}

function whMin(v){
  var p = String(v || '').split(':');
  var h = Number(p[0]), m = Number(p[1] || 0);
  if (!isFinite(h) || !isFinite(m)) return 0;
  return h * 60 + m;
}

function wireWh(){
  if (el('orgTz')) el('orgTz').onchange = function(){
    var tz = this.value;
    api('/settings/work-hours', { method:'PATCH', body:{ tz: tz } })
      .then(function(r){
        if (ME && ME.tenant) ME.tenant.work_hours = r.workHours;
        toast(L('Часовий пояс збережено'));
        // Перерисовываем: подпись в расписании называет пояс, и она
        // должна называть новый, а не тот, что был при открытии.
        tabProfile();
      })
      .catch(function(e){ el('orgErr').textContent = ((e.payload||{}).detail) || L('Не вдалося зберегти') });
  };

  if (!el('whSave')) return;

  /* Поля времени гаснут, когда день выключен или круглосуточный: иначе
     человек правит числа, которые ни на что не влияют, и считает, что
     настройка не работает. */
  function paint(){
    for (var i = 0; i < 7; i++){
      var on = document.querySelector('[data-wh-on="' + i + '"]').checked;
      var all = document.querySelector('[data-wh-all="' + i + '"]').checked;
      var f = document.querySelector('[data-wh-from="' + i + '"]');
      var t = document.querySelector('[data-wh-to="' + i + '"]');
      f.disabled = t.disabled = !on || all;
      document.querySelector('[data-wh-all="' + i + '"]').disabled = !on;
    }
  }
  for (var i = 0; i < 7; i++){
    document.querySelector('[data-wh-on="' + i + '"]').onchange = paint;
    document.querySelector('[data-wh-all="' + i + '"]').onchange = paint;
  }
  paint();

  el('whCopy').onclick = function(){
    var on = document.querySelector('[data-wh-on="0"]').checked;
    var all = document.querySelector('[data-wh-all="0"]').checked;
    var from = document.querySelector('[data-wh-from="0"]').value;
    var to = document.querySelector('[data-wh-to="0"]').value;
    for (var i = 1; i < 7; i++){
      document.querySelector('[data-wh-on="' + i + '"]').checked = on;
      document.querySelector('[data-wh-all="' + i + '"]').checked = all;
      document.querySelector('[data-wh-from="' + i + '"]').value = from;
      document.querySelector('[data-wh-to="' + i + '"]').value = to;
    }
    paint();
  };

  el('whSave').onclick = function(){
    var body = whRead();
    busy(el('whSave'), true);
    api('/settings/work-hours', { method:'PATCH', body: body })
      .then(function(r){
        if (ME && ME.tenant) ME.tenant.work_hours = r.workHours;
        el('whOk').textContent = L('Збережено');
      })
      .catch(function(e){ el('whOk').textContent = ((e.payload||{}).detail) || L('Не вдалося зберегти') })
      .then(function(){ busy(el('whSave'), false) });
  };
}


/**
 * Язык интерфейса.
 *
 * Стоит в профиле, а не в общих настройках компании: язык — дело
 * человека, а не организации. Оператор в Варшаве и владелец в Киеве
 * работают в одном аккаунте и каждый читает на своём.
 */
function langRow(){
  return '<div class="prow"><div class="pk">' + L('Мова') + '</div>' +
    '<div class="pv"><div class="row2" style="max-width:280px">' +
    '<select id="langSel">' + LANGS.map(function(l){
      return '<option value="' + l.id + '"' + (l.id === LANG ? ' selected' : '') + '>' +
        esc(l.title) + '</option>';
    }).join('') + '</select></div>' +
    '<div class="hint" style="margin-top:4px">' +
    L('Вибір запамʼятовується в цьому браузері.') + '</div></div><span></span></div>';
}

/**
 * Пароль.
 *
 * Задаётся тем, кто уже вошёл, и убирается так же. «Забыли пароль»
 * здесь не нужно: код на почту и есть восстановление, и он никуда не
 * девается — пароль только второй способ, для тех, кто заходит каждое
 * утро и не хочет ждать письма.
 */
function passRow(u){
  var set = Boolean(u.password_set_at);
  return '<div class="prow" id="row-pw"><div class="pk">' + L('Пароль') + '</div>' +
    '<div class="pv" id="val-pw">' +
    (set ? L('Задано') : L('Не задано — вхід лише кодом з пошти')) +
    '</div>' +
    '<div class="pacts">' +
    '<button class="ghost mini" id="pwEdit">' + (set ? L('Змінити') : L('Задати')) + '</button>' +
    (set ? '<button class="ghost mini" id="pwOff">' + L('Прибрати') + '</button>' : '') +
    '</div></div>';
}

function wirePass(){
  el('pwEdit').onclick = function(){
    var cell = el('val-pw');
    if (cell.dataset.editing) return;
    cell.dataset.editing = '1';
    el('pwEdit').style.display = 'none';
    cell.innerHTML = '<div class="row2" style="max-width:320px">' +
      '<input id="pwNew" type="password" autocomplete="new-password" placeholder="' +
      L('новий пароль, від 8 знаків') + '"></div>' +
      '<div class="row2" style="margin-top:6px">' +
      '<button class="mini" id="pwSave">' + L('Зберегти') + '</button>' +
      '<button class="ghost mini" id="pwCancel">' + L('Скасувати') + '</button></div>';

    el('pwNew').focus();
    el('pwCancel').onclick = tabProfile;
    el('pwSave').onclick = function(){
      var value = el('pwNew').value;
      busy(el('pwSave'), true);
      api('/me/password', { method:'PUT', body:{ password: value } })
        .then(function(){ toast(L('Пароль збережено')); tabProfile() })
        .catch(function(e){
          var p = e.payload || {};
          el('pfErr').textContent =
            p.reason === 'short' ? L('Пароль коротший за 8 знаків') :
            p.reason === 'weak' ? L('Такий пароль підбирають першим — придумайте інший') :
            L('Не вдалося зберегти');
          busy(el('pwSave'), false);
        });
    };
    el('pwNew').onkeydown = function(e){
      if (e.key === 'Enter') el('pwSave').click();
      if (e.key === 'Escape') tabProfile();
    };
  };

  if (el('pwOff')) armDelete([el('pwOff')], function(){
    return api('/me/password', { method:'DELETE' }).then(function(){
      toast(L('Пароль прибрано'));
      tabProfile();
    });
  });
}

/** Строка данных: подпись, значение, при необходимости — «Изменить». */
/* ── Подписка ───────────────────────────────────────────────────────
   Оплата идёт через Paddle: он выступает продавцом перед покупателем,
   сам считает налог его страны и сам выдаёт чек. Нам остаётся открыть
   его окно и дождаться события.

   Окно открывается по номеру сделки, заведённой на сервере. Соблазн
   передать сюда цену и признак организации был — так короче, — но
   тогда их задаёт тот, кто сидит в браузере. */

var PADDLE_ON = false;
var BILL = null;
/* Год стоит первым и выбран по умолчанию: он дешевле, и человек должен
   увидеть сначала лучшую цену, а не худшую. */
var BILL_PERIOD = 'year';

/*
 * Валюта, в которой человек смотрит цены и в которой пройдёт списание.
 *
 * Помним её в браузере: это не настройка компании, а взгляд одного
 * человека на цену, и спрашивать его об этом на каждой странице
 * незачем.
 */
var BILL_CUR = (function(){
  try { return localStorage.getItem('rozmovio_cur') || '' } catch (e) { return '' }
})();

function billSetCur(cur){
  BILL_CUR = cur;
  try { localStorage.setItem('rozmovio_cur', cur) } catch (e) {}
}
/* Что выбрано к покупке: тариф и, для тарифа за пользователя, сколько
   лицензий. Выбор живёт здесь, а не в разметке: перерисовка списка не
   должна сбрасывать то, что человек уже выбрал. */
var BILL_PLAN = '';
var BILL_SEATS = 0;

/*
 * Отказ подписки словами.
 *
 * Отдельно от sErr нарочно: sErr — это не форматтер текста, а
 * перерисовка страницы сообщением об отказе. Подставленный в строку, он
 * стирал профиль целиком и оставлял на его месте «paddle_failed» — по
 * одной неудачной оплате исчезала вся страница.
 *
 * Здесь же важно другое: показать то, что ответил Paddle. Его слова
 * называют причину («price not found», «forbidden»), а наш код —
 * только то, что не получилось.
 */
function billWhy(e){
  var p = (e && e.payload) || {};
  if (p.error === 'paddle_not_configured') return L('Paddle не налаштований на сервері');
  if (p.error === 'no_price') return L('Тариф ще не заведений у Paddle');
  if (p.error === 'no_plan_price') return L('Ціну тарифу ще не задано — напишіть нам, виставимо рахунок вручну');
  if (p.error === 'no_rate') return L('Курс НБУ на сьогодні ще невідомий — спробуйте пізніше');
  if (p.error === 'individual_plan') return L('У вас індивідуальна ціна: оплата за рахунком');
  if (p.error === 'no_customer') return L('У Paddle ще немає вашого клієнта — спочатку оплата');
  if (p.why) return L('Paddle: ') + p.why;
  return (e && e.message) || L('помилка');
}

function billLoad(){
  api('/billing').then(function(d){ BILL = d; billPaint() })
    .catch(function(e){
      var b = el('bill');
      if (b) b.innerHTML = '<div class="err">' + esc(billWhy(e)) + '</div>';
    });
}

/*
 * В какой валюте показываем цену.
 *
 * Сперва та, что выбрал человек. Нет её у этого тарифа — доллар, и
 * только потом что найдётся: показать цену в валюте, которой у тарифа
 * нет, значит показать выдуманную.
 */
function billCur(prices){
  var cur = Object.keys(prices || {});
  if (!cur.length) return null;
  if (BILL_CUR && prices[BILL_CUR] !== undefined) return BILL_CUR;
  return prices.USD !== undefined ? 'USD' : cur[0];
}

function billMoney(prices){
  var one = billCur(prices);
  return one ? prices[one] + ' ' + one + L(' / місяць') : '';
}

/* Годовую цену показываем в месяцах. Сравнивать 600 с 60 человек не
   станет, а 50 с 60 сравнит сразу — и увидит, зачем платить за год. */
function billMonthOfYear(prices){
  var one = billCur(prices);
  if (!one) return '';
  return Math.round((prices[one] / 12) * 100) / 100 + ' ' + one + L(' / місяць');
}

/* Название тарифа для клиента. «custom» — слово из базы, а не имя
   тарифа: человек, которому его показали, идёт спрашивать, что это. */
function planName(p){
  return p === 'custom' ? L('Корпоративний') : p;
}

/*
 * Цена по головам словами.
 *
 * Сумма без разложения не проверяется: «90 доларів» человек сверить
 * не может, а «6 × 15» сверит сразу — и спорить будет о цене человека,
 * а не о том, откуда взялась цифра.
 */
function billSeatMath(p, seats){
  var side = BILL_PERIOD === 'year' ? p.year : p.month;
  var prices = (side && side.price) || {};
  var one = billCur(prices);
  if (!one || !seats) return '';
  // Цена приходит за одного человека, а не итогом: сколько их будет,
  // решают здесь, на этой странице.
  var each = BILL_PERIOD === 'year' ? Math.round((prices[one] / 12) * 100) / 100 : prices[one];
  return L('за користувача ') + each + ' ' + one + ' × ' + seats + L(' користувачів');
}

/* Число лицензий к отправке: не ниже границы тарифа. Из поля уйти
   можно и нажатием на кнопку, и тогда поправка по blur опаздывает. */
function billSeats(plan){
  return Math.max(billMin(plan), Number(BILL_SEATS) || 1);
}

/* Сколько лицензий тариф не продаётся меньше — берём у сервера. */
function billMin(plan){
  var p = (BILL.plans || []).filter(function(x){ return x.plan === plan })[0];
  return Math.max(1, Number(p && p.seatsMin) || 1);
}

/* Цена одного места в месяц: для тарифа за пользователя до выбора. */
function billOne(p){
  var side = BILL_PERIOD === 'year' ? p.year : p.month;
  var prices = (side && side.price) || {};
  var one = billCur(prices);
  if (!one) return '';
  var each = BILL_PERIOD === 'year' ? prices[one] / 12 : prices[one];
  return (Math.round(each * 100) / 100) + ' ' + one + L(' / місяць за користувача');
}

/* Итог по выбранному тарифу в месяц: у обычного это его цена, у тарифа
   за пользователя — цена одного, умноженная на число лицензий. */
function billTotal(p, seats){
  var side = BILL_PERIOD === 'year' ? p.year : p.month;
  var prices = (side && side.price) || {};
  var one = billCur(prices);
  if (!one) return '';
  var each = BILL_PERIOD === 'year' ? prices[one] / 12 : prices[one];
  var total = p.perSeat ? each * Math.max(1, seats) : each;
  return (Math.round(total * 100) / 100) + ' ' + one + L(' / місяць');
}

/* Оплаты берём у Paddle: своя копия однажды разойдётся с настоящей —
   после возврата или спора с банком, — и человек увидит у нас одно, а
   в выписке другое. */
var PAYS = null;

function billPays(){
  api('/billing/payments')
    .then(function(d){ PAYS = d.payments || []; billPaysPaint() })
    .catch(function(){ PAYS = []; billPaysPaint() });
}

function billPaysPaint(){
  var box = el('pays');
  if (!box) return;
  if (!PAYS || !PAYS.length){
    box.innerHTML = L('<div class="hint">Оплат ще не було.</div>');
    return;
  }
  box.innerHTML = PAYS.map(function(p){
    return '<div class="prow"><div class="pk">' + esc(fmtDate(p.at)) + '</div>' +
      '<div class="pv"><b>' + esc(p.amount) + ' ' + esc(p.currency) + '</b>' +
      (p.card ? ' · ' + esc(p.card) : '') +
      (p.invoice ? L('<div class="hint" style="margin-top:2px">Рахунок ') + esc(p.invoice) + '</div>' : '') +
      '</div>' +
      '<button class="ghost mini" data-inv="' + esc(p.id) + L('">Чек</button>') +
      '</div>';
  }).join('');

  Array.prototype.forEach.call(box.querySelectorAll('[data-inv]'), function(btn){
    btn.onclick = function(){
      busy(btn, true);
      api('/billing/payments/' + btn.dataset.inv + '/invoice')
        .then(function(d){
          busy(btn, false);
          // Ссылка подписана и живёт недолго — открываем сразу.
          if (d && d.url) window.open(d.url, '_blank', 'noopener');
        })
        .catch(function(e){ busy(btn, false); el('bErr').textContent = billWhy(e) });
    };
  });
}

/* ── Рахунок по безналу ──────────────────────────────────────────── */

/*
 * Счета организации: список, печать и «оплату здійснено».
 *
 * Держатся рядом с картой намеренно. Способа заплатить два, и выбор
 * между ними — это выбор клиента, а не двух разных разделов в разных
 * концах кабинета.
 */
var INV = null;

function invLoad(){
  api('/billing/invoices')
    .then(function(d){ INV = d; invPaint() })
    .catch(function(){ INV = { invoices: [] }; invPaint() });
}

function invState(v){
  return v.status === 'paid' ? L('оплачено')
    : v.claimed_at ? L('очікує підтвердження')
    : L('не сплачено');
}

function invPaint(){
  var box = el('invs');
  if (!box) return;
  var list = (INV && INV.invoices) || [];
  if (!list.length){
    box.innerHTML = L('<div class="dim" style="font-size:12.5px">Рахунків ще не було.</div>');
    return;
  }
  box.innerHTML = list.map(function(v){
    var cur = v.currency || 'UAH';
    var sum = cur === 'UAH' ? money2(v.amount) + L(' грн')
      : money2(v.amount) + ' ' + cur + ' (' + money2(v.amount_uah) + L(' грн)');
    return '<div class="item"><div><div class="t">' + L('Рахунок ') + esc(v.number) + ' · ' +
      esc(sum) + '</div><div class="s">' + esc(fmtDate(v.issued_on)) + ' · ' + esc(invState(v)) +
      (v.due_on && v.status !== 'paid' ? L(' · сплатити до ') + esc(fmtDate(v.due_on)) : '') +
      '</div></div><div style="flex:none;display:flex;gap:6px">' +
      '<button class="ghost mini" data-inv="' + esc(v.id) + L('">Друк</button>') +
      (v.status === 'paid' || v.claimed_at
        ? ''
        : '<button class="ghost mini" data-paid="' + esc(v.id) + L('">Оплату здійснено</button>')) +
      '</div></div>';
  }).join('');

  Array.prototype.forEach.call(box.querySelectorAll('[data-inv]'), function(btn){
    btn.onclick = function(){
      var v = list.filter(function(x){ return x.id === btn.dataset.inv })[0];
      if (!v) return;
      invoicePrint(invoiceHtml(v, INV.seller, INV.buyer, INV.dueDays), function(){
        el('bErr').textContent = L('Браузер заблокував вікно друку');
      });
    };
  });

  Array.prototype.forEach.call(box.querySelectorAll('[data-paid]'), function(btn){
    btn.onclick = function(){
      busy(btn, true);
      api('/billing/invoices/' + btn.dataset.paid + '/paid', { method:'POST' })
        .then(function(){
          toast(L('Дякуємо. Перевіримо надходження і підтвердимо.'));
          invLoad();
        })
        .catch(function(e){ busy(btn, false); el('bErr').textContent = billWhy(e) });
    };
  });
}

/* Счёт выставляется на тот же период, что выбран переключателем: иначе
   человек смотрит на годовую цену, а получает счёт на месяц. */
function invMake(btn){
  el('bErr').textContent = '';
  busy(btn, true);
  api('/billing/invoice', { method:'POST',
    body:{ plan: BILL_PLAN, period: BILL_PERIOD, seats: billSeats(BILL_PLAN) } })
    .then(function(){ busy(btn, false); invLoad() })
    .catch(function(e){ busy(btn, false); el('bErr').textContent = billWhy(e) });
}

function billPaint(){
  var box = el('bill');
  if (!box || !BILL) return;

  // Состояние подписки словами, а не кодом Paddle: past_due человек не
  // прочитает, а «оплата не пройшла» прочитает и поймёт, что делать.
  var st = BILL.status === 'active' ? L('активна')
    : BILL.status === 'trialing' ? L('пробний період')
    : BILL.status === 'past_due' ? L('оплата не пройшла — Paddle спробує ще раз')
    : BILL.status === 'paused' ? L('призупинена')
    : BILL.status === 'canceled' ? L('скасована')
    : '';

  var head = '<div class="prow"><div class="pk">' + L('Зараз') + '</div>' +
    '<div class="pv"><b>' + esc(planName(BILL.plan || 'trial')) + '</b>' +
    (BILL.paidUntil ? L(' · оплачено до ') + esc(fmtDate(BILL.paidUntil)) : '') +
    (st ? ' · ' + esc(st) : '') +
    (BILL.perSeat
      ? L('<div class="hint" style="margin-top:2px">Користувачів: ') + esc(BILL.seatsLimit) +
        L(' — оплата за кожного</div>')
      : L('<div class="hint" style="margin-top:2px">Місць у тарифі: ') + esc(BILL.seatsLimit) + '</div>') +
    '</div>' +
    (BILL.portal ? L('<button class="ghost mini" id="bPortal">Керувати підпискою</button>') : '<span></span>') +
    '</div>';

  // Переключатель периода. Годовая цена показывается в месяцах, а не
  // одной суммой за год: сравнивать 600 с 60 человек не станет, а 50 с
  // 60 сравнит сразу.
  var curs = BILL.currencies || [];
  if (curs.length && curs.indexOf(BILL_CUR) < 0) BILL_CUR = curs.indexOf('USD') >= 0 ? 'USD' : curs[0];

  var seg = '<div class="row2" style="margin:10px 0;align-items:center">' +
    '<div class="seg">' +
    '<button data-per="year"' + (BILL_PERIOD === 'year' ? ' class="on"' : '') + '>' +
      L('За рік') + '</button>' +
    '<button data-per="month"' + (BILL_PERIOD === 'month' ? ' class="on"' : '') + '>' +
      L('Щомісяця') + '</button>' +
    '</div>' +
    /* Валюта стоит рядом с периодом: это два вопроса об одной цене, и
       ответ на них человек даёт в один заход. Одна валюта в прайсе —
       переключателя нет: выбор из одного пункта не выбор. */
    (curs.length > 1
      ? '<div class="seg">' + curs.map(function(c){
          return '<button data-cur="' + esc(c) + '"' + (c === BILL_CUR ? ' class="on"' : '') +
            '>' + esc(c) + '</button>';
        }).join('') + '</div>'
      : '') +
    '</div>';

  /*
   * Список тарифов с выбором.
   *
   * Раньше здесь был один тариф — тот, на котором клиент уже сидит, — и
   * вырасти из кабинета было нельзя: чтобы перейти на корпоративный,
   * приходилось писать в поддержку. Теперь тарифы стоят рядом, выбор
   * отмечается, а у тарифа за пользователя рядом с ценой стоит поле,
   * где называют число лицензий.
   */
  if (!BILL_PLAN) BILL_PLAN = BILL.current || 'pro';
  if (!BILL_SEATS) BILL_SEATS = Math.max(1, Number(BILL.seats) || 1);
  /* Нижняя граница тарифа. Корпоративный — командный, и меньше
     пятнадцати человек не продаётся: если выбрали его, имея в кабинете
     трёх, число поднимаем сразу, а не отказываем после нажатия
     «оплатити». */
  var lo = billMin(BILL_PLAN);
  if (BILL_SEATS < lo) BILL_SEATS = lo;

  var cards = (BILL.plans || []).map(function(p){
    var side = BILL_PERIOD === 'year' ? p.year : p.month;
    side = side || {};
    var on = p.plan === BILL_PLAN;
    /* У невыбранного тарифа за пользователя показываем цену одного
       места: итог зависит от числа лицензий, а его называют после
       выбора — до него любая сумма была бы выдуманной. */
    var total = p.perSeat && !on ? billOne(p) : billTotal(p, BILL_SEATS);
    return '<div class="prow tariff' + (on ? ' on' : '') + '" data-plan="' + esc(p.plan) + '">' +
      '<div class="pk">' + esc(planName(p.plan)) +
        (p.plan === BILL.plan ? L('<div class="s">ваш тариф</div>') : '') + '</div>' +
      '<div class="pv">' + (total ? esc(total) : L('ціну ще не задано')) +
      (p.perSeat && on
        ? '<div class="hint" style="margin-top:2px">' + esc(billSeatMath(p, BILL_SEATS)) + '</div>' +
          '<div class="row2" style="margin-top:6px"><input id="bSeats" type="number" min="' +
          esc(billMin(p.plan)) + '" max="1000" value="' + esc(BILL_SEATS) +
          '" style="max-width:110px">' +
          L('<div class="hint" style="align-self:center">ліцензій</div>') + '</div>' +
          (billMin(p.plan) > 1
            ? '<div class="hint" style="margin-top:2px">' + L('мінімум ') +
              esc(billMin(p.plan)) + L(' ліцензій: тариф командний') + '</div>'
            : '')
        : p.perSeat
          ? L('<div class="hint" style="margin-top:2px">Ціна за одного користувача. Кількість — при виборі тарифу.</div>')
          : '') +
      (BILL_PERIOD === 'year' && on
        ? L('<div class="hint" style="margin-top:2px">Списання раз на рік. Два місяці у подарунок.</div>')
        : '') +
      (on && p.individual
        ? L('<div class="hint" style="margin-top:2px">Індивідуальна ціна: оплата за рахунком. Напишіть нам.</div>')
        : on && !side.priceId
          ? L('<div class="hint" style="margin-top:2px">Карткою цей тариф поки не заведений у Paddle — платіть рахунком.</div>')
          : '') +
      '</div>' +
      '<span class="pick">' + (on ? '✓' : '') + '</span>' +
      '</div>';
  }).join('');

  /* Кнопки одни на выбранный тариф, а не по кнопке в каждой строке:
     покупают один тариф, и способов оплаты у него два. */
  var chosen = (BILL.plans || []).filter(function(p){ return p.plan === BILL_PLAN })[0] || {};
  var chosenSide = (BILL_PERIOD === 'year' ? chosen.year : chosen.month) || {};
  var buttons = '<div class="row2" style="margin-top:10px">' +
    (chosenSide.priceId && !chosen.individual
      ? '<button class="mini" data-pay="' + esc(BILL_PLAN) + '">' +
        (BILL.subscribed && BILL_PLAN === BILL.plan ? L('Продовжити') : L('Оплатити карткою')) + '</button>'
      : '') +
    L('<button class="ghost mini" id="bInv">Виставити рахунок</button>') +
    '</div>';

  box.innerHTML = head + seg + cards + buttons +
    L('<div class="hint" style="margin-top:8px">Списання пройде у вибраній валюті — тій, у якій ') +
    L('ви бачите ціну вище. Карткою оплату проводить Paddle: він приймає платіж, ') +
    L('нараховує податок вашої країни і надсилає чек. Рахунок — для оплати з рахунку компанії, ') +
    L('реквізити беремо з профілю організації. Скасувати можна будь-коли — ') +
    L('доступ триває до кінця оплаченого періоду.</div>') +
    '<div class="err" id="bErr"></div>' +
    L('<div class="lbl" style="margin-top:14px">Рахунки</div>') +
    '<div id="invs" style="margin-top:8px"></div>' +
    L('<div class="lbl" style="margin-top:14px">Оплати карткою</div>') +
    '<div id="pays"></div>' +
    L('<div class="row2" style="margin-top:8px"><button class="ghost mini" id="bSync">Оновити з Paddle</button></div>');

  if (el('bPortal')) el('bPortal').onclick = function(){
    var b = el('bPortal');
    busy(b, true);
    api('/billing/portal', { method:'POST' }).then(function(d){
      busy(b, false);
      // Ссылка одноразовая и живёт недолго, поэтому открываем сразу.
      if (d && d.url) window.open(d.url, '_blank', 'noopener');
    }).catch(function(e){ busy(b, false); el('bErr').textContent = billWhy(e) });
  };

  billPaysPaint();
  if (PAYS === null) billPays();

  el('bInv').onclick = function(){ invMake(el('bInv')) };
  invPaint();
  if (INV === null) invLoad();

  /* Кнопка на случай, когда вебхук не дошёл. Она не должна была бы
     понадобиться — но оплата это то место, где «не должно было» стоит
     дорого, а лишняя кнопка не стоит ничего. */
  el('bSync').onclick = function(){
    var b = el('bSync');
    el('bErr').textContent = '';
    busy(b, true);
    api('/billing/refresh', { method:'POST' })
      .then(function(){ busy(b, false); billLoad(); billPays() })
      .catch(function(e){ busy(b, false); el('bErr').textContent = billWhy(e) });
  };

  Array.prototype.forEach.call(box.querySelectorAll('[data-per]'), function(btn){
    btn.onclick = function(){ BILL_PERIOD = btn.dataset.per; billPaint() };
  });

  Array.prototype.forEach.call(box.querySelectorAll('[data-cur]'), function(btn){
    btn.onclick = function(){ billSetCur(btn.dataset.cur); billPaint() };
  });

  /* Выбор тарифа. Перерисовываем целиком: цена, поле лицензий и кнопки
     зависят от выбора, и чинить их по частям — верный способ показать
     цену одного тарифа рядом с кнопкой другого. */
  Array.prototype.forEach.call(box.querySelectorAll('[data-plan]'), function(rowEl){
    rowEl.onclick = function(e){
      if (e.target && e.target.id === 'bSeats') return;
      BILL_PLAN = rowEl.dataset.plan;
      billPaint();
    };
  });

  if (el('bSeats')) {
    /* Пока набирают — не поправляем. Нижняя граница у корпоративного
       пятнадцать, и поправка на каждой цифре превращала бы «2» из
       «20» в «15»: набрать двадцать было бы нельзя. Поднимаем, когда
       из поля ушли, и ещё раз на сервере при оплате. */
    el('bSeats').onchange = function(){
      var lo = billMin(BILL_PLAN);
      if (BILL_SEATS < lo){ BILL_SEATS = lo; billPaint() }
    };
    el('bSeats').oninput = function(){
      var n = Math.max(1, Math.min(1000, Math.round(Number(el('bSeats').value) || 1)));
      BILL_SEATS = n;
      // Перерисовываем только цифры вокруг: полная перерисовка забрала
      // бы курсор из поля на каждой набранной цифре.
      var p = (BILL.plans || []).filter(function(x){ return x.plan === BILL_PLAN })[0];
      if (!p) return;
      var pv = el('bSeats').closest('.pv');
      if (pv && pv.firstChild) pv.firstChild.nodeValue = billTotal(p, n);
      var hint = pv && pv.querySelector('.hint');
      if (hint) hint.textContent = billSeatMath(p, n);
    };
  }

  Array.prototype.forEach.call(box.querySelectorAll('[data-pay]'), function(btn){
    btn.onclick = function(){ billPay(btn.dataset.pay, btn) };
  });
}

/**
 * Скрипт Paddle подгружается в момент нажатия, а не на каждой странице.
 *
 * Оплата случается раз в месяц, а страница открыта весь день: тянуть
 * чужой скрипт всем и всегда ради этого незачем. Второй раз не грузим —
 * окно оплаты можно открыть и закрыть сколько угодно.
 */
function paddleReady(d){
  if (PADDLE_ON && window.Paddle) return Promise.resolve();
  return new Promise(function(done, fail){
    var s = document.createElement('script');
    s.src = 'https://cdn.paddle.com/paddle/v2/paddle.js';
    s.onload = function(){
      try {
        if (d.env !== 'production') window.Paddle.Environment.set('sandbox');
        window.Paddle.Initialize({ token: d.clientToken, eventCallback: billEvent });
        PADDLE_ON = true;
        done();
      } catch (e){ fail(e) }
    };
    s.onerror = function(){ fail(new Error('paddle_script')) };
    document.head.appendChild(s);
  });
}

function billEvent(ev){
  if (!ev || ev.name !== 'checkout.completed') return;
  /* Состояние не ждём от вебхука, а спрашиваем сами. Вебхук быстрее,
     но настраивается отдельно и теряется; человек, только что
     заплативший, не должен смотреть на старый тариф и гадать. Пауза
     перед первым запросом — Paddle заводит подписку не мгновенно. */
  toast(L('Оплата пройшла. Оновлюю тариф.'));
  setTimeout(billRefresh, 2500);
  setTimeout(billRefresh, 9000);
}

function billRefresh(){
  api('/billing/refresh', { method:'POST' })
    .then(function(){ billLoad(); billPays() })
    .catch(function(){ billLoad() });
}

function billPay(plan, btn){
  var err = el('bErr');
  if (err) err.textContent = '';
  busy(btn, true);
  api('/billing/checkout', { method:'POST',
    body:{ plan: plan, period: BILL_PERIOD, seats: billSeats(plan), currency: BILL_CUR } })
    .then(function(d){
      /* Окно оплаты открывается там, где Paddle разрешил продавать.
         Домен кабинета он одобряет отдельно от витрины и может не
         одобрить вовсе, поэтому адрес называет сервер, а не мы здесь.
         Пусто — открываем на месте, как раньше. */
      /* Адрес кабинета прикладываем сами: страница оплаты живёт на
         витрине, и вернуть оттуда человека на витрину значит показать
         ему форму входа при живой сессии в соседней вкладке. */
      if (d.payUrl) {
        var gone = leave(d.payUrl +
          (d.payUrl.indexOf('?') >= 0 ? '&' : '?') + 'back=' + encodeURIComponent(location.origin));
        if (!gone) busy(btn, false);
        return null;
      }
      return paddleReady(d).then(function(){
        busy(btn, false);
        window.Paddle.Checkout.open({ transactionId: d.transactionId });
      });
    })
    .catch(function(e){
      busy(btn, false);
      if (err) err.textContent = String(e && e.message) === 'paddle_script'
        ? L('Не вдалося завантажити вікно оплати. Перевірте блокувальник реклами.')
        : billWhy(e);
    });
}

function row(label, value, id, editable, hint){
  return '<div class="prow" id="row-' + id + '">' +
    '<div class="pk">' + esc(label) + '</div>' +
    '<div class="pv" id="val-' + id + '">' + value +
      (hint ? '<div class="hint" style="margin-top:2px">' + esc(hint) + '</div>' : '') + '</div>' +
    (editable ? '<button class="ghost mini" id="edit-' + id + L('">Змінити</button>')
              : '<span></span>') +
    '</div>';
}

/** Число с подписью: четыре таких заменяют таблицу из двух колонок. */
function num(value, label){
  return '<div class="numbox"><div class="n">' + esc(value == null ? '—' : value) + '</div>' +
    '<div class="l">' + esc(label) + '</div></div>';
}

/**
 * То же число, но со сравнением с прошлым периодом.
 *
 * «Сто двадцять звернень» — это много или мало? Вопрос всегда
 * сравнительный, и пока сравнивать не с чем, человек сравнивает с тем,
 * что помнит, а помнит он неправду.
 *
 * Деление на ноль не считаем вовсе. Рост с нуля до пяти — это не
 * «+∞%», а «было пусто»; процент здесь не информация, а мусор, который
 * выглядит поломкой отчёта.
 *
 * Хорошо и плохо — разное у разных величин: больше диалогов это обычно
 * хорошо, больше времени ожидания — всегда плохо. Поэтому направление
 * задаётся снаружи, а не угадывается по знаку.
 */
function numD(value, label, now, before, lowerIsBetter){
  var badge = '';
  var a = Number(now || 0), b = Number(before || 0);
  if (b > 0 && a !== b){
    var diff = Math.round(((a - b) / b) * 100);
    if (diff !== 0){
      var up = diff > 0;
      var good = lowerIsBetter ? !up : up;
      badge = '<div class="dlt ' + (good ? 'up' : 'down') + '">' +
        (up ? '+' : '') + diff + '%</div>';
    }
  } else if (!b && a > 0){
    badge = L('<div class="dlt new">було порожньо</div>');
  }
  return '<div class="numbox"><div class="n">' + esc(value == null ? '—' : value) + '</div>' +
    '<div class="l">' + esc(label) + '</div>' + badge + '</div>';
}

/**
 * Правка на месте: строка превращается в поле с кнопками, Enter
 * сохраняет, Esc возвращает как было. Отдельная форма здесь была бы
 * длиннее самой правки.
 */
function editRow(id, value, save, errId){
  var cell = el('val-' + id), btn = el('edit-' + id);
  if (!cell || cell.dataset.editing) return;
  cell.dataset.editing = '1';
  btn.style.display = 'none';
  cell.innerHTML = '<div class="row2"><input id="in-' + id + '"></div>' +
    '<div class="row2" style="margin-top:6px">' +
    '<button class="mini" id="ok-' + id + L('">Зберегти</button>') +
    '<button class="ghost mini" id="no-' + id + L('">Скасувати</button></div>');

  var input = el('in-' + id);
  input.value = value;
  input.focus();
  input.select();

  function done(){ tabProfile() }

  el('no-' + id).onclick = done;
  el('ok-' + id).onclick = function(){
    var v = input.value.trim();
    if (!v){ el(errId).textContent = L('Порожнє значення не зберігається'); return }
    busy(el('ok-' + id), true);
    save(v).catch(function(e){
      var p = e.payload || {};
      el(errId).textContent = p.error === 'forbidden' ? (p.detail || L('Недостатньо прав'))
        : p.error === 'name_required' ? L('Порожнє значення не зберігається')
        : L('Не вдалося зберегти');
      busy(el('ok-' + id), false);
    });
  };
  input.onkeydown = function(e){
    if (e.key === 'Enter') el('ok-' + id).click();
    if (e.key === 'Escape') done();
  };
}

/* ── Каналы ──────────────────────────────────────────────────────
   Отдельная страница: слева плитки подключённых каналов, ниже —
   витрина «подключить». Настройки конкретного канала живут на своей
   странице (openChannel), а не в общем списке: там будут приветствие,
   автоответы и расписание, и в списке им места нет. */

var CH_ICON = { telegram_bot:'TG', telegram_user:'TG', instagram:'IG', messenger:'FB',
  whatsapp:'WA', whatsapp_cloud:'WA', whatsapp_user:'WA', viber_business:'VB', viber_user:'VB', rozetka:'RZ', prom:'PR',
  webchat:'WEB', custom:'API', messenger_comments:'FB', instagram_comments:'IG', email:'@' };

/*
 * Значки сетей.
 *
 * Рисуем сами, а не подключаем шрифт значков: вся страница — один файл,
 * и полтора десятка контуров дешевле любого стороннего набора, который
 * к тому же пришлось бы тянуть с чужого домена.
 *
 * Фигуры одноцветные: цвет даёт подложка, а белый силуэт на ней
 * узнаётся с десяти пикселей — именно столько занимает значок на
 * аватарке в списке. Две буквы на том же месте не читаются вовсе.
 */
var ICON_SVG = {
  telegram: '<path d="M22.1 3.6 2 11.4c-1.1.4-1.1 1.1 0 1.4l5.1 1.6 2 6.1c.2.7.5.9 1 .9.4 0 .6-.2.9-.5l2.5-2.4 5.1 3.8c.9.5 1.6.2 1.9-.9l3.4-16c.3-1.3-.5-1.9-1.6-1.4zM7.5 14.4 18.6 7.4c.5-.3.9-.1.5.2l-9.1 8.3-.4 4.1-2.1-5.6z"/>',
  whatsapp: '<path d="M12 2a9.9 9.9 0 0 0-8.4 15.2L2 22.4l5.4-1.6A9.9 9.9 0 1 0 12 2zm5.8 14.1c-.2.7-1.4 1.3-1.9 1.3-.5.1-1.1.1-1.8-.1a16 16 0 0 1-1.6-.6c-2.9-1.2-4.8-4.1-4.9-4.3-.2-.2-1.2-1.6-1.2-3s.8-2.1 1-2.4c.3-.3.6-.4.8-.4h.6c.2 0 .4-.1.7.5.2.6.8 2 .9 2.1.1.2.1.3 0 .5l-.3.5-.4.5c-.2.1-.3.3-.2.6.2.3.8 1.2 1.6 2 1.1.9 2 1.2 2.3 1.4.3.1.5.1.6-.1l.9-1c.2-.3.4-.2.6-.1.3.1 1.6.8 1.9.9.3.1.5.2.5.3.1.2.1.7-.1 1.4z"/>',
  instagram: '<rect x="3" y="3" width="18" height="18" rx="5.2" fill="none" stroke="currentColor" stroke-width="2"/>' +
    '<circle cx="12" cy="12" r="4.1" fill="none" stroke="currentColor" stroke-width="2"/>' +
    '<circle cx="17.3" cy="6.8" r="1.35"/>',
  messenger: '<path d="M12 2C6.3 2 2 6.2 2 11.7c0 3.1 1.4 5.9 3.6 7.7v3.4l3.4-1.9c.9.3 1.9.4 3 .4 5.7 0 10-4.2 10-9.6S17.7 2 12 2zm1 12.4-2.6-2.7-4.9 2.7 5.4-5.7 2.6 2.7 4.9-2.7-5.4 5.7z"/>',
  viber: '<path d="M12 2.6c-5 0-9 3.3-9 7.5 0 2.3 1.2 4.4 3.1 5.7v3.6l3.2-2.1c.9.2 1.8.3 2.7.3 5 0 9-3.3 9-7.5s-4-7.5-9-7.5z" fill="none" stroke="currentColor" stroke-width="1.9"/>' +
    '<path d="M9.8 7.4c.3-.2.6-.1.8.1l.8 1.1c.2.3.1.6-.2.8l-.5.3c.3.8.9 1.4 1.7 1.7l.3-.5c.2-.3.5-.4.8-.2l1.1.8c.3.2.3.5.1.8-.4.5-1 .9-1.6.9-2.3 0-4.2-1.9-4.2-4.2 0-.6.3-1.2.9-1.6z"/>',
  email: '<rect x="2.6" y="4.6" width="18.8" height="14.8" rx="3.2" fill="none" stroke="currentColor" stroke-width="1.9"/>' +
    '<path d="M4.2 8 12 13.1 19.8 8" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>',
  webchat: '<path d="M4.6 3.4h14.8c1.4 0 2.6 1.2 2.6 2.6v8.4c0 1.4-1.2 2.6-2.6 2.6H10l-5 3.6V17h-.4C3.2 17 2 15.8 2 14.4V6c0-1.4 1.2-2.6 2.6-2.6z"/>',
  custom: '<path d="M9.2 6.6 3.8 12l5.4 5.4M14.8 6.6 20.2 12l-5.4 5.4" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>'
};

/* Комментарии рисуются значком той же сети: это та же страница, и
   человек ищет глазами Facebook, а не отдельный знак для комментариев.
   Чем они отличаются, сказано словами в строке — значком такое не
   передать. */
var ICON_OF = { telegram_bot:'telegram', telegram_user:'telegram', telegram_business:'telegram',
  whatsapp:'whatsapp', whatsapp_cloud:'whatsapp', whatsapp_user:'whatsapp',
  instagram:'instagram', instagram_comments:'instagram',
  messenger:'messenger', messenger_comments:'messenger',
  viber_business:'viber', viber_user:'viber',
  rozetka:'rozetka', prom:'prom',
  email:'email', webchat:'webchat', custom:'custom' };

/*
 * Ожидание сканирования QR.
 *
 * Код живёт секунд двадцать, потом служба выдаёт новый, — поэтому
 * спрашиваем состояние раз в две секунды и перерисовываем. Опрос
 * прекращается сам: номер подключился, ушли со страницы или вышло
 * время. Бесконечный опрос в забытой вкладке — нагрузка без единого
 * зрителя.
 */
var GW_T = null;

function gwWatch(id){
  if (!id || !el('gwBox')) return;

  var step = function(){
    if (GW_T) clearTimeout(GW_T);
    if (!el('gwBox')) return;
    api('/settings/channels/whatsapp-user/login/' + id).then(function(st){
      var box = el('gwBox');
      if (!box) return;

      if (st.state === 'done'){
        busy(el('gwGo'), false);
        toast(L('WhatsApp підключено'));
        tabChannels();
        return;
      }
      if (st.state === 'error'){
        busy(el('gwGo'), false);
        box.innerHTML = '';
        el('gwErr').textContent = st.error || L('Не вдалося підключити');
        return;
      }

      if (st.state === 'linking'){
        box.innerHTML = L('<div class="qrwrap"><div class="empty">Код прийнято. Завершуємо вхід — тримайте WhatsApp відкритим.</div></div>');
        GW_T = setTimeout(step, 2000);
        return;
      }

      box.innerHTML = st.qrSvg
        ? '<div class="qrwrap"><div class="qr">' + st.qrSvg + '</div><ol class="steps">' +
          L('<li>Відкрийте WhatsApp на телефоні</li>') +
          L('<li><b>Налаштування → Підключені пристрої → Підключити пристрій</b></li>') +
          L('<li>Наведіть камеру на цей код</li></ol></div>') +
          L('<div class="hint">Код оновлюється кожні кілька секунд — це нормально.</div>')
        : L('<div class="qrwrap"><div class="empty">Готую QR-код...</div></div>');

      GW_T = setTimeout(step, 2000);
    }).catch(function(){
      GW_T = setTimeout(step, 4000);
    });
  };
  step();
}

/*
 * Каналы Meta работают, но подключить их пока может не каждый:
 * приложение проходит проверку, и до её конца Facebook пускает только
 * тех, у кого есть роль в нём. Сказать об этом надо до того, как
 * человек нажмёт «увійти» и получит отказ без объяснения.
 */
/* ── WhatsApp через вход в Facebook ──────────────────────────────────
   Окно Meta открывает их собственный скрипт; другого поддерживаемого
   способа нет. Грузим его только на странице каналов и только тем, у
   кого сервер умеет вход, — остальной кабинет чужого кода не видит. */
function canWaSignup(){ return !!(ME && ME.can && ME.can.waSignup) }

var WA_SIGN = null;      // что сервер сказал про приложение и конфигурацию
var WA_SDK_FAIL = false; // скрипт Facebook не загрузился
var waSession = null;    // какой номер выбран: приходит сообщением из окна

function waSdk(){
  if (!WA_SIGN || window.FB || document.getElementById('fbsdk')) return;
  window.fbAsyncInit = function(){
    window.FB.init({ appId: WA_SIGN.appId, autoLogAppEvents: false, xfbml: false,
      version: WA_SIGN.graphVersion });
  };
  var s = document.createElement('script');
  s.id = 'fbsdk';
  s.async = true;
  s.defer = true;
  s.crossOrigin = 'anonymous';
  s.src = 'https://connect.facebook.net/en_US/sdk.js';
  s.onerror = function(){ WA_SDK_FAIL = true; s.remove() };
  document.head.appendChild(s);
}

/* Сообщение принимаем только от самого Facebook. Проверка по хвосту
   строки пропустила бы и «notfacebook.com», поэтому сверяем хост
   целиком или как поддомен. */
function fromFacebook(origin){
  var o = String(origin || '');
  if (o.indexOf('https://') !== 0) return false;
  var h = o.slice(8);
  return h === 'facebook.com' || h.slice(-13) === '.facebook.com';
}

window.addEventListener('message', function(ev){
  if (!fromFacebook(ev.origin) || typeof ev.data !== 'string') return;
  var d;
  try { d = JSON.parse(ev.data) } catch(e){ return }
  if (!d || d.type !== 'WA_EMBEDDED_SIGNUP' || !d.data) return;
  if (d.data.phone_number_id || d.data.waba_id){
    waSession = {
      phoneNumberId: String(d.data.phone_number_id || ''),
      wabaId: String(d.data.waba_id || ''),
      event: String(d.event || '')
    };
  }
});

function wireWaSignup(){
  var btn = el('waFb'), err = el('waFbErr');
  /* Скрипт подгружаем заранее, а не по нажатию: окно, открытое не
     прямо из обработчика нажатия, браузер считает всплывающим и
     блокирует. */
  api('/settings/channels/whatsapp/signup')
    .then(function(r){ WA_SIGN = r; waSdk() })
    .catch(function(){});

  btn.onclick = function(){
    err.textContent = '';
    /* Внутри рамки чужого сайта окно Facebook не откроется: отправляем
       человека в кабинет в отдельной вкладке. */
    if (IN_FRAME){ leave(location.origin + '/app'); return }
    if (WA_SDK_FAIL){
      WA_SDK_FAIL = false;
      waSdk();
      err.textContent = L('Браузер не завантажив вікно Facebook. Часто його блокує розширення проти реклами: вимкніть його для цього сайту і натисніть ще раз.');
      return;
    }
    if (!WA_SIGN || !window.FB){
      waSdk();
      err.textContent = L('Вікно Facebook ще завантажується. Натисніть ще раз за кілька секунд.');
      return;
    }
    waSession = null;
    window.FB.login(function(resp){
      var code = resp && resp.authResponse && resp.authResponse.code;
      if (!code){ err.textContent = L('Вхід не завершено: Facebook не повернув дозвіл.'); return }
      /* Код живёт тридцать секунд — шлём сразу, с тем, что окно успело
         сообщить о номере. Не успело — сервер спросит у маркера сам. */
      busy(btn, true);
      api('/settings/channels/whatsapp/signup', { method:'POST', body:{
        code: code,
        phoneNumberId: waSession ? waSession.phoneNumberId : '',
        wabaId: waSession ? waSession.wabaId : '',
        event: waSession ? waSession.event : ''
      }}).then(waSigned).catch(function(e){
        err.textContent = ((e.payload||{}).detail) || L('Не вдалося підключити');
        busy(btn, false);
      });
    }, { config_id: WA_SIGN.configId, response_type: 'code', override_default_response_type: true,
         extras: { setup: {}, version: 'v4' } });
  };
}

function waSigned(r){
  var btn = el('waFb'), err = el('waFbErr');
  if (!btn || !err) return;
  if (r && r.pick){
    /* В аккаунте несколько номеров, а окно не сказало, какой выбран. */
    busy(btn, false);
    el('waFbPick').innerHTML = '<div class="sub" style="white-space:normal;margin-top:10px">' +
      L('В акаунті кілька номерів. Який підключити?') + '</div>' +
      (r.numbers || []).map(function(n){
        return '<button class="ghost mini" style="margin:6px 6px 0 0" data-wapick="' + esc(n.id) + '">' +
          esc(n.phone || n.name || n.id) + '</button>';
      }).join('');
    Array.prototype.forEach.call(el('waFbPick').querySelectorAll('[data-wapick]'), function(b){
      b.onclick = function(){
        busy(b, true);
        api('/settings/channels/whatsapp/signup/pick', { method:'POST',
          body:{ pick: r.pick, phoneNumberId: b.dataset.wapick } })
          .then(waSigned)
          .catch(function(e){
            err.textContent = ((e.payload||{}).detail) || L('Не вдалося підключити');
            busy(b, false);
          });
      };
    });
    return;
  }
  if (r && (r.registerError || r.subscribeError)){
    /* Канал заведён, но работать будет не полностью. Молчать нельзя:
       снаружи это выглядит как «подключено», а причину потом ищут
       неделю. */
    busy(btn, false);
    el('waFbPick').innerHTML = '';
    err.textContent = r.registerError
      ? L('Номер додано, але Meta не зареєструвала його в Cloud API: надсилати з нього поки не вийде.') +
        ' [' + r.registerError + ']'
      : L('Номер підключено, але акаунт WhatsApp не підписався на застосунок: вхідні не надходитимуть.') +
        ' [' + r.subscribeError + ']';
    return;
  }
  toast(L('WhatsApp підключено'));
  tabChannels();
}

/* Знаки площадок картинкой. Файлы дал владелец продукта; здесь они
   уже приведены к кругу 96 px. Картинка, а не контур: эти знаки
   цветные, и одним цветом их не нарисовать. */
var ICON_IMG = {
  rozetka: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAGAAAABgCAYAAADimHc4AAAmrklEQVR42t19eZRcV3nn7y7v1b72rm5JrdbekizZwtgWlmXHwbETg3GIiZOTkAnLcMhkBggQ1oGYzMSTGJKQSTKZhSWsNgSCMRgIXpABL9hWbNmWZUktqVvqbvVaXdurqvfevd/8cV/1IvfeLdu4zinpSF396r1v337fZXh5XwwAPwCwg4A/4yeCYd2erW1ioLxJ+GoT86mTNNYDaAKQBkOUwGxzEXJBcADkAIwyoBeCnYTNT1VaIj1nnz3RD0UzLn/gAOTBgyAAGgC9nAR4OV78AMBnEJ2IdW3cuIOVavuYq68A43vI5usoJrKUsKAyNlRSQickdERAhzjAGcAA5hGYp8EdBV7yIQo+eN4DL7hgJT/HXTpNWj/DJH9YpUIPn+zpeRaMTRL9ACAPGkboVzsDRPC3AoDu7m7bdZwrWN69GQy/qiOyW7dGmLs+ilpXFG5HBF5LCCplaR0TRBYHeHDPbNqtE6aEWIMCZjCR97gcqiHUX0XopAO71wE/54CX/edAuE8nrbt7Ptr4M7zrSW+2+3s1MUAEFNIA0NnZuZUDtwL6Vga+zeuKo3JREk53Au66qK9TEmDgUGDMJ8YUATp4L0q/GMAZSDCQZAQBAkHzog+7z5GR50uIHi7AOlEEm/COEsddusn+2qmjp47Vr4A6O3/JGTDjQTZs2LCfE/0REd0sOA9pEFBVNPSJ7ap8RZaLgs+YpxkUGXaxaZK+1DulSdM2dS3BQDYnshgxj7R12hGxQxMs/mgO8mSxCo/u1unQ3588dfJnwe9fcEawC3hdXlflDWvX7uec/ykYu5ExBq01iMhngnNe9rnz2gyGP7gVrKom7foFe+mAIZyBQhxkM83LSkeeysvkA6MIP5UDqvpe3WDffvLYyZ9N0+AL4qzZBZL6SVMjgE+A4XcDwhMRNDOfYZOSyoHB/74TXkcEzNUvnWGkgCGCQUcEAdDhZ/M8/f1hFnliHKiprzvt9p8NHJ5hmvSFcIqr9ZIAFPbutTZE7Q9xxr7MwfaSp4k8rRmBgzMOzhgYMwSQDLzow28JoborBVZTMx3sBQ+CA5/uasY8zb32CCtd2aBqm+LMHvd2hU86/yGTybDcpzc9iu8NquAZ9SuNAZMmZ922jXsbiqVvWTW8FRVlaw6lk5LrlM3J5mCuBi8pI3k2N7/pExgB5SsbwfTLFBwzBjAG5mowT3NvXZQVDzQonbbDkZ7ytQ3fy18X62p8qjCcOzvNN7wiTNCkWnZt6novL7i3wxZhZ3vcr1yaEbXNcaayNsjiYIrAJzyEj5UQ/fkoIs8VQVYQrdgcg7fvhN9og3m0ukygwBnPFi3N5ysYg45LkgMV1fjPfTL68GhNRfiHTp4989lpTlq/nBogAOiGN25NrCnFviBr+oPlS9Jy9F2dqvDmDlnbnmA6ZYNsDkgOsjlU1kZtWwLl/Y1w10YRPlYEL/lgrkZtewJuZyzwA2z1CC84KMxBYQEKCXM/gmEyvJ3tu1iQ5FUV00nJS1c1Kh2XVuxI+fpMOLFF3tDxb86Rkdq0EPslZ4AEoNa9dsuG+LPOvciErht553o/93vrmN8c5ryqwaoaTMOYFTJvpgisqsA04G6Ow7ksi9CJMkKnynA3xFDdnV45AwLCU1iAIhK87MPuKSNyOI/IswXYvQ6Yq6EyNnRUgrnzaBxnYApgHvHq7hRVtiVU9PnS7ujh0vXxna0/zvePja/EL7AVEN/v2LHh0vCQ+6/uznT70B93+X5HRPKCt7B611+KQBEBXlVo/cizUGkb5z7VDV72F/f7c10zLECSIXSshPhPRhB5egJyxDWMrfPI5nDXRZC/aQ3KVzaCV9VUvjDPtXVcQoy7fsvf9sjQU7n+aqt989nnTj1ep8lLoQESgN+5vfOq0LD3g/LVzU1DH9jkU8KSvOQDgi1eerlxehQVqO5MIfroOCqXZgBbLF2p65WIhIQ1UEXDF3qR+XIvwkcK4DUyviYwP2RzgANyzEX8Z6PgNYXKJRmwhTJtzsBqGhSVvLS/wbeHa+nokeJbkusbHp4YnTi1HE0QyyL+ts4D1qj/g8Ib1iRG/lOX4j5J5mlD/CW7cMMEvzkEigiAM6isDeYvwRFrAkkOhDiS3x9C09/1IPx80SRaEWFcJZ33BgCLg0IC0UMTAGeo7E2D1RYwf5yB+RqMg5eubFRy3ItEDhffklyf/flymCCWyCzVub3zMmvU/8HEm9vjY+/oVNxRop5ZLj+OYmAewW8Ng8J8aYaxbsYqCo3/swepb/cDkkHHpHGiNBVigrEg02bTfAVAYYnwM3m4G+Nw10UX9kGMARpginj5dQ1K5rxQ5JnCb6Y6Gx+YGJk4sxTHLJZC/LV7N20M9dd+nH9Te3b87Z2KF32xoCfRNE0eFigzMJOYLdr8KIKOSViDVbTc/gIiz+ShkxaYR6Y0XVMmrvdNuZrVNFhNBdrFAMmnoh2fYA1UUL6qcXEmlAVBhU+8fEWDsoZqkfCzhZti3S3/WhgcH1ssExYjawwA67plb4Lfd+4R57qW7UPv2Tgl+WwewpsUf9I0sZqeqves9BU4xNApB823H4U1UAHZHNrm8FvC8Doi8NrCJtKJCIABvKogxlxYZysInSpDDtcABvNzzsBLPobfvwXl/Q3gpUUGAmRITRyq7S+Oi/Ch8efUntbXnbzvyeJ5Bm9ZDGAABDjzN6XX3O3uzb5x4ONbfOaThJ6f+DouwUsK0UM5WL0OdESguieN2uYYeHkREccCNl/HJOxeB20ffha87KO6I4nK3jSqF6XhrQlDxeSUT6onYYFkM19DTHgIHSkgcf8IIk/nQTYDfELl4jSGPxIUBhcbTGgC2RzcUX77J49K0Ve6+8Rw/5tAJIOCJC3LBB0AZC/gdzV0fJw6Yu8e/NBmn8LSONzZpGNaJBJ/YATNnz6G8PMFMB8InXKQ/nY/5IgL5zUZQ/vlMCGI7+3+Klo+9TzcTXGMvXsj8m9uR2VPBipl1Ws7c799cw13Y8wkhOujCB0vQeR9cEeh8posVNo2iRpbXBmD+QSKS17dEvMSD090pyJJf6KYPxjQUC9HAwQA1bVu3euYZg8NfXybruxKCl7y2ZzRDhnJbPh/pxF/cARj7+hEeV8DKCwAIoSOldBy+wuo7Ehg5P1bwB1/6QkXM6Ys9e1+VLcn4exrABSZOF7R4svZ9SyZMeiYgBx30fAPJxE/OILhD29F8fXN4MUl5iOKoFMWJX40pJv+oYe5WXFl79HeR+q0XIoGMABou3FvJHSi8MPC76xrLFzXBFHw+ZzE1wSdtJD9Qi9iPx3D4B27UNmdAq8Gjs/V8NeEUd7XiIbPn4aOS9R2JBcO+2aJmLijUN2Vgrs5AV70wDw9LcJZQgo6WW7Q0FGB8v5G2D0lWCMuylc1LeveWFWx2vYErHM1Hn6muD/0+1s+X3py0F+qCRIAdOsobnf3ZG8cefcGn1e0mFMaNEEnJGIHR5G58ywG/3IXvNYwRN6fCvsYA6toqGYbOiKR/lY/Stc2Lz13IBiNEmxaA2eFTp0bEwLBULk0i/AzedS2xEEhAUbLKC4QWLU74Scen2iyD+XsXKn4b3NFRXyO6qbq7OzcTTH7vWO/v1aBMzFnP5YASA4x7qHhc6cx9s4N8NZGjPrK8wgjGXjBR/lAI8CA6OPj0FGx+F7vLF2t1WsjmYRQxyUmbukArzeGaOn0Z66GarDF2K3timn2vs4dnbsDE8QXwwAGziAnan9d+rVWUd2RBHMUm1f6YwLpu87C64igdG0zeN57MfHrTXVltKVyUQrRx3KrS8SFOl/1N81falBNIaiUtXgn/CL7wcBLipUONKF6aVaKQe8z9VmOhRggAKhN2bYbdUfsVybe2GLi/bmIRACFOORAFbGfj2Li1g5z07N9LiJMWSBgRnVHEnafY0LSC8GEOrGZKbxRVELHJCgqQRabmxHMONMVd3+JwBSJ8d9ao1jCurZr7brfCLRAzMcAwjduEVC4rXBDK/ktYWC+Hi2ZMkDi/mH4bWFUdqbAKtMIGoSZFOYIHS0i/FwBZHMwn+C1R8AqCmLCBS0l+11A0utSq2MSOi4BDVgDFYQP5xF9bBzhpycgR92AEXx288dWyaRVFGrbkyhf2UC86N8G+iQ/36jJ8wttG9/96E1qffySwjUNipeVmNdJBl8SfWQcxetbjEMletEoSfb/nkbix0NgPmHit9qRe+s6qKT5ap73gaYQ4NGKTQzZHDoswQseor8YR+TJCYSPlyBHasZhayNyOipR3ZlE7nfXwm8Nr152PrtJExM3tKjYI+N7O9f9842nge9OL11PZ4AGB5ivPlC6polUQwh8wps7SiEj2faJMkTBQ+WS9MzsMciGU/cMIvWv/VBNIZBPSN0ziPL+RvhNtikPVBSIMTCi5UUzmgDJoeMScqiK+N0DiP1sDPYZB1AA2QwUdOMm6zeuRuyhUdg9JQx9svvCtEEncxYFd1MczmVZiv5w8APg+C70VGLGp4edm5vaL9Ot4SsL+7PE5rP9dfNjc0SeycNvDsFvCc98CMbAqxrOxWnUNsVN3d8yTi50vASyxWTysqwHD6osOi7Bqgrpr59B20eeRearZ2ANVaHiEiptQQfNmckpjMAs6qwNq7+K9L/0G+bQhZvPZZ4W+V9pJMStKzvXdV4WlKvF+RoAOPTOyuuz8Nsjmuc9vqBaEhA6VkRtY8wQ15lpfkgweJ0x6KQEBqtAyDCOl3wwTWDKNEqWHGsH5oYkQ/zgKNLfPAvrTMU0XSwGVtUQlWnaWM94w6Y3DU2Ab5Kv0LN5yHEXOiqXLwwLJmcate0JXduelKEnxt4B4LHpdp8BUB3d3Vk9Xry5dEUG8LRY7IXluRqcvZlZnagcqiJ+cBR2TxkU5pO9YYoI46w1QDE5d2N8rnQ/ISGHa8h+qRexh8bAFEGHOVTSgrc2Am9tFH5TyDhhIvC8B/uUg8izeYgJz+QeQR4hHAWe96AS1uwR3KqEwQTiTBT3ZWEfyt3ccXn3h84+emQcAJMHAHEQ8MODuev9belsdVtc8apewPzUY10fvOwbR+bTTP9gczT+00lEnpyAytiBFJpkzG2PQI65AAdU0gIW8+D1Ql/KQvSRcTT8Uw/svgq8jgiqu5JwLs2iui0BlbVNZRNsZhVUE6yhKtJ3nUX8J6OGCWpmlRQXcOaI1TSrXJxS1BxuiJwqXAfgzgOAkAcBMjrAbqnsTpFOWMRz3oIlAhIMouwDehoRz3sQ4sw8aP2/PQ2/MYTaljjiPx01djopF054gpYjhTgyX+pD9su98FrCGH9bJ8r7G+CujU4W6ZirwWqzM9TP2hh532bokEDyR+egQwI6LKBjcuF+8EqdsafhN4eo2p2g6H3OLWC4s5lAHIDquqQrRVGx39mVZHC1WGybhldNgY/C5zkxMrbdbwx6u9yUK7ijUL6yAaophNDRIrz2iEnO5nt4TUFNhtDy588jfecZ5G5di4FP70Lu99bBawuDl33jV+p95GA8/fw3czWYozDxO2vhrYmAO75p2qQk4NOFn8gjCOfiFCOJq7uu7Up9E1AcAPipymW6JdJQ64xo7hJbfCNiStJn+5lzWdYQt6YhxlzUtsSRv2kN+ISH0Ikyat3Jhfu9UQmR99D2p89AFHz0/91ujL+9EyplgRc8M9PDF1kJ5QzM01BpC85rMuBlhVp3AhQSy4uC9BKYZsYeWXVzXCMTztIR/9KpMNTDVV5XDCpra/iLn04mi02q14tKxhUz6pF763qoBhula5ow8sEtUGkLdq8DMe6iclFq7pJv0HK0zjpoue0InH0NGLhjF7x1UfC8N1m9XLLUBp/31oShIwLO3gyYv8SJbJrqyjF/kcCRAErlt4a1tz4GUVFXmyjINB0vr26KAXwJ3kiRiWAAU88RbGY2GzAm/+Y1KPx6qzFTrumkRR8bh98Sgrc+ClaZpSkTJHH26TKyX+jF+Ns64bw2CzHhBaOGbOU2WROqO5NwN8XAKouv+zNF0CEOCkvEfzwE61zN1MAW08IkAoU4q3VFYT8xehkYwDdduilJYdHtrosAHvGlPIBKSlOMG66CBJtVjZmjAA6wSjCmWFWIPzSK0jVNs9eAgjDVPusg8aMhjL27C5VL0hDj7oxx8pUygJcUSq9vNvNEizE/QfFOJS2InIfGz55A8x3H4beEgmssWnB5tSsGsnh317VdKUln3M06JpvdlhCYr9nS4nELfksYoRNllK9umv0mOJts/+mEhfj9w2CuRumqxhePIJIxa2LcQ/ipPCZuXQuVkOAFf+VSP908lhX8BhuVS9ILj0HW7z0qwHxC8t5zSP3LWcjhGrw1YVR3JhffwDe9Y+atCYMiskUdV10SFbWDOiJCpS3NFPEl2UIOVHYlEXt4DHM26qfnDRWFzJ1nkH9TG3TSONEZv8MBXtOwzjgoH2iCDpuBq1Uj/jTTWL0oZTprc4XA9QJfiINsgfCzBWTuPIPw4QJ01Iw4ul0x+E0hsOrifQjzCX6DpSltC6u/0s0Fqa3BlDAtaaoxaDE6l2Uhh2oIHSsZOz+bQ1IElbaQ+WIvVMJC8YbWORreDLzsw90chw7x+Zm6gsopCdOIn5X49ZK2YNBJC3Kkhsa/70Hrbc8j/FzRlFWkiaaqu1OLN2H1AMD4N1IZG8xXW7jWfIPKWMFEGi2x9abgrYuicnEa6a+dMRI1vWUYdMBUk43kvecQPziCkfdtmhvuRgSVskCSLW02dLklbHbevxVNZufM8ZH5Wh/aPvocEv82BLLYVPbsE1RCmv7HUkfpNYFsAZWxALAuDo52P2ktrw3BTD8g9/vrYPeUkPlSL1RDCDoqTW0+LqEzNlLfGkD2f5/C8Ae3GCBeVc0N8iGsbGhruU0cDjPW6GqkvtOPto88h/TXz5iJiaQ1JVCcgbkKblfMNJWWAypkxPyMBQBrJWNo1HGx/AZ0UF4Y/vBWtP75UVi9Doq/3gaVkLAGK0j8cAj2GQfD/3UbKhelwYve6tr01WjiRCREzkXyvkEkf3QOVp8DCglD+ECLz7fjlT1pUIgbUOFSnyeYRQJDoyTOEjos6hWh5UUVjo/qzhQG/moXsl/qRdPfHgdxgCRHZW8aI+/bbDLXVwLxAx9VxwrI4Spi3xtE4oERWGcckD034aePRVb3pJfno4yGMx2TIIaEJIYwWWxlas+N8/TaIzj3ye2QY66ZAcpY0AlpJpUd/+Uj/nQ8cJA82qfLiB8cRexnYyaPCS1A+Hopw1Go7kzAXRcJsvjlZeLa4gBjYclAclUijXqxq0bGB8SNbeV5b2pq7aUmetCIoRAHWRy85CP6i3HEHxpF5Kk8eNEDhRdB+BmZsEZlbwZkC7Cat7xSdjBRDUZSAqBFD0ZNe6hZOV8f91MEprB6metSJZ0z0wu2JZirYfU6iD2eQ/TRcdi9jkmslkj4yXA6aaFycXpVkJwEQILgLyrkI4CkwVnxmgbqBbjZmMFeYilHsIgjxEHSgMHNKEoB0SfGETpWAi/7xuFGp4XKS+mABb7O2ZEx0c9KEP31HUcET4JQmUQP0nxFJIHQ8RLsE2U4+7LwG+ypMXCPXjSDv+pA69k3n6Duv3jJR+hYCeEjBYSfziN0smwybcFmSvtKGi8acC7PmjyliuUPEwSRFAhVCaAgSj7AQGBzXDLIHnnRR+M/9sC7Z8AAIvakUdsch99og0Km/8p8mirR1h92qQ6eZk4vQ07u/jG5hzLrDqx+B3ZPCaFjJYROlGCdq4JVlPlsSEAnrOVJ+2ym1dPwm2xU9qSMBViB9AMgXvIZgLwE0Qgvqfmz4ACAoBpsqAYbYsJD/IERxB8cgUpbcDuicDfG4G6IwmuPQGVtqLicRD3OkF4EwLlpGkOT/gMzJhmYIrNbougbaNFwFdaZCqxeB9ZABXLUBXfUZG+CLA6anjStVpuRMfCaQnl3Gn5TaPHwpflaYyUfIBqRINYvcy6gQHNylZmIxm+woRIScsyFTkiTRVYUws8VEDlsoJ46IqCSFlTWgsra5ndSJhzVUWlWBkhuytcwZW0oAg/wY7w8tfNNjrsQEx7EhAde9E0LtO5kpSG4jsuZDL5Akw0kGJzLs6uzJ0WDxIQHAGckBO8ROQ/MVQujxJMS7toIrMHq1FylYKAoBzExKXky55pxQHWeb+AA1c3K+ZqhzcaUKakNPi+Y+Q4xBT2ddL4zPo8L11CvKnidUVS7k0YIVgrJdRXkuAcGdkKSxZ4XORci7zOVsuYugmkCCY5adxKxR8fn3URCkgEWm0quZ5Q5zp88ZjNN0fmfJ5oZYr7Ur6CPXL48a4CHRW/5DAj2I4miz/iEC7LYMUkx6wgKridHapZqsAneHE2Z4EaqO1NGEucjxiQ4k5Y0vPSKfPmmQutc3hBYCbayUrhkJEdqnE24LiX5EV7eFz/Fq3owdLZqNgwuAI5z10VQ2xgzafhLnd2+DNLPKwrVPWm4a5dZejiPAyQZWQNV8KoadLY3n+JDXz1chq+fCZ0oY/oy0/nyAefyBjNJ8Gp/BeF36arG1ZySo3CPA+bpZwa//6TDQQCz2KOh0w542ad5pZox8KqC89oM/MYQ4OuXb/cu8BKMEyq4m2Ko7kqa1ihfBTBgVVHoZBla8IcRzKxBRcRPxFkH1tkKN6PaCyQkLSE4l2XNTbFXKQeCXkfpQBN0RK48vCWALA5roMLlGQcUEg9NDmZVdjcfYkV3MPJ8iZPFaMGkzCWUrm1e2Bn/khPfawvDuSI7E3a1kglpi1HkaIkjX+t3r1xzCAD4LYAY/N6TDhh+HH1qgpgiNf+qFoP6qG2MwXlt1mSirzZnbEwFylc2wm8IBUDwVbmyij5VIKZx/9lvPlq5BRD8m8GlVVT8i32sxGRfhc1rhupaoAiFX281oIdXmxYEoWf56iZT9Vyx9Jtxfau/wkPPF5iOym8AwDcBNrle2DmQeQD5Wn/88ZygENPzEjXIDmtb42bf2qtJC+pl530Npuu1Gpt8iUBhrmNP5jnGq/3la9I/qWtEHTYph75yuMw4uyv+aA68rPSC7UNmtlwVbjIN+AsC78HL0zPWMYnidS3BNkW2WmhJHX9kHIzY14e+crgcoJNoxnZwagx/Xp4s+ZFDE0JHBC1GC9z1MTNoVfZ/+bVAmEUg5SuyQbKpVi5UmqDDgiJP54U8VlBuNvKF6TSfzgDec7TnOfL0D1L3jzAAajHz9txRKLyhFe76aDAj+UvMAEXQEYHiDa2rOxjGoVP3jzJU9b19PSeOTN+4y2fINAGqwfp06HAekacmOEUWCDMZAKWhkhYmfmdtADViv7y2v+yjvC+L2ub40jZmzTcFFxEIHymw8KEcdNq+Iwhu2GyrChQAfvrE6Yeopu5Lf2+I02KO8gh2rZX3NaB0VdMrZ/CKYSZcScwCWxLTkDWKzNzqG9YEeGe2Wn0Elb5niKPk3nfq9KmfTj9XYbZdEQwEeI3ik5F/zyH62Fiwb4EWA78xmK2W8CoUrVawir7uh3wCq2lwx+DHeMEDL573Lpg3AGP7r25ErSu2OqZUGwBL5NAEIo+Pw8vanzhf+vEioHawzaPvWN/DG5va72z41uCtlT1pH5zJxezI8Zts5P5wPZrvOAay5YUvMdeJrQyxDdTIALJ1QkKlLNONS1nQMYOIDA4CmmqM+4TEg8NQNkf+jWtWb28EZ4Cv/YZvDkjy1J29g/2zri6Ts9dMwfy2+EesFwo3pu8ZjOZ+ey3xgsfmNS0Bbrj8ukYUni8i+Z0B6JS1+i3CuqQrMtN2AVCktjlu+tLB0KzfYEPHzZAwiVkGw4JwM/pEDpk7z2DsnRvgt4XNINlKTajpHlLq7kFuPZcv+WutD2Nk9ulbNt/Cvg1r175PWPKv+z+13ffWR+WCNRGasr0tnzqK8NGCqRetBhOYQWNy1/SOdUyiui2BymsyqO5IwmsNgyJ8atrZp6AlOnMg4PwhsjUfOAxwhoFP75p/NGcppickIIeqfsfHnpdw3D850X/mb+Za3MfnAaCKU31v+ywK3iNNn+uVUFotqJpsClQ9+scb4WfsoHGzCuqsCKLgQSUk8je349yf78Dwx7ahcGObGZTSZBr3Jd+sza8j9+saI6a9YUbRk/eeg91TxtjbO6fQMqtxEgcn1fj5Xonx6sMnzr7ts9MOAcJiGUAACOw2rTvsP7AP58uZu/qZjkta8CaDQpa3JozR/7xxyrOw5ZsbXvJBIYGJ316Lwf+xE+Nv64TbGTVOtuhNraWfjhdmc4sWRQTsU2Wkv9qH4o2tZnP6aiSSZo8Fpb89gPDjuZJqT/wh2G16vg26YqER0ty53GiiLTMQe654c609otzNMc6qC7Qjg91rXmcMKm0h9siYcX5LTd8VgVcUSvsbMPqeTShf1WgGxBw1ddYMWwZWWDI0f+Y4eFVh+MPbDIpzpaCQYIlI5IkJv+n/nJZ+RPzH0y+ceGA+6V/M8m4CIPO5/KF0MtmceKZ4mbMn6ammkFiwJ8xNR6nWnQQkQ/TxXLDAdXElAVZV0BGJsXd1YeJ31xnEfNmf2pbIluscLaS+M4DUdwYw8sEtqG2Jr3zURBMoKmANVr22O05Y2vH/8VR/319Mniq1iJPu5r1tAOLkO7reQ/na/a2f6bH4hOdTeBHrJrkZZ5z4rXZMvKVjChXJsGA05bVHcO5T3Sj9ajN42ZwxQ2IFh7wFm9bDRwpo+Nxp5N/cjvLrGlc+5VbfG13y/dbPnLDYSPXBk1/reg9o7m25y1lfz3CwVycuXn+PfTL/hsixcktpX9anEOeTq+Dn3RhFqLwmA+4TIk9NmN0McxG/aBZxD31sG/zmYAxQrPB0PSKQxSEcH61/dgR+UxgjH9gSDBawFS0RJ4uDafLb/uq4lEfyR7zLstfnP/aLChYZU4kljBTxfN9wxd7a8P1Ij3NT5KTTUN6XVWQtwAQ2ubYLzqUZgDFED00ECdE0pDxnYI6P2rYEhj+6DToqVwcjXD/AweZo/stjsHsdDN3WDZWxVwaDDYgPkGq944QMPzne622KX9f34JFzC9n95Z6gQQBE6dxELryj/QfRo4U3hY+X0+XLsz5FBGfuPA/DzB/M06jsTUOlbEQfzxnHJ/nk2QJ+SxjDH99u9sDVVon4IOi4hcb/dRLx+4cx9IltZsSwvILrKzIbwHzyW+84LiNP5M6W18SvO3vohZ75FnWvxhkyBEAUB0ZHo1ub7okcK/1G9Eip0bk45auMzed1zGxycxRqO1Nwu2IIP5WHKHggW4BsgZE/2QxvrdknujrEB3TCQvaLvUjfdQYj79+C8oFgK/oKiK9jAqLg+21/eVyG/z3XU25P/NrAMy8cWyrxl3uKEgEQhXO5scjOlm+HTpT2Jw4V1la3xH2/I8JZVc1vV5mJcNwNMVQuzZjTLF4oofKaNPJv6TD4gnoGy1ZgHiQDRQWynzuNzFf7MPrHm1B4Q9vyq7X1nRFJCfuU46+5/bi0jhefrHRFrh84dOzUcoi/koPcjCb0j+fFb6z9euRIuTvxcK7bTwld254g5hObdxFfsPBPp2yU9zea7bsPjiD6yDjcDVH4HdHJWdRJ8ABb2h4f7hGa/uYEkt8dxOh7NqNw05rlD9bWEZYJqeMHR3Xr35yUfKRyd+7y2E1DDxwfXS7xV3qSHgHgzpGR2rhTuCsTS/L4I7mrRc5jlYtSvo5JPrmMic1zHBSAyiVpVHanEXm2gMxX+mD3VeC3huG3hc2q4/rcv55uXtjM8XYKsL8xifCRIlo+9TxCR0sY/uhWlF7fsjziT1/MpMjP/vMZ0fDlM5yU+m89Q2ffVTk65q70PMnVqNrXE3+9YdOGN8ic94/elkTHyB+sVZU9KcYr2jjo+dQ+OIqKOEPs4TGkv3EWdp+Dys4kSr/agspFSaisbQiop5mogJEkzf/bfQ6S3x1E8t5zqG5PYPS/bIK7Pro8m69MlENRrsPPFKjxi2eEdTTf76etPzrdc/q7mHk62SviQGcJwF+3f1ub/UL5r5nNby38WjNyv7nGV1lb8LIyR5XPcwJHHcLPPELkyRySPxwKFn4z1LriqG01AGnVYAdoRwZR9GCddhB9MofI03moYP9/fZf1kh16fVNKTJDIeSr97QGZ+tEQqKa+4W6Nv7fvp0cHDwDy4DKOLXwpTtQW9Wb+hs4Nt8i8+xeqI7op98Y2FK9p9CkiBK8oBn+es17qjAjWXVoDVYSfziPy1ATs0w5E3ptsvICMWSKbw+2Mory/EeXXNUBlbDOlEcCZFo0vluZkbVZVKvGTUZn57jnwM+WTfsL6yOne098IZH3Z9v6lOtJ80iRlr9+UzDxdez/36D3e5kRq4oYWlK/I+johOKsGpmkurHF9p4NtjhsEM21Dng8wY44PRoCKCqjGkFnYGiyFgr/IBKv+HRYHhTnxslKxR8Zl+odDsF4o5rXF/m58h/WZ3H0n86tlcvASQqonJaXz4u3rrYHie6HxNn9DPFm4phGlyzPKb40AmjivaQZ/DmZMh0DV7b1gk1gzpoPmi0/zo/hnAXbrsCAIpuVQBbGHcyJ5cAyip1hgwBfdtujf9h0+dur8Z7kQ0ooL3Sqv33zX3q51oq/2dtL4A2oKr3cuSaP02gyq2+JKp21AE2euZi9aBXl+OHs+/Gk2pp0Pe6ojK21O4EzzCY/CLxRl/LGc2RsxVOkDx5e8NfHP9T79wunpW+VXW+pfjqUCvD5FBABNt3THEz8v3Cgc/VYdFlfp9misuj2Byo4Eqpti2m8KaQoLBhCDD8YUscnTr2kePNk0BCYZZCVBgMAYsZoiOVzjoZ4yjz5XRPhIEaK/XGVV/SBF5FfHd7feM/7DXxSmEZ6wOqDUVwQDpjOCTx58zID1F23ttAacG5irryeb7aOM3ei3ReB2RuF2ROCuCcNvsKCSUuuIIIOa55Ow10nZ1ASmNOATuKOYKCoux11Yg1WE+iqwex3IgQpYzh2Frx+D5PeiOfyjE0dO9NSvEUQ3+qUg/MvFgPNN05SUMaDjsu5s6Ex5N3PcSxmx1xLHFgqJdRQRKUpYZgVaVBjAt8WmTl5VFJygao4iZEUfvOSBVfw8d6mfFB0lsCcoKn5RbY8+NfDE0bFpRqWunRfU1LzSGDBDKw4cOMAPHjxIMxwdA6A/yTfu/Eo7cn4Hq6kNTOt2ItbKtE4TQwzEzF58BpcRKsR5jjE6pwQ/C4v3sazV1/P3HYP4lYP+eaStf+dLKu2zvf4/CZvTVSsuQaUAAAAASUVORK5CYII=',
  prom: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAGAAAABgCAYAAADimHc4AAALCklEQVR42u1dS48cSRH+Iqp7vLax12hZXivtaU8IreDGlf/ChR/Eb+DAmRPc4MLjzPMCEixrey38nvFMV3wcMjIzMqvslZBqhkKZ0sjdXdXZVfFFRkZ8EVEWksQYNzZ0iGAAMAAYYwAwABhjADAAGGMAMAAYYwAwABhjADAAGGMAMAAYYwAwABhjADAAGGMA8H87DltM+stfP8eTJ+e4uHgNAWGe9p8EgCXcxc8lzF8TmP08BWD1jPTPDEChkPQSAJQQszJXmhvlff95/YwQAMI0O/0c8Ws0pANK4PJixtc/uofv//CbuP+1s30A8Jvf/g3/fHSJ81cvMJ8uoHoASAACIQFaErbLViUJhCZQAlRCMmoAJjIJSwRKgmQCgoCAaRkz/YQIgJlV3CSEBqGU3ycIgSQwaOX7woqKEBAYjnIHH3z7PXzyvQf7AeD84goPHz7E6eIcp9M5Jj0WYYMzBFo0DjC/WfEbNxCE0q2jCx/iAvLviwMKEGJB632lSFk8CUxhmkAMoMA/8/kBgAJBBjdNPdsV7hzfxzydwYz7MUF37h7x3hnx7MVrTDqDs4UbZTUOvvYJAS1pM908kIJsu5Ls6KaEAKWcBwuaT0KQV5r/VgYOPodrN81f56vx1QT/GVXBdDRcnl5jOh5xOEz7AeB0mmFXAsgBp5NhkgmkNSZdSBfcVAwxM0jIr12cloTp8iymJ1uMtJASMOU3ItAZ+MXxOPx8/8dOBhXBQQ7AbPW7ewBAzFUyayRZb9jNQhGmBe3MCg6WDbLswWUFlZOq2L4EnDifNJOuHPffUuRlFU7cCwAalcrvul/mEjRxzQwkM8yq4UF4QtQ5gGa+Mn8QtMTjZJgrzNfP7/tLMkiyLwCgExTZHrt2dcKXYAZ6zZbolawJHz1Qa8Jvv4/+9wI4FcwArqTrV24bLG0DgDHZ/Gx3ZV3z36aJxUwJoNYdb7Q9rgC2ggxKLAvN71bWYn4/aNKthL0AkGKk4Oa5jQ4bcOMmomodTJL9dV89HywCzHuL1E1VfInVACyuLHdVhaCJ/8ZbzE+/SjWAJ7KnPcBAE/etgxZG7YwCEGCaWOKCSTR9N++skOTHB5BEqpuaQPFz0AZdjfmesr8voFnxC9aEXz0nB9p2BEASlNRASrLFZePxZUAmOcNxug3QIBqEEaiF4sNnCsI1NLhC5TwJvn/jADBtqDOucOJFCvigwVuLAV1eqWm+dkP5nzdBCqVBEqvSboRBu5JyH3D/3i18/PH70Emr5sIAi9ufFSVeN8mZkrASoC3GTBzPFI//9QxPPptxdXlyJ3QlJCgTBJO3pz2gRJyFYmhdUQGh0wETbuM73/0GfvTjH0BlAkSgIos4KcdBugZm8Xe1Co7S+KjZmpydKX718z/jFz/9A54+fo4ZrxMd2LuqeRfP5sl25AWZVRMjC+1hMEGJVDu7NeH+g8S3qP43trY39O8exyMhIhBRD8KkidB910nX7iuKe8oHTACUUjWTIejqeBmQgCWBJC3dZrNjYUsF4NFd5bkj8mJsQGemdpgPAAGbLTGeFPfg2GmZeaQbQJH8J5tcVGI0BZMGk1gY1y5OQLp2zeZHdrQCFDNUspeSXbkaAWf6WZwCLhooW+paMjkp4XOWchRm5XoqZcHmM25qgDbchMU1R/qLL6RbZR4huNYhMiX3U5ZUR+9VVVO5oxVgnq1auIuG7o3hJgbJ5Clwxb234FjNrEHLrtjQovltcqQJcoSBlLvmFYBACJYsJANrmmOUZCYV22Fw2OoGI/0QhdxTysD1LwQJES+DIkhkVyVxUcpghvYCAOOGGli4lolUz9PehCli8caU1U+InlpNkNqmC/SwVRxQWMhG21u+Ped3r30XDhEuO+8nekMq1SNScE+RsNfrmLOPUm1sTaZY0sAbqA7TTJcjlcRE56yPA6p3JDurjJO6oZUImJH6FcSteo1U2M4AGejlFGRkXNtVWkgJ7rE0kc6ALTJZ2RuSstSvfZhUB6EBvV2l+S+XvuwKAI3J9rcydtZwMdfqBUWTs+YHZArCuL/iXPU7U3SuXUdJrwdo14hAqJaRlfQk4w1tZIc2WgEGWlIeLR7HUvjVBN2AGQreTVQGYc0ve3qoRM37WQFeWTyFpPyydESbfeLaQ+FSktVVTsQgzQuJZXd0tCfKKW+pCyo5XOJGogBLPI80NT9sa4rAxOj6Id0TAGKaqpgNy7qg4upZrUu8AfsjaMsSm4S8m0VSStX0zlaALYqmyM7PlhgJ4EZMkFhXQdGsUoFoqhHV/bUoWWAdbUHM1YQMWq6d10kFsc0FsCvokrgP7DIQ+xKBmtWAzW4oDpCVLJy1ZTOy2ya9UFVWimGbcJJdldz17cYM+1GtgmAbrbOlrXeXlG+4oCbZkUtV1MkuD0W9QYMb6wMAnOY59Rt4IkZX96hQQ7yhp3zY1NXLxbNN8BMaMVwIyimxAUaobnOvDKxm7veSXADMtfL3RKcouVlR1nb5AMt+vjWdMU0ELHOysTLheEugAujxsLElSjMfbksqBvZGwJiSbOqCGmXYWWmihFey6AcgYAqFYpY3+OKzl/jj7x4lYk6nUFjbFXEJgsDC/LHFqfbmNaXt5gzo4Rbw+V8f4835OYyzX5Zh0SUjqWov57cFO6uOxowmE7ZshBCYGYhz/P0vj/Czn/weoKSiXtGmyToKV0IyJUnahWdai2pzhbQXhZKEzF6UNRFP//0cz56+gPGUMl2d5kuTkuRmDXrbFufWaAegvsMuGy5evsHnr75IDau00NCdbl7RdlaqJDdWQvVj7Q2ITR8exc610VgpOPEK83zpVMRbQkHvydinF4TatdK0JXWbXHo/YbYZl9OzprMxURXVxMA71/P7/IgD8Rok9c8UUvuKUUsdKSx5XRrqd7FMRebrF2DTDXhDALzglpULatuB2iJYALB56nrEtAvoCFCLoDSsqv4z7VjN5rNCN/SR8JKxLZvwhoztYUuuvenv6joXFw1xjFUsNR5Qaz0QrnQ4xk8luLeMBSa5j7gL/tpgDE3Mom7uYrfOTlaAeFVZWgnRe1l0I/atpp23xIYsWxG8tN33S1YT635+B17fAA6v5KDtsDRxmgExc61ZcUNXG+KWwm94eLZtrG15+bINtraadt7XSo/yWgO4MAWFuYRlZ43a3UMwJDwmYKWhut8XBOwLldftNdqm7b6Ju/YKc9F89+7u+9zVI64E21Ekh63YaBFB7viNhETu780uZPBDak0mkyejYS+Q4J3Xd7WdqD4Vhe250ZMqPcrSghePh4LiHEtsF4ZtBEB6sssMYIZM9Gf8BNYxC2sKUa6ifcSMZU2seWZk91JD70HcXzRov9SHgnjna3oYlLBbVctAzJtnoQeCp8uUmFHZDwAvnl/g8gVxNt3G6fQGBzmW9GPxjmI2KpoBy6skxA9WC6VqG2sofTe2TeCsmhy9mhLIhZrh/GSVvNrUysywiyvcme7i9PyE0+WOHlXwwYe3MX/yLbx69QKn+RKTHMLzgXLVnO+OFIjRaeH02DLROXFFVm2almYhCTZcSmIn9waL+uJzE6elLbZ/lI7TJSCgKX9NTBDOqZrD97Iz3sK9j25DjrJRcmiD/0nvH396iZdPL3E1X0HUZW1VKJPwrQVn2qcLw7M9dCWz1fiNWCn6WtDkVgHgei5I6U/xEoFdzrj74A4+/PSrOPvKtA8AxhjPDR0AjDEAGACMMQAYAIwxABgAjDEAGACMMQAYAIwxABgAjDEAGACMMQAYAIwxABgAjAH8BxjtRoQ4vozaAAAAAElFTkSuQmCC',
  viber: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAGAAAABgCAYAAADimHc4AAAW0ElEQVR42u2dd5Bdd3XHP79bXtn3dt/2qpW0RWWtLlu2LFvIlowMlpEJocTgIfQAnkz+YAIMxAmGZCaUgWSYEAgDBFMGAwMEbAPuIFmWgi3ZWmlXslbaIml7fb3d+8sft+yqbHtbJOL9zUhv9+199757vud3+jlXPPQX/y1ZWtdsKUskWAJgCYCltQTAEgBLawmAJQCW1uIv7br9ZgKE9R9iwnsTfrtsSfdFur9KpFwCYGbEFgJh01aaYJomhmFiGiamKZGmQ0w5TmTn48J5tdBSFIFQFFTVerV+ty8krfPI6wSZawaAEBZRpAQja5JNZzGyBiDQPSq+gIe8fC95IR+BAh/+oAdfwIPHp6PpCoqqIASYhsTImmRSWVKJDMlYmng0RTycIh5OkoylSSUyZDMmIFFUBU1TUXUFRRUu4NcKEG2xOV0RAglkUlkyKQNFFeQX+SlfU0Z1QwmVdcWU1YQIlQUJFHjRvbl9RSklyViGeCRJeCjOcE+Y/vNj9HeNMHBxjLHBGLFwGgFoHhXdo1kMschgaItGeEXByBrE42kUVaG8tpDGzdWs2lpDzapSCorzJiemKSfI9Ut+uFxpuGpCCIE/6MEf9FBSVUDd+kr3yEwqy1BPmAuvDdLR0kdnSx9D3WEy6Swen47uVRcNCLHQwThFFRhZk2QsTbDQT9Mty9l8RwN1G6rQPeolOtQ05bhMn6CEc11yoiK271Iotq6YsDKpLBdeG+Tki520HOlk8MIYmq7i8WsTdM+fGQCOQkxEUgRCPm7au5rt9zRRUl3gHjOR4JcTZUGXrYSlxFXazkrG0jQfbOfQr1u40DaI16+jaYr7Xf8sAFAUQTZjkEkbbLmzkbse2EqpTXjTlIgJAF0XywGEcTCyGYMjT5zi2Z+8QnQ0gT/oxTTM618HKKpCMpYmv8jPuz56Kxt21lmENyRCuZTbriufQwiLHySYUqLpKrfdt46mW5bzq/94gdYjXQQKfPO+E5T5Jn48kmTZqlI++pV72bCzzrLhpURRxeKKmTkZDMJlmuLKfD7whTex6+0biUWS885A2nwTf9WWGt770Bvx5umYhomi/vlGOxRVIE0JAu79yHY8Xo2nfnSUQMiHacjrZwcoiiAZS7OiqYL3/qNNfFMuOPGl4yHbu4wF0JNCsUwy05Ds/eubuOWeJuJjKdeJu+YACGEprPwiP+/5zG68fpv402xVKaUbZjANi4i5EMf9Zyt16ZxvHm1HIaxrSVNy38d2ULOqlFQia4NzzQEQZFIGb31wB4VlQUxjauJLaRFJCIGiWnEaRRXuDc6G+8+fHqDjZB8Xzwwy0hchk7KI4ugbZ3fMFwgS0L0q+z92K1cEpK6FDlAUQSKaZv3tK1m3Y6VF/Cm2pjSlxTVCMNQdpuVwJz3tw/jyPGy+s4Hla8un3T3ONZ7/+XF+9fUXCBT6UFQFj08jGPJRtqyQ+o1VrLlpGaU1IXe3ub7JHO/XNCV16yvZuLOeY8+1kZfvnZM+mBMAppRoHpU992+ZEC6emvjR0QRP/eBlXvnDOeLhpMv5hx9vZf/HbmX7vqapgbTfDoZ8lC8vxJSSRDhFeCjO2ECMi21DNB9sJxDy07i5iu333kDDxirXB5kvK2bn2zZw4mA75hxdA3VX01s/l7PijWdYs62WnW/bgJzi5qS0iH+xbZDvfPZ3nPrTBXSPitfvQfeoePw6QgiOHzhHQUketWvKbL9BXN3DBmoaS7n13iY27Wrghu0rWL62nIKSAAhIJ7Ikokl62kdoPtBOX+cI1fUlBAp8rvibi8iVUhIqCXCuudcKW3jUnMVRzgAIRZBJZnnjAzdSWVeMNLkqwSwzTjDSF+Hbn/4tkeG4SwgnHOAQRfeqnDzUQU1jKeW1hZbXLMSkukTVFPxBL0UV+dSuKWPdrSvYumcVjZuqCRT4iEdSREcTdLcNceJgB4GQj+rGUlskjecfZm992fefznLyUAcen5ZzvCg3AAQYWUkg5OOeD92Mx6e73uRkXPOzrx2g61Q/eQVejKzJ5DkCQeuRLtbtWEkwNDnHOlHPZCzNYPeYC6CmqxRV5LP6xmVs2lVPflEew70RRvoitBzuIpXIsObGZVckc3LxnP1BL0efbUMaMuewSk4ACEWQTmSo31jFLW9ea4kYISaV+73twzzxnf91TdQpv5BmhTIuvDbI1j2Ntli7jFvtUxiGyXf/4Xc8+YOXaT7QTvOBdi6cGcTMSgrLgviDXlbcUMGG2+tIxNL0doxw7ngPowMx1t26HGRuEVfnXv1BD61Huhjpj+YshnICQFEU0okM2+5eQ936ynHrZhIAmg+2c+JQBx6/Pq19LiV4vDp9XaMIIWjcUnN1gAWYWZMjT5xiuDdCbCzJYHeY86cHOHGog5bDXQgBVfUl+INe1u1YiS/gof1EL52tfcTDSZq2r7DEXA6K2TG3u88N03GyN2cxlLMIMg3JHe/YRElVAXISE09Ka7e0HO7kXHMPHp8+IwdJSonHp3OuuYc122oJlQYuFUXC2gWKprDpDfWs2lrD8rXlBEM+DEOSiKUZ649y6k/n6Wjpo3Z1GcFCv62o8zjz8kU6Wvrw5unUra+cUtdMxSiOVXfyUOciAmB7m16/zu77N+MLeCa1sR3rp+NkL2df7Z4xAI6V5WSutu5pvFLH2D9qHpWSqgKWry1nw+11bL6jgZqGUkxDMjoQo69rhJMvdlLTUEJxVQE1DaUAnDveQ8fJPuo3VFFckZ+TdSSEFXY/9mwbiqIsjicssDJcBaUBN404+Re33i+uLLCPmTmLmKbEF/Bw5thFTr90ASHEVR2eiYBK0zIMNu2q530P7+WBz+6hpqGU8FCMR77wNOeaewDYff9mVt+4jGQszW++dZhMKuvuqtkwIkBheXA8VyAWYQcoiiCdylK7powtuxsnVcATrQWPT+PlZ9pmHRYQQpBNGxhZk41vqL8CbOfaQz1hfvqVP3DosRbOvtKNpqmULQtRtizE+tvr6DrVz8CFMc4d72H9bXX4g14qVhRx/EA7Q91hgoV+VjRVzEofOMpb01WOPttGbCyJqqqLEAuy5X9RedC1iadzWkqqC6hbV0EqkZmVJyoBVVcZ6YtMiExeao874uTw462cfaWbl558je9//il+9tU/kkpk7CDhHkqqCxjsDvP4t48gpeXIrduxElNKDv2mhWQsbXnfchai2PZF8ov81u4UixKMs/ZqqDQwRYXClUS6+U1rLHExiy+pqgrJeJplq8ouySFPjNcDbNrVwINf28+e+7dQu6YMBBx+opWffOk5smmDUGmAu969FU23HL0zRy8gpfWd/AEPgxfHOH6g/arXmM5YAMgvysM0zJxcASWXBKoQgny3jERMn9SQsGZbLdX1JaQT2RkpO0UVREbi1K4uY8+7t1hWxyQf8/g0NuysY9+Hb+HjX93P7ndtxh/wcPxAO889+qoNUj2VK4tJp7IceeIUQsCKpnKqG0owsibH/3juqrts2i0K5Bf5Z81cOQPgmF+BkG8m9HeVo6arbN/XRCY9fRxdKIJEJM2mXQ185F/3UVCSN20008ormHh8GnvfeyM37l2Nqiq8+HgLw70RdK/G2ptrEQg6W/sY6Y+iqAqNW2oQiqD77BDDvREr7Dxje9I6LlDoY8bEmPMOkJZo8Dvm50yzShK27G6kvLbIituLqbNr2/c18cBn9xAI+WxlO71xoKiKm4O+4+2bCBb6iQzHOfPyBQAaN1Xj8WtER5NcbBsEoH59JV6fRiyc5PzpgWn12tVWXtA7I3E8TztAomoKHr8+q2SGKS3f4fa3riOVyCCuZjfbdnVReZB9H77FLdaajX2u2NmxooogZbUhshmTkYEYABUri8gvyiOTyjLSG7HfKyZYnEc2bdDbMZyDPgRvwOMy2aLsAEVVxqvaZkgbxbaIbtq7muqGEtLJzBWEVQRkUgZV9cW2Z5lb/N5RpJUrioiNJQiVWiIsv9BPcWU+pmGSTmSsvEKhj+IK672RvujsJIkY10HCrnld+B2AlSxRdXXWzCIl6F6Nu96zlUzasEvGL5WoVqAvm6tIvURX3PXAjXz8q/u56Y2rXa/cH/SSjGcwjPEsWWl1AaYpScbSOUVINV3NObSt5LDjrHxuDpyp2NmvjTvrWLutlkQ0fUnmS0qJ7lHp6RgmPBRHIHJKrjvEyC/ys/mOBnTveJymcXMVZctClrlqr6KKoOVpu+mt2d2bqio5c0tOImg+8qv7Pngzule7NLwgQdUVIsNxjj3bZsedmFNxrnN+h2F27F/HQz95D023LHdLDXWvRiaddXferO9MLGZVhLgyBjPbXIJpSirrirnznZuIR5I2B42brF6/zouPtZCIpu0mDplzJcPVcsu6R7P9Cutvy5vKKasJsaKpPKd7m0vlhZIL9zs2d84XtUtG7njHJurWV5GIpVwOldKKcA71hHn+p6+45SXMczGuU+sDsKKpgs/88H7e/MGbZ++MgZ3hk4sUDRUCaZp2yw8511+CJW7+8u92ont1SymK8WSHP9/LgV+eoKOlz7Xvmcf6zyuSQD4959NlUlkrT7xYhVlGVlohXHIGflwUrSxi/0e3k5ywCybqmJ9+5Q9ERxOuAs/Fb5mubFEIckuq259JxjOYchF3gJE1SNl2tJxroZMh2Xb3Gna8ZR3R0SSqprhy1ePTGOoJ84N/foZ0IuOCNhvCW92XVujYNCcHIjebwjpZIpICU+Z0EiUXxWYa0rroPBW/SlPylo9uZ/XWGmLhcaVsGhJ/0Ev7iR6+909PEg8nbdDMaYnvEH6kL8rgxTGMrGntMME86hSL4NHRBG5zAQtdGWfby5GRxIRGLDHnmktNV3n3p3fzzU8+xlB32C5vt5R9Xr6Pc8d7+NYnH+ddf38H1Q0lbiPF5f6IQ/zB7jC//s9DdLX2IyWEygJs3d3Ibfetc83fOVc42x8PD8VzNstnnRETdq62prGUhk3VbnR0rgW+0pR483RWbV3G8YPtJGNpNI/qNlV7fDrh4RivPHcW3atSu7bM0gtyvInOIqrCSF+E//rU45w/PYBme+zR0QStR87z2svnqVxZTFFFEKeJL3efxiqXeeHXLYwOxKzogFxoAARk0waF5UHW37Zy0oqIXEAwTUkw5KNhUxXNB9pJJTKXgKDpKqZpcvJQB+eO91JQkkdpdcgVN4oiMAyTRz7/ND3twwRDflfcqJqKL09ndDBmOXkS6jZUuted9T3YIj+TyvKHnx0nnczklJjPoSzF4laPV+Omu9fMa8uOk3gPlQZo2FTFiRc6ScUzaB7NtWSEIvD6dQa7wxx7/iydLX3uDurtGOF/vvEiZ493kxe8smrZAdGpvjt/aoC6DVXusWJW6VILtOHeCAd+2ZwzHXIqSxFCkMkY3Lin0S01ma/+L2Er2VBZkNVbl9F6pIvYWAKPd7ykxXHWNE2lv2uU5hfaOfpsG0efPsNQTwRfnmdyRWu/7cvz0Nc5QvPBdipWFlFaE5pVaYrjSXec7OPlp1/D482tLijnhEx0NEF/18iEhmjmtdnPNCRV9cV85Iv3ULmymGh43ER125OkxBvwkBf0oigCj0/Hm6fPyMoxDBN/vpdYOMn3Hvo9B391YnZNIvZNnz894BYgL1qHjFAERsag42Q/c3YGpsgJm4akpKqAj3xxHzdsX05kOOEmXCYC4fgGUs6uI8Y0TKsj3qfzy6+/wOHHW2cMgpNQ6mrtQ9XUnONVSq6DMFRN5eyr3TnFTmbbpZiX7+V9n9vL7vs3k4imMbLGvDXJOcT253t55sfHxptGpiCokyId7Y/S0z5sz5ZYTABMie7VuHBmkKHu8CwT2Tk4aravcc8Hb7YaAfM8xCMpd2TNnEGQElUVJKKp8ayYnL7U5syxi0RHE5eIxkVr0lM1hXg4SfPB9pwS2bOeLWSHEja+oZ4Hv7qfppuXExtLuLb/XJdpSjx+D/l2BcZUvqWTyTtxsMO6trwGXZLSlOg+jWPPtZHN2OnFBZ7u4sSOiqvyef/n7+Ztf3s7Hp/mio1cRaGiKqTiGRo2VlFQnDelNSRNiUDQ1znCueaeGfU8LAwA0vIFes4N03yg3XVoWIzudTvQdutbbuDBf7uPLbsbScUzVunjLEciWLEtE92rsfuvNs8s/CbgyBOtJOPpOesiZW6y07LHn3v0VbfWZzGGTTmerzPL4f5P3ckHvnA3K9aWEw+nyKSybu/xTM4TG0uy70M3U1VfPGmzicv9tvN19Jk2fAEPcx1ZkHOTnhvN82gM94atKrPN1UjTXDCraFIFLaG0JsRNe1dTWh1iqCfMcE/ESvLr6hUlI1aqUsHMmsQjKd70vm3c8Y5N07axStMSg7/+5mG6Wvvx+vU5M9ycAXBE0bnmHlauq6SkqsAqVF0sEMR4V7xQBFX1xdy0dzUl1QWEB+MM9UbIZgxU1Rn0J6wummgKb56Htz54G2+Yps3W8RkUVaH1SBe//d6f8Ae98xLWnpeBTUIIslmDvKCXv/nSPkprQtdsUspELjZNSeuRLv70u9N0neojHkkjBASL8li7rZZd79jo1gTNhPjDPWG+8YnHSMZSqJoyL+J23iZmKYoglcxQVJHP+x++m7JlNgiKck0mY11O1LHBGH2dI6iaQmVdMYEC34y65x3ij/ZH+e5Dv2fgwuicLZ8FG1nmgBAs9PPOT+xi1ZaaeR8RkAsQV5tJN9n7VwOws7WPR7/8PMN9UXx2omi+1px1wOVWka6rpOIZXnmujUzaoHZ1mVtHanWRCMQiYuHqCHdirmVHXh5TGo8l4Y6/sWL9r/KLfz9IIpq2ON+Q1/fMONPuBZBInvnxUU4e6mDn2zaw5c4GdwjrtdgR4irAS4k7ytghulCtJMvxA+0c+EUzF9sG8Qe96Jo278Rf8LmhiqqQTmbIpq2K5213r2HLnY3jzR0s4lREZ+b0FPND+8+PcuKFDl59/iw97cPu7NCFIPyiDW51ZkSnk9ao4qKKILfdt44d+9fNuqr4krISMZmbKi/J104l8pKxtBtSaDvWzfkzAyQiKXSv5iZYFnp67oKPLpZSIg2rHtPj04mNJXn820dYu62WihVFU3qel488mJnYuvKYbMYgHk4xNhRjqDtMb8cIPe1D9HeNMjYYI5PKomoqHp9GwM4jL0ZYZVGHd1tAWPphNja0oy+kKTn7arfb2+X1aeg+zU2GGBmrWCwRTROPpIiNJYmOJoiMJIiOJIiFEyRjGauMUNpT1HXVZQwnmbMQw1mvq/H1UjrcJWc2EEO1Bj398usvcP61Adf7dKrdnA58Z+7QRJFh7RprTL2qKmi6gu7xurWITlBPGvJ19vwAOf1AbMcBeu3oRX70L8+QSqTxBz2XKdarzRASlxwgJyjhcZkuX8dP0BCXJrUn53yFtmMXeeThpwA5o8ijhOuKuNflQ3yEM7pSTi12Olv7eOQLTwN2QZYhl56iNN+64KoKVxX0do7wyMNPYWRNuxpOLj3GaqF1gBMOHh2I8f3PPUk8mkb3/v8m/jUDQF6mA5wW0kQ0xSMPP8lIb2RB4i5LAEzQwg79nddsxuCH//IMF84MLtjDEpYAuIoOcOpKf/61A5x+6QKBkA/jdUL8a6gDxod4q5rCsz95hZeePE1+kX/SmaJLAMzzMrIGQhEcP9DOk4+8RCD0+iP+tVPCUpIX9HL6pQs8+uXn7TyBXHqY52IRX/dqPPbtI3S19lslIopy3Tzb8XUjgtpe7QbBnEq7lwCYw/LaA59ez8S/tmao+fom/NITtZcAWFpLACwBsLSWAFgCYAmApXUN1/8BdMpdqTECHmYAAAAASUVORK5CYII='
};

function chIcon(type){
  var img = ICON_IMG[ICON_OF[type] || ''];
  if (img) return '<img class="chimg" src="' + img + '" alt="" draggable="false">';
  var g = ICON_SVG[ICON_OF[type] || ''] || ICON_SVG.custom;
  return '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">' + g + '</svg>';
}

/* Значок сети поверх аватарки. Подложка красится теми же правилами,
   что и плитка канала: одна сеть — один цвет во всём продукте. */
function chBadge(type){
  return '<span class="chico sm ' + esc(type || 'custom') + '" title="' +
    esc(CH[type] || type || '') + '">' + chIcon(type) + '</span>';
}

/* Аватар клиента. Кружок красится цветом сети, из которой человек
   пишет, а значок сети стоит в углу белой точкой: по списку сразу
   видно, где Instagram, а где Viber, не читая подписей. Цвет задаёт
   стиль по data-ch, поэтому у фото он просто остаётся под картинкой. */
function chAvatar(type, contactId, name, size){
  return '<div class="avwrap' + (size ? ' ' + size : '') + '" data-ch="' + esc(type || 'custom') + '">' +
    '<div class="av"' + (contactId ? ' data-av="' + esc(contactId) + '"' : '') + '>' +
      esc(initials(name)) + '</div>' +
    chBadge(type) + '</div>';
}

/* Тот же значок для строки подписи: там он стоит рядом с названием
   сети и работает как точка цвета, а не как метка на аватарке. */
function chMark(type){
  return '<span class="chico xs ' + esc(type || 'custom') + '">' + chIcon(type) + '</span>';
}

/* Ключи своего канала. Показываются при подключении и потом на странице
   канала: это наши собственные секреты, а не чужой платформы, и прятать
   их от владельца значит заставлять пересоздавать канал при потере. */
function cuKeys(d){
  var box = document.createElement('div');
  box.className = 'cuwrap';
  box.innerHTML =
    '<div class="cubox">' +
    L('<h3>Власний канал підключено</h3>') +
    L('<div class="sub" style="white-space:normal">Ці три рядки потрібні вашому боту. ') +
    L('Ключ і секрет можна подивитися пізніше на сторінці каналу.</div>') +
    L('<div class="lbl" style="margin-top:12px">Куди бот надсилає вхідні</div>') +
    '<pre class="snip">' + esc(d.inUrl || (location.origin + '/channels/custom/messages')) + '</pre>' +
    L('<div class="lbl">Ключ каналу (заголовок Authorization: Bearer)</div>') +
    '<pre class="snip">' + esc(d.key) + '</pre>' +
    L('<div class="lbl">Секрет підпису наших вихідних (заголовок x-rozmovio-signature)</div>') +
    '<pre class="snip">' + esc(d.secret) + '</pre>' +
    L('<div class="acts"><button id="cuClose">Готово</button>') +
    L('<a class="ghost mini" href="/docs" target="_blank" rel="noopener">Документація</a></div>') +
    '</div>';
  document.body.appendChild(box);
  el('cuClose').onclick = function(){ box.remove() };
}

function chPill(c){
  return c.status === 'active' ? L('<span class="pill ok">працює</span>')
    : c.status === 'degraded' ? L('<span class="pill crit">потрібно перепідключити</span>')
    : L('<span class="pill warn">вимкнений</span>');
}

function chSub(c){
  var bits = [CH[c.type] || c.type];
  if (c.meta && c.meta.username) bits.push('@' + c.meta.username);
  if (c.meta && c.meta.phone) bits.push(c.meta.phone);
  return bits.join(' · ');
}

function tabChannels(){
  api('/channels').then(function(d){
    CHANNELS = d.channels || [];
    fillChannelFilter();

    /* Состояние канала одной строкой: точка, слово и сколько в нём
       разговоров. Отдельная пилюля «працює» и отдельный счётчик
       диалогов занимали две строки, чтобы сказать одно. */
    var tiles = CHANNELS.map(function(c){
      var on = c.status === 'active';
      var bad = c.status === 'degraded' || !!c.last_error;
      var word = bad ? (c.last_error ? errLabel(c.last_error) : '') || L('Потрібно перепідключити')
        : on ? L('Працює') : L('Вимкнено');
      var talks = Number(c.conversations || 0);
      /* Вторая строка — факт, а не состояние подключения: когда в
         канале последний раз что-то происходило. Канал может числиться
         рабочим и молчать неделю, и узнать об этом надо здесь. */
      var fact = !on && !bad ? L('повідомлення не надходять')
        : c.last_activity_at ? L('активність ') + agoText(c.last_activity_at)
        : L('повідомлень ще не було');
      return '<div class="chcard' + (bad ? ' bd' : on ? '' : ' off') + '"' +
        (talks ? ' title="' + talks + L(' діал.') + '"' : '') + '>' +
        '<div class="top"><div class="chico ' + esc(c.type) + '">' + chIcon(c.type) + '</div>' +
        '<div style="flex:1 1 0;min-width:0"><div class="nm">' + esc(c.display_name) + '</div>' +
        '<div class="sub">' + esc(chSub(c)) + '</div></div>' +
        '<input type="checkbox" class="sw" role="switch" data-toggle="' + c.id + '" data-to="' +
          (on ? 'disconnected' : 'active') + '"' + (on ? ' checked' : '') +
          ' aria-label="' + (on ? L('Вимкнути канал') : L('Увімкнути канал')) + '"></div>' +
        '<div class="foot"><span class="d' + (bad ? ' bad' : on ? ' ok' : '') + '"></span>' +
          '<div class="g"><b>' + esc(word) + '</b><span>' + esc(fact) + '</span></div>' +
        /* На здоровом канале настройка — тихая шестерёнка: кнопка со
           словом нужна там, где от человека ждут действия. */
        '<button class="go' + (bad ? '' : ' ic') + '" data-open2="' + c.id + '" title="' +
          L('Налаштувати') + '" aria-label="' + L('Налаштувати') + '">' +
          (bad ? L('Налаштувати') : icon('gear')) + '</button></div></div>';
    }).join('');

    /* Сводка. Отвечает на вопрос, ради которого сюда заходят: всё ли
       на месте. «Потребують уваги» пишем, только когда есть о чём: ноль
       рядом с надписью читается как найденная проблема. */
    var live = CHANNELS.filter(function(c){ return c.status === 'active' && !c.last_error }).length;
    var sick = CHANNELS.filter(function(c){ return c.status === 'degraded' || c.last_error }).length;
    var summary = CHANNELS.length
      ? '<div class="chsum"><b>' + CHANNELS.length + L(' підключено</b>') +
        '<span class="sep">·</span><span class="ok">' + live + L(' працюють</span>') +
        (sick ? '<span class="sep">·</span><span class="bad">' + sick + L(' потребують уваги</span>') : '') +
        '</div>'
      : '';

    var connect =
      '<div class="tile"><div class="t1"><div class="chico telegram_bot">' + chIcon('telegram_bot') + '</div>' +
      L('<div><div class="ttl">Telegram-бот</div><div class="sub">Окремий бот для підтримки</div></div></div>') +
      L('<div class="sub" style="white-space:normal">Токен видає <b>@BotFather</b>: /newbot для нового бота ') +
      L('або /token для наявного.</div>') +
      '<div class="row2"><input id="btok" type="password" placeholder="123456789:AAF..." autocomplete="off">' +
      L('<button id="badd">Підключити</button></div>') +
      '<label class="row" style="gap:7px;margin-top:8px;font-size:12px;color:var(--t2);cursor:pointer">' +
      L('<input type="checkbox" id="bown" style="width:auto"> у мене свій бот зі своїм кодом</label>') +
      L('<div class="hint" id="bownHint" style="display:none">Ми не будемо торкатися його вебхука. ') +
      L('Ваш код продовжить отримувати оновлення і надсилатиме нам копію — адресу і секрет ') +
      L('покажемо після підключення.</div>') +
      '<div class="err" id="berr"></div><div class="ok" id="bok"></div>' +
      '<div id="bfwd" style="display:none;margin-top:10px"></div></div>' +

      /* Почта предлагается, только когда она целая.
         Поддомен письма принимает, а взять существующий ящик клиента
         нечем: площадка, на которой мы стоим, закрывает исходящие
         почтовые порты. Половина почты — это не почта: человек заводит
         канал, ждёт писем на свой рабочий адрес и не понимает, почему
         их нет. Карточка вернётся вместе с чтением ящика по IMAP или
         POP3, а не раньше. Уже заведённые каналы остаются на месте:
         выключить их значило бы потерять переписку, которая в них
         есть. */
      (canEmailChannel()
        ? '<div class="tile"><div class="t1"><div class="chico email">' + chIcon('email') + '</div>' +
          L('<div><div class="ttl">Пошта</div><div class="sub">Піддомен для звернень</div></div></div>') +
          L('<div class="sub" style="white-space:normal;margin-top:8px">Заведіть піддомен для звернень — help.firma.com. ') +
          L('Основний домен не підійде: у нього один запис MX, і переказавши його нам, ') +
          L('ви залишите без пошти співробітників.</div>') +
          '<div class="row2" style="margin-top:8px">' +
          L('<input id="mlLoc" placeholder="support" style="max-width:120px">') +
          L('<input id="mlDom" placeholder="help.firma.com">') +
          L('<button id="mlAdd">Підключити</button></div>') +
          '<div class="err" id="mlcErr"></div></div>'
        : '') +

      '<div class="tile" id="metaCard"><div class="t1"><div class="chico instagram">' + chIcon('instagram') + '</div>' +
      L('<div><div class="ttl">Instagram і Messenger</div><div class="sub">Через сторінку Facebook</div></div></div>') +
      '<div id="metaBody">' +
      L('<div class="sub" style="white-space:normal">Увійдіть під акаунтом, який керує ') +
      L('сторінкою. Instagram має бути професійним акаунтом і привʼязаний до цієї сторінки.</div>') +
      L('<div class="acts"><button id="metaGo">Увійти через Facebook</button></div>') +
      '<div class="err" id="metaErr"></div></div></div>' +

      '<div class="tile"><div class="t1"><div class="chico telegram_user">' + chIcon('telegram_user') + '</div>' +
      L('<div><div class="ttl">Telegram за номером</div><div class="sub">Особистий або робочий акаунт</div></div></div>') +
      L('<div class="sub" style="white-space:normal">Клієнти пишуть на ваш номер як завжди, листування зʼявляється тут, ') +
      L('відповіді йдуть від вашого імені.</div>') +
      L('<div class="row2"><input id="uname" placeholder="Назва, наприклад: Продажі" autocomplete="off">') +
      L('<button id="uqr">Показати QR-код</button></div><div id="uqrbox"></div></div>') +

      '<div class="tile"><div class="t1"><div class="chico viber_business">' + chIcon('viber_business') + '</div>' +
      L('<div><div class="ttl">Viber для бізнесу</div><div class="sub">Імʼя відправника замість номера</div></div></div>') +
      L('<div class="sub" style="white-space:normal">Клієнти пишуть у Viber на назву вашої компанії, ') +
      L('листування зʼявляється тут. Підключення — через офіційного партнера <b>TurboSMS</b>.</div>') +
      L('<div class="hint">Ключ API і погоджене імʼя відправника — у кабінеті партнера, розділ Viber. ') +
      L('Відповідати можна добу після повідомлення клієнта: далі Viber закриває сесію.</div>') +
      '<div class="row2"><input id="vbToken" type="password" placeholder="API key" autocomplete="off">' +
      L('<input id="vbSender" placeholder="Імʼя відправника"></div>') +
      L('<div class="acts"><button id="vbGo">Підключити</button></div>') +
      '<div class="err" id="vbErr"></div></div>' +

      '<div class="tile"><div class="t1"><div class="chico prom">' + chIcon('prom') + '</div>' +
      L('<div><div class="ttl">Prom.ua</div><div class="sub">Чат із покупцями</div></div></div>') +
      L('<div class="sub" style="white-space:normal">Повідомлення покупців із чату Prom.ua зʼявляються тут, ') +
      L('відповідь іде в той самий чат. Нові повідомлення приходять із затримкою до хвилини.</div>') +
      L('<div class="hint">Токен: кабінет Prom.ua → Налаштування → Управління API-токенами. ') +
      L('Дайте токену доступ до чату — без цього Prom.ua відмовить.</div>') +
      '<div class="row2">' + L('<input id="prToken" type="password" placeholder="API-токен" autocomplete="new-password"></div>') +
      L('<div class="acts"><button id="prGo">Підключити</button></div>') +
      '<div class="err" id="prErr"></div></div>' +

      '<div class="tile"><div class="t1"><div class="chico rozetka">' + chIcon('rozetka') + '</div>' +
      L('<div><div class="ttl">Rozetka</div><div class="sub">Чати покупців маркетплейсу</div></div></div>') +
      L('<div class="sub" style="white-space:normal">Питання про замовлення й товари з кабінету продавця ') +
      L('зʼявляються тут, відповідь іде покупцеві в Rozetka. Нові повідомлення приходять із затримкою до хвилини.</div>') +
      L('<div class="hint">У Rozetka немає ключа API — потрібні логін і пароль менеджера магазину. ') +
      L('Радимо створити окремого менеджера з правом лише на листування: тоді доступ можна відкликати, не змінюючи свій пароль.</div>') +
      '<div class="row2">' + L('<input id="rzUser" placeholder="Логін менеджера" autocomplete="off">') +
      L('<input id="rzPass" type="password" placeholder="Пароль" autocomplete="new-password"></div>') +
      L('<div class="acts"><button id="rzGo">Підключити</button></div>') +
      '<div class="err" id="rzErr"></div></div>' +

      '<div class="tile"><div class="t1"><div class="chico webchat">' + chIcon('webchat') + '</div>' +
      L('<div><div class="ttl">Чат на сайті</div><div class="sub">Кнопка на ваших сторінках</div></div></div>') +
      L('<div class="sub" style="white-space:normal">Створюється за секунду: ми даємо один рядок коду, ') +
      L('ви вставляєте його на сайт. Переписка живе на нашому домені, тож чужі скрипти її не бачать.</div>') +
      L('<div class="acts"><button id="wcGo">Створити віджет</button></div>') +
      '<div class="err" id="wcErr"></div></div>' +

      '<div class="tile"><div class="t1"><div class="chico whatsapp">' + chIcon('whatsapp') + '</div>' +
      L('<div><div class="ttl">WhatsApp Business</div><div class="sub">Номер компанії через Cloud API</div></div></div>') +
      /* Плашки «закритий тест» здесь больше нет: разрешения WhatsApp
         Meta одобрила, и подключить номер может любой клиент.

         Главный путь — вход через Facebook: человек выбирает номер в
         окне Meta, а маркер, подписку и регистрацию мы делаем сами.
         Маркер руками остаётся под спойлером — для тех, у кого номер
         уже заведён через системного пользователя. Пока сервер входа
         не умеет, плитка выглядит как раньше. */
      (canWaSignup()
        ? '<div class="sub" style="white-space:normal">' +
            L('Увійдіть через Facebook і виберіть номер у вікні Meta. Доступ, підписку на повідомлення і реєстрацію номера ми налаштуємо самі.') +
          '</div>' +
          '<div class="acts"><button id="waFb">' + L('Увійти через Facebook') + '</button></div>' +
          '<div class="err" id="waFbErr"></div><div id="waFbPick"></div>' +
          '<details class="wamanual"><summary>' + L('Підключити вручну маркером') + '</summary>'
        : '') +
      L('<div class="sub" style="white-space:normal">Потрібні токен і <b>Phone number ID</b> з кабінету ') +
      L('Meta for Developers: розділ WhatsApp → API Setup. Там же вкажіть адресу вебхука ') +
      L('(вона у розділі «Інтеграції»).</div>') +
      '<div class="row2"><input id="waTok" type="password" placeholder="EAAG..." autocomplete="off">' +
      '<input id="waNum" placeholder="Phone number ID" autocomplete="off"></div>' +
      '<div class="row2"><input id="waWaba" placeholder="' +
        L('ID акаунта WhatsApp: asset_id з адреси WhatsApp Manager') + '" autocomplete="off"></div>' +
      L('<div class="acts"><button id="waGo">Підключити</button></div>') +
      L('<div class="hint">Поза вікном 24 годин WhatsApp дозволяє лише погоджені шаблони — ') +
      L('вони підтягнуться з вашого акаунта самі.</div>') +
      '<div class="err" id="waErr"></div>' + (canWaSignup() ? '</details>' : '') + '</div>' +

      '<div class="tile"><div class="t1"><div class="chico custom">' + chIcon('custom') + '</div>' +
      L('<div><div class="ttl">Власний канал</div><div class="sub">Ваш бот або будь-який інший код</div></div></div>') +
      L('<div class="sub" style="white-space:normal">Якщо у вас уже є свій бот Telegram чи Viber ') +
      L('зі сценаріями — не віддавайте нам його вебхук, він у бота один. Замість цього бот надсилає ') +
      L('нам вхідні, а ми надсилаємо йому відповіді оператора. Сценарії працюють як працювали.</div>') +
      '<div class="row2"><input id="cuName" placeholder="' + L('Назва каналу') + '" maxlength="80">' +
      '<input id="cuUrl" placeholder="https://..." autocomplete="off"></div>' +
      L('<div class="hint">Адреса, на яку ми надсилатимемо відповіді оператора.</div>') +
      L('<div class="acts"><button id="cuGo">Підключити</button></div>') +
      '<div class="err" id="cuErr"></div></div>' +

      '<div class="tile"><div class="t1"><div class="chico whatsapp_user">' + chIcon('whatsapp_user') + '</div>' +
      L('<div><div class="ttl">WhatsApp за номером</div><div class="sub">Ваш звичайний номер, вхід по QR</div></div></div>') +
      L('<div class="sub" style="white-space:normal">Для номера, на якому ви вже переписуєтесь роками і ') +
      L('переносити який нікуди не будете. Наведіть телефон на QR — і все.</div>') +
      /* Предупреждение стоит до полей, а не после подключения: это не
         мелкий шрифт под договором, а то, что человек должен знать
         прежде, чем отдаст сюда рабочий номер. */
      L('<div class="warnbox">Це не офіційний API. Сесію тримає не телефон, а наш сервер, ') +
      L('і за це WhatsApp може заблокувати номер — назавжди. Для нового бізнесу краще ') +
      L('офіційний канал нижче.</div>') +
      L('<div class="row2"><input id="gwName" placeholder="Назва, наприклад: Продажі" autocomplete="off">') +
      L('<button id="gwGo">Показати QR-код</button></div>') +
      '<div id="gwBox"></div><div class="err" id="gwErr"></div></div>' +

      ['viber_user'].map(function(t){
        return '<div class="tile"><div class="t1"><div class="chico soon">' + chIcon(t) + '</div>' +
          '<div><div class="ttl">' + esc(CH[t]) + '</div>' +
          L('<div class="sub">Готується</div></div></div>') +
          L('<div class="acts"><button class="ghost mini" disabled>Скоро</button></div></div>');
      }).join('');

    pageBox().innerHTML = '<div class="pg wide">' +
      pageHead(L('Канали'), L('Месенджери, з яких надходять повідомлення. У кожного каналу свої налаштування: ') +
        L('привітання, автовідповіді і робочі години.'),
        L('<button id="chAdd">Підключити канал</button>')) +
      summary +
      (CHANNELS.length
        ? '<div class="pg-sec"><div class="chgrid">' + tiles + '</div></div>'
        : '') +
      L('<div class="pg-sec" id="chNew"><h3>Підключити канал</h3><div class="grid">') + connect + '</div></div>' +
      '</div>';

    /* Кнопка в шапке не открывает окно, а ведёт к разделу ниже: форм
       подключения девять, и выбор из них — это и есть тот раздел. */
    if (el('chAdd')) el('chAdd').onclick = function(){
      el('chNew').scrollIntoView({ behavior:'smooth', block:'start' });
    };

    el('uqr').onclick = function(){ startTgUser(el('uname').value.trim()) };

    if (el('wcGo')) el('wcGo').onclick = function(){
      busy(el('wcGo'), true);
      api('/settings/channels/webchat', { method:'POST' })
        .then(function(d){ toast(L('Віджет створено')); openChannel(d.channelId) })
        .catch(function(){
          el('wcErr').textContent = L('Не вдалося створити');
          busy(el('wcGo'), false);
        });
    };

    if (el('waFb')) wireWaSignup();

    if (el('waGo')) el('waGo').onclick = function(){
      el('waErr').textContent = '';
      busy(el('waGo'), true);
      api('/settings/channels/whatsapp', { method:'POST', body:{
        token: el('waTok').value.trim(), phoneNumberId: el('waNum').value.trim(),
        wabaId: el('waWaba').value.trim()
      }})
        .then(function(d){
          /* Номер подключён, но аккаунт не подписан на приложение —
             отправка будет работать, а входящие не придут никогда.
             Молчать об этом нельзя: снаружи это выглядит как «канал
             работает», и причину потом ищут неделю. */
          if (d && d.subscribeError){
            /* Отдельный текст для случая, когда аккаунт просто не
               нашёлся: человеку нужно не «проверьте доступ», а ровно
               одно действие — вписать идентификатор в третье поле. */
            el('waErr').textContent = d.subscribeError === 'no_waba'
              ? L('Не вдалося визначити акаунт WhatsApp Business автоматично. Відкрийте WhatsApp Manager → Огляд акаунта, скопіюйте «Ідентифікатор акаунта WhatsApp Business» у третє поле і натисніть «Підключити» ще раз. Без цього вхідні не надходитимуть.')
              : L('Номер підключено, але акаунт WhatsApp не підписався на застосунок: вхідні не надходитимуть. Перевірте, що системному користувачу видано доступ до акаунта WhatsApp Business, і натисніть «Підключити» ще раз.') +
                ' [' + d.subscribeError + ']';
            busy(el('waGo'), false);
            return;
          }
          toast(L('WhatsApp підключено'));
          tabChannels();
        })
        .catch(function(e){
          el('waErr').textContent = ((e.payload||{}).detail) || L('Не вдалося підключити');
          busy(el('waGo'), false);
        });
    };

    if (el('cuGo')) el('cuGo').onclick = function(){
      el('cuErr').textContent = '';
      busy(el('cuGo'), true);
      api('/settings/channels/custom', { method:'POST', body:{
        displayName: el('cuName').value.trim(), outUrl: el('cuUrl').value.trim()
      }})
        .then(function(d){
          /* Ключ и секрет показываем сразу и целиком: без них канал
             бесполезен, а идти за ними второй раз человеку некуда —
             он ещё не знает, что они где-то есть. */
          toast(L('Власний канал підключено'));
          cuKeys(d);
          tabChannels();
        })
        .catch(function(e){
          el('cuErr').textContent = ((e.payload||{}).detail) || L('Не вдалося підключити');
          busy(el('cuGo'), false);
        });
    };

    /* Подключение шлюза: ключи проверяет сервер, дальше человек держит
       телефон над QR, а мы спрашиваем состояние, пока он это делает. */
    if (el('gwGo')) el('gwGo').onclick = function(){
      el('gwErr').textContent = '';
      busy(el('gwGo'), true);
      api('/settings/channels/whatsapp-user/start', { method:'POST', body:{
        displayName: el('gwName') ? el('gwName').value.trim() : ''
      }})
        .then(function(d){ gwWatch(d && d.loginId) })
        .catch(function(e){
          busy(el('gwGo'), false);
          var p = (e && e.payload) || {};
          el('gwErr').textContent = p.error === 'wa_unavailable'
            ? L('Номерний WhatsApp ще не увімкнений на сервері.')
            : L('Не вдалося почати вхід');
        });
    };

    if (el('vbGo')) el('vbGo').onclick = function(){
      el('vbErr').textContent = '';
      busy(el('vbGo'), true);
      api('/settings/channels/viber', { method:'POST', body:{
        token: el('vbToken').value.trim(), sender: el('vbSender').value.trim()
      }})
        .then(function(){ toast(L('Viber підключено')); tabChannels() })
        .catch(function(e){
          var p = e.payload || {};
          el('vbErr').textContent = p.detail || L('Не вдалося підключити');
          busy(el('vbGo'), false);
        });
    };
    if (el('prGo')) el('prGo').onclick = function(){
      el('prErr').textContent = '';
      busy(el('prGo'), true);
      api('/settings/channels/prom', { method:'POST', body:{ token: el('prToken').value.trim() } })
        .then(function(){ toast(L('Prom.ua підключено')); tabChannels() })
        .catch(function(e){
          var p = e.payload || {};
          el('prErr').textContent =
            p.error === 'bad_token' ? L('Це не схоже на API-токен Prom.ua') :
            p.detail || L('Не вдалося підключити');
          busy(el('prGo'), false);
        });
    };
    if (el('rzGo')) el('rzGo').onclick = function(){
      el('rzErr').textContent = '';
      busy(el('rzGo'), true);
      api('/settings/channels/rozetka', { method:'POST', body:{
        username: el('rzUser').value.trim(), password: el('rzPass').value
      }})
        .then(function(r){ toast(L('Rozetka підключено') + (r.market ? ': ' + r.market : '')); tabChannels() })
        .catch(function(e){
          var p = e.payload || {};
          el('rzErr').textContent =
            p.error === 'login_and_password_required' ? L('Введіть логін і пароль менеджера Rozetka') :
            p.detail || L('Не вдалося підключити');
          busy(el('rzGo'), false);
        });
    };
    el('metaGo').onclick = startMeta;
    if (el('mlAdd')) el('mlAdd').onclick = mlConnect;
    if (S.metaError && !S.metaPick) { el('metaErr').textContent = S.metaError; S.metaError = null; }
    if (S.metaPick) showMetaPick(S.metaPick);

    el('bown').onchange = function(){
      el('bownHint').style.display = this.checked ? 'block' : 'none';
    };

    el('badd').onclick = function(){
      var token = el('btok').value.trim();
      var own = el('bown').checked;
      el('berr').textContent = ''; el('bok').textContent = '';
      if (!token) return;
      busy(el('badd'), true);
      api('/settings/channels/telegram', { method:'POST',
        body: own ? { botToken: token, mode: 'forward' } : { botToken: token } })
        .then(function(r){
          el('bok').textContent = L('Готово: @') + (r.username || L('бот')) +
            (r.mode === 'forward' ? L(' (свій бот)')
              : r.mode === 'polling' ? L(' (режим опитування)') : L(' (вебхук)'));
          el('btok').value = '';

          // Свой бот: показываем, куда слать копию обновлений. Список
          // каналов не перерисовываем — иначе адрес с секретом исчезнет
          // с экрана раньше, чем человек успеет их скопировать.
          if (r.mode === 'forward' && r.forward) {
            el('bfwd').style.display = 'block';
            el('bfwd').innerHTML =
              L('<div class="hint" style="margin:0 0 6px">У своєму боті на кожне оновлення ') +
              L('надішліть його ж тілом на цю адресу, із заголовком секрета. Відповіді можна надсилати ') +
              L('і з вашого коду, і з Rozmovio — токен один.</div>') +
              '<div class="kv2">' +
              L('<div class="k">Адреса</div><div><code id="fwdUrl">') + esc(r.forward.url) + '</code></div>' +
              L('<div class="k">Заголовок</div><div><code>') + esc(r.forward.header) + '</code></div>' +
              L('<div class="k">Секрет</div><div><code id="fwdSec">') + esc(r.forward.secret) + '</code></div>' +
              '</div>' +
              '<div class="row2" style="margin-top:8px">' +
              L('<button class="ghost mini" id="fwdCopy">Скопіювати адресу і секрет</button>') +
              L('<button class="ghost mini" id="fwdDone">Готово</button></div>');

            el('fwdCopy').onclick = function(){
              var text = 'URL: ' + r.forward.url + NL +
                r.forward.header + ': ' + r.forward.secret;
              if (navigator.clipboard) navigator.clipboard.writeText(text)
                .then(function(){ toast(L('Скопійовано')) });
              else {
                var t = document.createElement('textarea');
                t.value = text; document.body.appendChild(t); t.select();
                document.execCommand('copy'); document.body.removeChild(t);
                toast(L('Скопійовано'));
              }
            };
            el('fwdDone').onclick = tabChannels;
            return;
          }
          setTimeout(tabChannels, 900);
        })
        .catch(function(e){
          var p = e.payload || {};
          el('berr').textContent = p.detail ||
            (p.error === 'telegram_rejected_token'
              ? L('Telegram не прийняв токен — перевірте, що скопійований цілком')
              : p.error === 'invalid_bot_token' ? L('Не схоже на токен бота')
              : L('Не вдалося підключити'));
          busy(el('badd'), false);
        });
    };

    Array.prototype.forEach.call(pageBox().querySelectorAll('[data-toggle]'), function(b){
      b.onclick = function(ev){
        ev.stopPropagation();
        busy(b, true);
        api('/channels/' + b.dataset.toggle, { method:'PATCH', body:{ status: b.dataset.to } })
          .then(tabChannels).catch(function(){ busy(b, false) });
      };
    });
    Array.prototype.forEach.call(pageBox().querySelectorAll('[data-open],[data-open2]'), function(b){
      b.onclick = function(ev){
        ev.stopPropagation();
        openChannel(b.dataset.open || b.dataset.open2);
      };
    });
  }).catch(sErr);
}

/* Страница одного канала: всё, что относится к нему, в одном месте. */
/* ── Чат на сайте ─────────────────────────────────────────────────
   Главное здесь — код для вставки: ради него человек и открывает эту
   страницу. Поэтому он стоит первым и копируется одной кнопкой, а
   настройки — цвет, приветствие, домены — идут следом. */

/* ── Кто работает с каналом ───────────────────────────────────────
   Две настройки рядом намеренно: «кто видит» и «кому достаётся». По
   отдельности они выглядят как разные разделы, а на деле это один
   вопрос — кто ведёт этот канал. */

var TEAM = { id:null, data:null };

function chTeamPanel(id){
  api('/channels/' + id + '/team').then(function(d){
    TEAM.id = id;
    TEAM.data = d;
    var r = d.routing || {};
    var people = d.users || [];

    var rows = people.map(function(u){
      return '<label class="tmrow">' +
        '<input type="checkbox" data-usr="' + u.id + '"' +
          (u.sees ? ' checked' : '') + (u.unrestricted ? ' disabled' : '') + '>' +
        '<span>' + esc(u.name) + '</span>' +
        '<span class="tmrole">' + esc(ROLES[u.role] || u.role) + '</span>' +
        (u.unrestricted ? L('<span class="tmnote">бачить усі канали за роллю</span>') : '') +
        '</label>';
    }).join('');

    var pick = people.filter(function(u){ return u.role !== 'viewer' }).map(function(u){
      return '<option value="' + u.id + '"' + (r.userId === u.id ? ' selected' : '') + '>' +
        esc(u.name) + '</option>';
    }).join('');

    el('chTeam').innerHTML =
      L('<div class="pg-sec"><h3>Хто працює з каналом</h3><div class="tile">') +
      L('<div class="sub" style="white-space:normal">Знята позначка ховає канал від людини: ') +
      L('вона не бачить ні діалогів, ні повідомлень із нього.</div>') +
      '<div class="tmlist">' + rows + '</div>' +

      L('<div class="row2" style="margin-top:12px"><div class="lbl" style="width:180px">Нові діалоги</div>') +
      '<select id="chRoute" style="max-width:280px">' +
      '<option value="none"' + (r.mode === 'none' ? ' selected' : '') + '>' +
        L('нікому: беруть вручну') + '</option>' +
      '<option value="round_robin"' + (r.mode === 'round_robin' ? ' selected' : '') + '>' +
        L('по черзі між операторами') + '</option>' +
      '<option value="user"' + (r.mode === 'user' ? ' selected' : '') + '>' +
        L('завжди одній людині') + '</option>' +
      '</select></div>' +

      '<div class="row2" id="chWhoRow" style="display:' + (r.mode === 'user' ? '' : 'none') + '">' +
      L('<div class="lbl" style="width:180px">Кому саме</div>') +
      '<select id="chWho" style="max-width:280px">' + pick + '</select></div>' +

      L('<div class="hint">По черзі — між тими, кому канал видно, у порядку імен. ') +
      L('Уже взятий діалог не перепризначається.</div>') +
      L('<div class="acts"><button id="chTeamSave">Зберегти</button></div>') +
      '<div class="ok" id="chTeamOk"></div></div></div>';

    el('chRoute').onchange = function(){
      el('chWhoRow').style.display = this.value === 'user' ? '' : 'none';
    };

    el('chTeamSave').onclick = function(){
      busy(el('chTeamSave'), true);
      var ids = [];
      Array.prototype.forEach.call(document.querySelectorAll('[data-usr]'), function(x){
        if (x.checked && !x.disabled) ids.push(x.dataset.usr);
      });
      api('/channels/' + id + '/team', { method:'PUT', body:{
        userIds: ids,
        routing: { mode: el('chRoute').value, userId: el('chWho') ? el('chWho').value : null }
      }})
        .then(function(){ el('chTeamOk').textContent = L('Збережено') })
        .catch(function(){ el('chTeamOk').textContent = L('Не вдалося зберегти') })
        .then(function(){ busy(el('chTeamSave'), false) });
    };
  }).catch(function(){});
}


function wcPanel(id){
  api('/channels/' + id + '/webchat').then(function(d){
    WC.id = id;
    WC.key = d.siteKey;
    WC.st = d.settings || {};

    el('wcBox').innerHTML =
      L('<div class="pg-sec"><h3>Код для сайту</h3><div class="tile">') +
      L('<div class="sub" style="white-space:normal">Вставте цей рядок перед закриваючим тегом ') +
      '&lt;/body&gt;' + L(' на кожній сторінці, де потрібен чат. Кнопка зʼявиться у правому нижньому куті.</div>') +
      '<pre class="snip" id="wcSnip">' + esc(d.snippet) + '</pre>' +
      L('<div class="acts"><button class="ghost mini" id="wcCopy">Скопіювати</button>') +
      L('<button class="ghost mini" id="wcOpen">Подивитися</button></div>') +
      L('<div class="sub" style="white-space:normal;margin-top:10px">Якщо чат потрібен прямо у сторінці, ') +
      L('а не кнопкою — цей варіант:</div>') +
      '<pre class="snip" id="wcFrame">' + esc(d.iframe) + '</pre>' +
      L('<div class="acts"><button class="ghost mini" id="wcCopy2">Скопіювати рамку</button></div>') +
      '<div class="ok" id="wcOk"></div></div></div>' +

      L('<div class="pg-sec"><h3>Вигляд</h3><div class="wcedit">') +

      '<div class="tile">' +
      L('<div class="row2"><div class="lbl" style="width:140px">Логотип</div>') +
      '<div class="wclogo"><img id="wcLogoImg" alt="" style="display:' +
        (WC.st.logo ? 'block' : 'none') + '" src="' + esc(WC.st.logo || '') + '">' +
      L('<button class="ghost mini" id="wcLogoPick">Завантажити</button>') +
      L('<button class="ghost mini" id="wcLogoDel">Прибрати</button>') +
      '<input type="file" id="wcLogoFile" accept="image/*" style="display:none"></div></div>' +
      L('<div class="hint">Квадратна картинка, ми самі зменшимо її до 128 точок.</div>') +

      L('<div class="row2"><div class="lbl" style="width:140px">Заголовок</div>') +
      '<input id="wcTitle" maxlength="60" value="' + esc(WC.st.title || '') + '"></div>' +
      L('<div class="row2"><div class="lbl" style="width:140px">Підпис</div>') +
      '<input id="wcSub" maxlength="120" placeholder="' + L('Відповідаємо протягом 15 хвилин') +
        '" value="' + esc(WC.st.subtitle || '') + '"></div>' +
      L('<div class="row2"><div class="lbl" style="width:140px">Привітання</div>') +
      '<input id="wcGreet" maxlength="300" value="' + esc(WC.st.greeting || '') + '"></div>' +
      L('<div class="row2"><div class="lbl" style="width:140px">Колір</div>') +
      '<input id="wcColor" type="color" value="' + esc(WC.st.color || '#2F6BFF') +
        '" style="max-width:70px">' +
      '<select id="wcPos" style="max-width:190px">' +
      '<option value="right"' + (WC.st.position !== 'left' ? ' selected' : '') + '>' +
        L('кнопка праворуч') + '</option>' +
      '<option value="left"' + (WC.st.position === 'left' ? ' selected' : '') + '>' +
        L('кнопка ліворуч') + '</option></select></div>' +

      L('<div class="row2"><div class="lbl" style="width:140px">Колір кнопки</div>') +
      '<input id="wcLnc" type="color" value="' +
        esc(WC.st.launcher || WC.st.color || '#2F6BFF') + '" style="max-width:70px">' +
      '<label class="ntev"><input type="checkbox" id="wcLncSame"' +
        (WC.st.launcher ? '' : ' checked') + '> ' + L('такий самий, як у чата') + '</label></div>' +
      L('<div class="hint">На темній сторінці фірмовий колір зливається з фоном, і кнопку ') +
      L('доводиться робити помітною, а не «правильною».</div>') +

      L('<div class="row2"><div class="lbl" style="width:140px">Поява</div>') +
      '<select id="wcAnim" style="max-width:220px">' + wcOpts(ANIMS, WC.st.anim || 'fade') +
      '</select></div>' +

      L('<div class="row2"><div class="lbl" style="width:140px">Показувати</div>') +
      '<select id="wcShow" style="max-width:240px">' +
        wcOpts(SHOWS, WC.st.showMode || 'now') + '</select>' +
      '<input id="wcAfter" type="number" min="1" max="600" style="max-width:90px" value="' +
        esc(String(WC.st.showAfter || '')) + '">' +
      '<span class="lbl" id="wcAfterU"></span></div>' +
      L('<div class="hint">Кнопка одразу — це звично. Через кілька секунд або після прокручування ') +
      L('вона потрапляє на очі тому, хто вже читає, а не тому, хто зараз піде.</div>') +

      L('<div class="acts"><button id="wcSave">Зберегти</button></div>') +
      '<div class="ok" id="wcOk2"></div></div>' +

      /* Превью — не украшение: подобрать цвет и длину подписи иначе
         можно только так — сохранить, открыть сайт, вернуться. */
      '<div class="wcprev"><div class="wcphone"><iframe id="wcFrameView" title="preview"></iframe></div>' +
      L('<div class="hint" style="text-align:center">Так чат побачить відвідувач</div>') +
      '<div class="wcdemo"><button class="wcbtn" id="wcBtnDemo">' + ICON_WCBTN + '</button></div>' +
      L('<div class="hint" style="text-align:center">Згорнута кнопка. Натисніть, щоб побачити появу ') +
      L('ще раз</div></div>') +

      '</div></div>' +

      L('<div class="pg-sec"><h3>Де працює</h3><div class="tile">') +
      L('<div class="row2"><div class="lbl" style="width:140px">Дозволені домени</div>') +
      '<input id="wcDom" placeholder="example.com, shop.example.com" value="' +
        esc((WC.st.domains || []).join(', ')) + '"></div>' +
      L('<div class="hint">Порожньо — віджет працює будь-де. Список доменів рятує від забутого ') +
      L('віджета на тестовому сайті, але це не захист: адресу сторінки повідомляє браузер.</div>') +
      L('<div class="acts"><button id="wcSaveDom">Зберегти</button></div>') +
      '<div class="ok" id="wcOk3"></div></div></div>';

    el('wcCopy').onclick = function(){ wcCopy(d.snippet, 'wcOk') };
    el('wcCopy2').onclick = function(){ wcCopy(d.iframe, 'wcOk') };
    el('wcOpen').onclick = function(){ window.open('/chat/' + d.siteKey, '_blank', 'noopener') };

    el('wcLogoPick').onclick = function(){ el('wcLogoFile').click() };
    el('wcLogoFile').onchange = function(){ wcLogoLoad(this.files && this.files[0]) };
    el('wcLogoDel').onclick = function(){
      WC.st.logo = '';
      el('wcLogoImg').style.display = 'none';
      wcPreview();
    };

    ['wcTitle','wcSub','wcGreet'].forEach(function(f){ el(f).oninput = wcPreview });
    el('wcColor').oninput = function(){ wcPreview(); wcDemo() };
    el('wcPos').onchange = wcPreview;

    el('wcLnc').oninput = function(){ el('wcLncSame').checked = false; wcDemo() };
    el('wcLncSame').onchange = wcDemo;
    el('wcAnim').onchange = wcDemo;
    el('wcBtnDemo').onclick = wcDemo;
    el('wcShow').onchange = wcAfterUnits;
    wcAfterUnits();
    wcDemo();

    el('wcSave').onclick = function(){ wcSave('wcOk2') };
    el('wcSaveDom').onclick = function(){ wcSave('wcOk3') };

    wcPreview();
  }).catch(function(){
    el('wcBox').innerHTML = L('<div class="pg-sec"><div class="empty">Не вдалося завантажити код віджета.</div></div>');
  });
}

var WC = { id:null, key:null, st:{}, timer:null };

var ICON_WCBTN = '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#fff" ' +
  'stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' +
  '<path d="M21 11.5a8.4 8.4 0 0 1-9 8.4 8.9 8.9 0 0 1-3.9-.9L3 21l1.9-4.6a8.4 8.4 0 0 1-.9-3.9 ' +
  '8.4 8.4 0 0 1 8.4-8.4h.6a8.4 8.4 0 0 1 8 8z"/></svg>';

var ANIMS = [
  ['none', 'Без анімації'],
  ['fade', 'Плавна поява'],
  ['slide', 'Виїзд знизу'],
  ['pulse', 'Поява з пульсацією']
];
var SHOWS = [
  ['now', 'Одразу'],
  ['delay', 'Через n секунд'],
  ['scroll', 'Після прокручування сторінки']
];

function wcOpts(list, cur){
  var out = '';
  for (var i = 0; i < list.length; i++){
    out += '<option value="' + list[i][0] + '"' + (list[i][0] === cur ? ' selected' : '') + '>' +
      L(list[i][1]) + '</option>';
  }
  return out;
}

/* Поле «через сколько» меняет смысл вместе с выбором рядом: секунды или
   проценты прокрутки. Без подписи это просто число неизвестно чего. */
function wcAfterUnits(){
  var mode = el('wcShow').value;
  var box = el('wcAfter');
  var unit = el('wcAfterU');
  box.style.display = mode === 'now' ? 'none' : '';
  unit.textContent = mode === 'delay' ? L('секунд') : (mode === 'scroll' ? L('% сторінки') : '');
  if (mode === 'delay'){ box.max = 600; if (!box.value) box.value = 5 }
  if (mode === 'scroll'){ box.max = 100; if (!box.value || box.value > 100) box.value = 30 }
}

/* Кнопку показываем настоящую: тот же круг, тот же значок, та же
   анимация. Подобрать появление, глядя на название в списке, нельзя. */
function wcDemo(){
  var b = el('wcBtnDemo');
  if (!b) return;
  b.style.background = wcLauncher();
  b.className = 'wcbtn';
  // Перезапуск анимации: без чтения offsetWidth браузер не замечает,
  // что класс сняли и вернули в том же кадре.
  void b.offsetWidth;
  var a = el('wcAnim').value;
  if (a !== 'none') b.className = 'wcbtn ' + a;
}

function wcLauncher(){
  return el('wcLncSame').checked ? el('wcColor').value : el('wcLnc').value;
}

/* Картинку ужимаем в браузере, а не на сервере. Причина простая: логотип
   лежит прямо в настройках, и лишние сотни килобайт поедут потом в
   каждую страницу с виджетом. */
function wcLogoLoad(file){
  if (!file) return;
  var reader = new FileReader();
  reader.onload = function(){
    var img = new Image();
    img.onload = function(){
      var size = 128;
      var c = document.createElement('canvas');
      c.width = size; c.height = size;
      var g = c.getContext('2d');
      // Вписываем целиком, не обрезая: логотип с отрезанным краем —
      // это претензия от клиента, а не мелочь.
      var k = Math.min(size / img.width, size / img.height);
      var w = img.width * k, h = img.height * k;
      g.drawImage(img, (size - w) / 2, (size - h) / 2, w, h);
      WC.st.logo = c.toDataURL('image/png');
      el('wcLogoImg').src = WC.st.logo;
      el('wcLogoImg').style.display = 'block';
      wcPreview();
    };
    img.src = reader.result;
  };
  reader.readAsDataURL(file);
}

/* Черновик настроек уходит в адрес превью. Логотип туда не помещается —
   он приезжает сообщением уже после загрузки страницы. */
function wcPreview(){
  clearTimeout(WC.timer);
  WC.timer = setTimeout(function(){
    var f = el('wcFrameView');
    if (!f) return;
    var q = '?preview=1&inline=1' +
      '&title=' + encodeURIComponent(el('wcTitle').value) +
      '&subtitle=' + encodeURIComponent(el('wcSub').value) +
      '&greeting=' + encodeURIComponent(el('wcGreet').value) +
      '&color=' + encodeURIComponent(el('wcColor').value) +
      '&logo=' + encodeURIComponent(WC.st.logo || '') +
      '&v=' + Date.now();
    f.src = '/chat/' + WC.key + q;
  }, 250);
}

function wcSave(okId){
  var btn = okId === 'wcOk3' ? el('wcSaveDom') : el('wcSave');
  busy(btn, true);
  api('/channels/' + WC.id + '/webchat', { method:'PATCH', body:{
    title: el('wcTitle').value.trim(),
    subtitle: el('wcSub').value.trim(),
    greeting: el('wcGreet').value.trim(),
    color: el('wcColor').value,
    logo: WC.st.logo || '',
    position: el('wcPos').value,
    launcher: el('wcLncSame').checked ? '' : el('wcLnc').value,
    anim: el('wcAnim').value,
    showMode: el('wcShow').value,
    showAfter: Number(el('wcAfter').value) || 0,
    domains: el('wcDom').value
  }})
    .then(function(){
      el(okId).textContent = L('Збережено');
      return api('/channels').then(function(r){ CHANNELS = r.channels || [] });
    })
    .then(function(){ return api('/channels/' + WC.id + '/webchat') })
    .then(function(d){ el('wcSnip').textContent = d.snippet })
    .catch(function(e){ el(okId).textContent = ((e.payload||{}).detail) || L('Не вдалося зберегти') })
    .then(function(){ busy(btn, false) });
}

/* Буфер обмена доступен не везде: в старом браузере и по http его нет.
   Поэтому запасной путь через скрытое поле, а не молчание. */
function wcCopy(text, okId){
  var done = function(){ el(okId).textContent = L('Скопійовано') };
  if (navigator.clipboard && navigator.clipboard.writeText){
    navigator.clipboard.writeText(text).then(done).catch(function(){ wcCopyOld(text, done) });
  } else {
    wcCopyOld(text, done);
  }
}

function wcCopyOld(text, done){
  var a = document.createElement('textarea');
  a.value = text;
  a.style.position = 'fixed';
  a.style.opacity = '0';
  document.body.appendChild(a);
  a.select();
  try { document.execCommand('copy'); done() } catch(e){}
  document.body.removeChild(a);
}


function openChannel(id){
  var c = null;
  for (var i = 0; i < CHANNELS.length; i++) if (CHANNELS[i].id === id) c = CHANNELS[i];
  if (!c) return tabChannels();
  S.channelId = id;

  var meta = c.meta || {};
  var rows = [
    [L('Тип каналу'), esc(CH[c.type] || c.type)],
    [L('Стан'), chPill(c)],
    [L('Ідентифікатор у провайдера'), '<code>' + esc(c.external_id) + '</code>'],
    [L('Діалогів'), esc(c.conversations)],
    [L('Підключений'), esc(fmtDate(c.created_at))]
  ];
  if (meta.username) rows.splice(2, 0, [L('Імʼя користувача'), '@' + esc(meta.username)]);
  if (meta.phone) rows.splice(2, 0, [L('Номер'), esc(meta.phone)]);
  if (meta.pageName) rows.splice(2, 0, [L('Сторінка Facebook'), esc(meta.pageName)]);
  if (c.last_error) rows.push([L('Остання помилка'), '<span class="pill crit">' + esc(errLabel(c.last_error)) + '</span>']);

  pageBox().innerHTML = '<div class="pg">' +
    L('<button class="back-link" id="chBack">← Всі канали</button>') +
    pageHead(c.display_name, esc(chSub(c)),
      '<div class="row2"><button class="ghost mini" id="chToggle">' +
      (c.status === 'active' ? L('Вимкнути') : L('Увімкнути')) + '</button>' +
      L('<button class="ghost mini" id="chDel">Видалити</button></div>')) +

    L('<div class="pg-sec"><h3>Назва в інтерфейсі</h3>') +
    '<div class="tile"><div class="row2"><input id="chName" value="' + esc(c.display_name) + '">' +
    L('<button id="chSave">Зберегти</button></div>') +
    L('<div class="sub" style="white-space:normal">Так канал називається у списку чатів і у фільтрах. ') +
    L('У клієнта назву не видно.</div><div class="ok" id="chOk"></div></div></div>') +

    L('<div class="pg-sec"><h3>Про канал</h3><div class="tile"><div class="kv">') +
    rows.map(function(r){ return '<div class="k">' + r[0] + '</div><div>' + r[1] + '</div>' }).join('') +
    '</div></div></div>' +

    (c.type === 'webchat' ? '<div id="wcBox"></div>' : '') +
    (c.type === 'email' ? '<div id="mlBox"></div>' : '') +
    /* «Не доставлено» у офіційного WhatsApp — найдовша діагностика в
       сервісі: Meta ховає під одним кодом півдюжини різних поломок, і
       розрізнити їх можна тільки спитавши її саму. Маркер лежить у
       нас, тож питаємо ми, а не людина в відладчику. */
    /* Шаблоны было видно только изнутри диалога с закрытым окном —
       то есть случайно. Вопрос «а какие у меня вообще есть шаблоны и
       схвалені вони чи ні» задают раньше, чем доходят до такого
       диалога, и отвечать на него надо на странице канала. Заодно это
       самая честная проверка связи: список пришёл — значит маркер,
       акаунт и права на месте. */
    (c.type === 'whatsapp'
      ? L('<div class="pg-sec"><h3>Шаблони</h3><div class="tile">') +
        L('<div class="sub" style="white-space:normal">Схвалені Meta шаблони цього номера. ') +
        L('Ними відповідають, коли минуло 24 години від останнього повідомлення клієнта. ') +
        L('Новий шаблон створюється тут же і йде на перевірку в Meta.</div>') +
        L('<div class="acts"><button class="ghost mini" id="waTplList">Показати шаблони</button>') +
        L('<button class="ghost mini" id="waTplNew">Створити шаблон</button></div>') +
        '<div id="waTplOut"></div>' +
        /* Форма создания закрыта по умолчанию: на страницу канала
           заходят посмотреть, а не завести шаблон, и развёрнутая форма
           на семь полей мешает тем, кому она сейчас не нужна. */
        '<div id="waTplForm" style="display:none">' +
          L('<div class="sub" style="white-space:normal;margin-top:12px">Шаблон іде на перевірку в Meta. ') +
          L('Зазвичай відповідь приходить за кілька годин; поки не схвалять — надіслати його не можна.</div>') +
          '<div class="f" style="margin-top:10px">' +
            L('<label>Назва</label>') +
            '<input id="waTplName" placeholder="order_status_update" maxlength="512">' +
            L('<div class="hint">Тільки малі латинські літери, цифри і підкреслення.</div>') +
          '</div>' +
          '<div class="f">' +
            L('<label>Категорія</label>') +
            '<select id="waTplCat">' +
              L('<option value="UTILITY">Службовий — статус замовлення, нагадування, квитанція</option>') +
              L('<option value="MARKETING">Маркетинговий — акції та новини</option>') +
            '</select>' +
          '</div>' +
          '<div class="f">' +
            L('<label>Мова</label>') +
            '<select id="waTplLang">' +
              '<option value="uk">Українська (uk)</option>' +
              '<option value="en">English (en)</option>' +
              '<option value="pl">Polski (pl)</option>' +
              '<option value="ru">Русский (ru)</option>' +
            '</select>' +
          '</div>' +
          '<div class="f">' +
            L('<label>Текст</label>') +
            '<textarea id="waTplBody" rows="4" maxlength="1024" ' +
              L('placeholder="Вітаємо, {{1}}! Ваше замовлення {{2}} вже в дорозі."></textarea>') +
            L('<div class="hint">Змінні пишуться як {{1}}, {{2}} підряд з одиниці. ') +
            L('Текст не може починатися або закінчуватися змінною.</div>') +
          '</div>' +
          '<div id="waTplEx"></div>' +
          L('<div class="acts"><button class="pri mini" id="waTplSend">Надіслати на перевірку</button>') +
          L('<button class="ghost mini" id="waTplCancel">Скасувати</button></div>') +
          '<div id="waTplErr" class="err"></div>' +
        '</div>' +
        '</div></div>'
      : '') +

    (c.type === 'whatsapp'
      ? L('<div class="pg-sec"><h3>Перевірка підключення</h3><div class="tile">') +
        L('<div class="sub" style="white-space:normal">Якщо повідомлення не йдуть — ') +
        L('спитаємо в Meta, що саме не так: чий маркер, до якого акаунта належить ') +
        L('номер і чи працює він через Cloud API.</div>') +
        L('<div class="acts"><button class="ghost mini" id="waCheck">Перевірити</button></div>') +
        '<div id="waCheckOut"></div></div></div>'
      : '') +
    (c.type === 'whatsapp' ? '<div id="waCallBox"></div>' : '') +
    '<div id="chTeam"></div>' +

    L('<div class="pg-sec"><h3>Автоматизація</h3><div class="grid">') +
    '<div class="tile click" id="chFlows"><div class="t1"><div class="chico soon">⚡</div>' +
    L('<div><div class="ttl">Сценарії цього каналу</div>') +
    L('<div class="sub">Привітання, автовідповіді, ланцюжки</div></div></div>') +
    L('<div class="sub" style="white-space:normal">Правила і ланцюжки, які спрацьовують на повідомлення ') +
    L('саме в цьому каналі.</div>') +
    L('<div class="acts"><button class="ghost mini">Відкрити сценарії</button></div></div>') +
    '</div></div></div>';

  if (c.type === 'webchat') wcPanel(id);
  if (c.type === 'email') mlPanel(id, c);
  if (isAdmin()) chTeamPanel(id);

  if (el('waTplList')) el('waTplList').onclick = function(){ waTplList(id) };
  if (el('waCheck')) el('waCheck').onclick = function(){ waCheck(id) };
  if (c.type === 'whatsapp') waCallPanel(id);
  if (el('waTplNew')) waTplForm(id);

  el('chBack').onclick = tabChannels;
  el('chFlows').onclick = function(){ setView('bots') };
  el('chSave').onclick = function(){
    busy(el('chSave'), true);
    api('/channels/' + id, { method:'PATCH', body:{ displayName: el('chName').value.trim() } })
      .then(function(){
        el('chOk').textContent = L('Збережено');
        return api('/channels').then(function(d){ CHANNELS = d.channels || []; fillChannelFilter() });
      })
      .catch(function(){ el('chOk').textContent = '' })
      .then(function(){ busy(el('chSave'), false) });
  };
  el('chToggle').onclick = function(){
    busy(el('chToggle'), true);
    api('/channels/' + id, { method:'PATCH',
      body:{ status: c.status === 'active' ? 'disconnected' : 'active' } })
      .then(function(){ return api('/channels') })
      .then(function(d){ CHANNELS = d.channels || []; openChannel(id) })
      .catch(function(){ busy(el('chToggle'), false) });
  };
  armDelete([el('chDel')], function(){
    return api('/channels/' + id, { method:'DELETE' }).then(tabChannels);
  });
}

/* ── Интеграции ─────────────────────────────────────────────────── */
/**
 * Интеграции.
 *
 * Пока здесь одна Zoho, но страница сделана как список: вторая CRM
 * встанет рядом без перекладывания разметки.
 *
 * Подключение идёт через вход в Zoho под аккаунтом клиента: приложение
 * в консоли Zoho наше, организация у каждого своя. Дата-центр Zoho
 * подставляет сама при возврате — поэтому клиент из любой страны
 * подключается той же кнопкой.
 */
/** Адрес виджета: тот же сервер, на котором открыто приложение. */
function WIDGET_URL(){ return location.origin + '/widget' }

/** Адрес кабинета для веб-вкладки Zoho: ему разрешено жить в рамке Zoho. */
function ZOHO_TAB_URL(){ return location.origin + '/app/zoho' }

/**
 * Провайдеры, которых мы умеем спрашивать.
 *
 * Две дороги, а не одна: у OpenAI и всех, кто повторяет его API,
 * общий адрес /chat/completions; у Gemini свой формат запроса и свой
 * заголовок с ключом. Всё остальное здесь — подсказки человеку: где
 * взять ключ и что вписать в поля, если он не знает.
 */
var AI_PROVIDERS = [
  { id:'openai', title:L('OpenAI і сумісні (OpenRouter, Groq, своя модель)'),
    baseUrl:'https://api.openai.com/v1', model:'gpt-4o-mini', keyHint:'sk-…',
    where:L('Ключ — у кабінеті OpenAI, розділ API keys. Для OpenRouter або Groq поміняйте адресу ') +
      L('на їх і візьміть ключ у них.') },
  { id:'gemini', title:'Google Gemini',
    baseUrl:'https://generativelanguage.googleapis.com/v1beta', model:'gemini-3.8-flash',
    keyHint:'AIza…',
    where:L('Ключ — у Google AI Studio, кнопка «Get API key». Адресу змінювати не потрібно.') }
];

function provDefaults(id){
  for (var i = 0; i < AI_PROVIDERS.length; i++){
    if (AI_PROVIDERS[i].id === id) return AI_PROVIDERS[i];
  }
  return AI_PROVIDERS[0];
}

/**
 * Раздел «ИИ» на странице интеграций.
 *
 * Ключ вводится один раз и больше не показывается — в поле остаётся
 * хвост, чтобы человек понимал, тот ли ключ записан. Режим по
 * умолчанию «черновик»: модель пишет подсказку оператору и ничего не
 * отправляет сама. Автоответ включается осознанно.
 */
function aiSection(ai){
  var modes = [
    ['off', L('Вимкнений')],
    ['draft', L('Чернетка оператору')],
    ['auto', L('Відповідає клієнту сам')]
  ];
  var mode = ai.mode || 'draft';
  var prov = ai.provider || 'openai';

  return L('<div class="pg-sec"><h3>ШІ-відповіді</h3><div class="card">') +
    L('<div class="t" style="display:flex;align-items:center;gap:8px">Своя модель') +
    (ai.connected ? L('<span class="pill good">підключена</span>')
                  : L('<span class="pill">не підключена</span>')) + '</div>' +
    '<div class="s" style="color:var(--t2);line-height:1.7;margin-top:6px">' +
    L('Ключ ваш: ви платите провайдеру напряму і бачите витрати в себе. Підходять Google Gemini ') +
    L('і все, що говорить мовою OpenAI — сам OpenAI, OpenRouter, Groq, своя модель на сервері.</div>') +

    L('<div class="row2" style="margin-top:10px"><label class="lbl">Провайдер</label>') +
    '<select id="aiProv">' +
    AI_PROVIDERS.map(function(p){
      return '<option value="' + p.id + '"' + (p.id === prov ? ' selected' : '') + '>' +
        p.title + '</option>';
    }).join('') + '</select></div>' +

    L('<div class="row2" style="margin-top:9px"><label class="lbl">Адреса API</label>') +
    '<input id="aiUrl" placeholder="' + esc(provDefaults(prov).baseUrl) + '" value="' +
      esc(ai.baseUrl || provDefaults(prov).baseUrl) + '"></div>' +

    L('<div class="row2" style="margin-top:9px"><label class="lbl">Модель</label>') +
    '<input id="aiModel" placeholder="' + esc(provDefaults(prov).model) + '" value="' +
      esc(ai.model || provDefaults(prov).model) + '"></div>' +

    L('<div class="row2" style="margin-top:9px"><label class="lbl">Ключ</label>') +
    '<input id="aiKey" type="password" autocomplete="new-password" placeholder="' +
      (ai.keyHint ? L('записаний ') + esc(ai.keyHint) + L(' — залиште порожнім, щоб не змінювати')
                  : esc(provDefaults(prov).keyHint)) +
      '"></div>' +
    '<div class="hint" id="aiWhere">' + provDefaults(prov).where + '</div>' +

    L('<div class="row2" style="margin-top:9px"><label class="lbl">Про компанію</label>') +
    L('<textarea id="aiPrompt" rows="5" placeholder="Що продаєте, ціни, доставка, години роботи, ') +
      L('чого говорити не можна. Чим конкретніше — тим менше вигадок.">') +
      esc(ai.systemPrompt || '') + '</textarea></div>' +

    L('<div class="row2" style="margin-top:9px"><label class="lbl">Режим</label><select id="aiMode">') +
    modes.map(function(m){
      return '<option value="' + m[0] + '"' + (m[0] === mode ? ' selected' : '') + '>' + m[1] + '</option>';
    }).join('') + '</select></div>' +

    L('<div class="hint">У режимі «відповідає сам» ШІ вмикається тільки там, де не спрацював жоден ') +
    L('сценарій, і мовчить, якщо за діалог взявся оператор або розмова пішла про гроші, повернення ') +
    L('або скаргу — таке завжди залишається людині.</div>') +

    '<div class="acts" style="margin-top:10px">' +
    L('<button id="aiSave">Зберегти</button>') +
    (ai.connected ? L('<button class="ghost" id="aiCheck">Перевірити звʼязок</button>') +
                    L('<button class="ghost" id="aiOff">Відключити</button>') : '') +
    '</div>' +
    '<div class="err" id="aiErr">' + esc(ai.lastError || '') + '</div>' +
    '<div class="ok" id="aiOk"></div>' +
    '</div></div>';
}

function wireAi(ai){
  // Смена провайдера подставляет его адрес и модель — но только если
  // человек не вписал своё: затирать введённое руками нельзя.
  el('aiProv').onchange = function(){
    var d = provDefaults(this.value);
    var urlField = el('aiUrl'), modelField = el('aiModel');
    var known = AI_PROVIDERS.map(function(p){ return provDefaults(p.id) });
    var urlIsPreset = !urlField.value || known.some(function(x){ return x.baseUrl === urlField.value });
    var modelIsPreset = !modelField.value || known.some(function(x){ return x.model === modelField.value });
    if (urlIsPreset) urlField.value = d.baseUrl;
    if (modelIsPreset) modelField.value = d.model;
    urlField.placeholder = d.baseUrl;
    modelField.placeholder = d.model;
    el('aiWhere').textContent = d.where;
    if (!ai.keyHint) el('aiKey').placeholder = d.keyHint;
  };

  el('aiSave').onclick = function(){
    el('aiErr').textContent = ''; el('aiOk').textContent = '';
    busy(el('aiSave'), true);
    api('/settings/ai', { method:'PUT', body:{
      provider: el('aiProv').value,
      baseUrl: el('aiUrl').value,
      model: el('aiModel').value,
      apiKey: el('aiKey').value,
      systemPrompt: el('aiPrompt').value,
      mode: el('aiMode').value
    }}).then(function(){ toast(L('ШІ збережено')); pageIntegrations() })
      .catch(function(e){
        var p = e.payload || {};
        el('aiErr').textContent =
          p.error === 'key_required' ? L('Введіть ключ — без нього модель не відповість') :
          p.error === 'model_required' ? L('Вкажіть модель, наприклад gpt-4o-mini') :
          p.error === 'bad_url' ? L('Адреса повинна починатися з https://') :
          L('Не вдалося зберегти');
        busy(el('aiSave'), false);
      });
  };

  if (el('aiCheck')) el('aiCheck').onclick = function(){
    el('aiErr').textContent = ''; el('aiOk').textContent = '';
    busy(el('aiCheck'), true);
    api('/settings/ai/check', { method:'POST' })
      .then(function(r){ el('aiOk').textContent = L('Модель відповіла: ') + (r.sample || L('ок')) })
      .catch(function(e){
        var p = e.payload || {};
        el('aiErr').textContent = p.detail || L('Провайдер не відповів');
      })
      .then(function(){ busy(el('aiCheck'), false) });
  };

  if (el('aiOff')) armDelete([el('aiOff')], function(){
    return api('/settings/ai', { method:'DELETE' }).then(pageIntegrations);
  });
}

/**
 * Интеграции.
 *
 * Все CRM на этой странице выглядят одинаково: значок, название,
 * состояние и действия. Раньше Zoho занимала блок втрое больше
 * остальных — не потому что важнее, а потому что её карточка собиралась
 * отдельно. Разный размер читается как разная важность, и человек
 * ищет глазами, где же тут остальные.
 */
/** Адрес панели для карточки Pipedrive. */
function PANEL_URL(){ return location.origin + '/widget/pipedrive' }

/*
 * Карточка подключения.
 *
 * Знак, имя и состояние CRM теперь стоят в заголовке её страницы —
 * здесь остаётся только то, что делают: строки подключений, поля и
 * кнопки. Повторять имя над полями, на которые и так пришли по имени,
 * незачем.
 */
function crmCard(opts){
  return '<div class="card int">' + (opts.body || '') +
    (opts.acts ? '<div class="int-a">' + opts.acts + '</div>' : '') +
    '</div>';
}

/** Плитка витрины: знак, имя, состояние. Нажимается вся, не только знак. */
function crmTile(o){
  /* Та же плитка, что у канала: знак, имя и состояние сверху, белый
     блок с тем, что связка даёт, и действием — снизу. Плитка целиком
     остаётся кнопкой; «Підключити» в ней — подсказка, куда нажать. */
  return '<div class="chcard crm' + (o.st.warn ? ' bd' : '') + '" tabindex="0" role="button" data-crm="' + o.kind + '">' +
    '<div class="top"><div class="chico ' + o.icon + '">' + o.mark + '</div>' +
    '<div style="flex:1 1 0;min-width:0"><div class="nm">' + esc(o.title) + '</div>' +
    '<div class="sub">' + esc(o.st.text) + '</div></div></div>' +
    '<div class="foot"><span class="d' + (o.st.on ? ' ok' : (o.st.warn ? ' bad' : '')) + '"></span>' +
    '<div class="g"><b>' + esc(o.sub) + '</b></div>' +
    '<span class="go' + (o.st.on ? ' ic' : ' solid') + '">' +
      (o.st.on ? icon('gear') : L('Підключити')) + '</span></div></div>';
}

/*
 * Какая CRM открыта.
 *
 * Не отдельный пункт рейла: CRM — это по-прежнему «Інтеграції», просто
 * их настройка живёт на своей странице. Переход по рейлу сбрасывает
 * выбор, иначе человек, нажавший «Інтеграції», снова упирался бы в ту
 * CRM, которую открывал в прошлый раз.
 */
var CRM_OPEN = null;

function crmBack(){
  return '<div class="pg-back"><button class="ghost mini" id="crmBack">← ' +
    L('Всі інтеграції') + '</button></div>';
}

/*
 * Какой вебхук открыт.
 *
 * Устроено как у CRM: витрина и страница одного подключения. Причина
 * та же — настройка вебхука это адрес, ключ, список событий и журнал
 * доставок, и вчетвером они не помещаются в строку списка.
 *
 * Пусто — витрина, 'new' — новый, иначе идентификатор.
 */
var WH_OPEN = null;

/** Секрет, показанный один раз. Живёт до ухода со страницы. */
var WH_SECRET = null;

function whBack(){
  return '<div class="pg-back"><button class="ghost mini" id="whBack">← ' +
    L('Всі інтеграції') + '</button></div>';
}

/** Состояние вебхука одним словом: по нему видно, доходит ли. */
function whState(w){
  if (!w.isActive) return { text:L('вимкнено') };
  if (w.lastError) return { warn:1, text:L('не доходить') };
  return { on:1, text:w.lastOkAt ? L('працює') : L('ще не спрацьовував') };
}

/** Строка витрины. */
function whRow(w){
  var st = whState(w);
  return '<div class="int-row"><div style="min-width:0">' +
    '<div class="int-n">' + esc(w.title || w.url) + '</div>' +
    // Без имени именем служит адрес: показывать его второй раз строкой
    // ниже — это одна и та же строка дважды.
    (w.title ? '<div class="int-s">' + esc(w.url) + '</div>' : '') +
    '<div class="int-s">' + esc(w.events.length) + ' ' + L('подій') +
      (w.lastError ? ' · ' + esc(w.lastError) : '') + '</div>' +
    '</div><div class="int-rb">' +
    '<span class="pill' + (st.on ? ' good' : (st.warn ? ' warn' : '')) + '">' + esc(st.text) + '</span>' +
    '<button class="ghost mini" data-whopen="' + w.id + L('">Налаштувати</button></div></div>');
}

/**
 * Форма вебхука.
 *
 * Адрес и события обязательны, остальное — нет. Свой заголовок стоит
 * под адресом и с пояснением: он нужен тем, у кого перед приложением
 * шлюз, и не нужен всем прочим.
 */
function whForm(w, events){
  var mine = w || { title:'', url:'', events:[], headerName:'', isActive:true };
  var checks = events.map(function(e){
    var on = mine.events.indexOf(e.id) >= 0;
    return '<label class="ntev" style="align-items:flex-start">' +
      '<input type="checkbox" data-whev="' + e.id + '"' + (on ? ' checked' : '') + '> ' +
      '<span><b>' + esc(e.title) + '</b><br>' +
      '<span class="int-s">' + esc(e.hint) + '</span></span></label>';
  }).join('');

  return '<div class="card int">' +
    '<div class="row2">' +
    L('<input id="whName" placeholder="назва: на склад, в аналітику">') +
    L('<input id="whUrl" placeholder="https://firma.com/rozmovio">') + '</div>' +
    L('<div class="hint">Адреса, на яку ми надсилатимемо події. Тільки https і тільки ') +
    L('доступна ззовні: запит іде з нашого сервера, а не з вашого браузера, ') +
    L('тож 127.0.0.1 і адреси вашої локальної мережі сюди не годяться.</div>') +

    '<div class="row2" style="margin-top:9px">' +
    L('<input id="whHName" placeholder="свій заголовок, напр. Authorization">') +
    L('<input id="whHVal" type="password" autocomplete="new-password" placeholder="значення заголовка">') +
    '</div>' +
    L('<div class="hint">Не обовʼязково. Якщо ваш сервер пускає лише запити з певним ') +
    L('заголовком — впишіть його тут, і ми додамо його до кожної події. Це не заміна ') +
    L('підпису: підпис нижче — про те, що подію надіслали справді ми.</div>') +

    L('<div class="pg-sec" style="margin-top:14px"><h3>Події</h3>') + checks + '</div>' +

    '<div class="err" id="whErr"></div></div>';
}

/**
 * Как проверить подпись — кодом, а не словами.
 *
 * Тому, кто принимает вебхук, нужно ровно это: какие заголовки придут и
 * что с ними делать. Пример не переводится: код одинаков на всех
 * языках, а переведённый комментарий внутри него — повод сверять
 * перевод вместо кода.
 */
function whHowTo(){
  var code = [
    'const crypto = require("node:crypto");',
    '',
    '// Тіло саме таким, яким прийшло: до JSON.parse.',
    'const raw = req.rawBody;',
    'const ts  = req.headers["x-rozmovio-timestamp"];',
    'const sig = req.headers["x-rozmovio-signature"];',
    '',
    'const mine = "sha256=" + crypto',
    '  .createHmac("sha256", SECRET)',
    '  .update(ts + "." + raw)',
    '  .digest("hex");',
    '',
    'if (mine !== sig) return res.sendStatus(401);',
    'if (Math.abs(Date.now() / 1000 - Number(ts)) > 300) return res.sendStatus(401);',
    '',
    'res.sendStatus(200);'
  ].join(String.fromCharCode(10));

  return L('<div class="pg-sec"><h3>Як перевірити підпис</h3><div class="card">') +
    L('<div class="int-s" style="white-space:normal">Тіло приходить рядком, і підпис рахується ') +
    L('саме від нього: розібраний і зібраний назад JSON дасть інші байти і інший підпис. ') +
    L('Час у підписі — щоб перехоплений запит не можна було надіслати вдруге: ') +
    L('запити, старші за пʼять хвилин, відкидайте.</div>') +
    '<div class="snip">' + esc(code) + '</div>' +
    L('<div class="int-s" style="white-space:normal;margin-top:10px">Відповідайте 200 одразу, ') +
    L('а роботу робіть у себе в черзі: ми чекаємо відповідь 20 секунд і повторюємо невдалу ') +
    L('доставку пʼять разів зі зростаючою паузою. 404 і 410 вважаємо остаточними — ') +
    L('повторів не буде.</div>') +
    '</div></div>';
}

/** Журнал доставок: подія, код, час, повтор. */
function whLog(rows){
  if (!rows.length) return L('<div class="int-s">Спроб ще не було.</div>');
  return '<table class="tbl"><thead><tr>' +
    L('<th>Подія</th><th>Відповідь</th><th>Спроб</th><th>Коли</th><th></th>') +
    '</tr></thead><tbody>' +
    rows.map(function(r){
      var ok = r.status && r.status >= 200 && r.status < 300;
      return '<tr><td>' + esc(r.event) + '</td>' +
        '<td>' + (r.status ? esc(r.status) : L('немає відповіді')) +
          (r.error && !ok ? ' <span class="int-s">' + esc(r.error) + '</span>' : '') + '</td>' +
        '<td>' + esc(r.tries) + '</td>' +
        '<td>' + esc(fmtTime(r.created_at)) + '</td>' +
        '<td><button class="ghost mini" data-whretry="' + r.id + L('">Повторити</button></td></tr>');
    }).join('') + '</tbody></table>';
}

/* Дата-центры Zoho для выбора перед входом. Пустое значение — общий
   вход через zoho.com: Zoho сама находит зону, если в .com человек
   не вошёл под другой учётной записью. */
var ZOHO_ZONES = [
  ['', L('Дата-центр: автоматично')],
  ['eu', L('Європа — zoho.eu')],
  ['com', L('США — zoho.com')],
  ['in', L('Індія — zoho.in')],
  ['au', L('Австралія — zoho.com.au')],
  ['uk', L('Велика Британія — zoho.uk')],
  ['ca', L('Канада — zohocloud.ca')],
  ['jp', L('Японія — zoho.jp')],
  ['sa', L('Саудівська Аравія — zoho.sa')],
  ['cn', L('Китай — zoho.com.cn')]
];
function zohoZone(){
  try { return localStorage.getItem('rz.zohoZone') || '' } catch (e) { return '' }
}

/**
 * SMS через TurboSMS.
 *
 * Токен клиента: баланс и имя отправителя у него свои. Обратно токен
 * не показывается — только хвост. Имя отправителя вписывается руками,
 * а кнопка проверки показывает, какие имена заведены в TurboSMS и
 * одобрены ли: до одобрения оператор связи подставит общее.
 */
/* Расшифровка голосовых. Ключ свой у каждой компании, как у ИИ:
   голос клиентов уходит в тот сервис, который выбрал владелец. */
function sttSection(st, ai){
  st = st || {};
  var prov = st.provider || 'groq';
  var provs = [['groq', L('Groq — є безкоштовний тариф')], ['openai', 'OpenAI (GPT)'], ['custom', L('Інший сервіс, сумісний з OpenAI')]];
  // Ключ ИИ годится, только когда чат-модель подключена к OpenAI или Groq.
  var aiHost = ai && ai.connected && ai.provider === 'openai' ? String(ai.baseUrl || '') : '';
  var aiFits = /^https:[/][/]api[.](openai|groq)[.]com[/]/.test(aiHost + '/');
  var modes = [['auto', L('Розшифровувати вхідні автоматично')], ['manual', L('Лише за кнопкою під голосовим')], ['off', L('Вимкнено')]];
  var langs = [['', L('Мову визначає сервіс')], ['uk', 'Українська'], ['ru', 'Русский'], ['en', 'English'], ['pl', 'Polski']];
  return L('<div class="pg-sec"><h3>Голосові повідомлення</h3><div class="card">') +
    '<div class="t" style="display:flex;align-items:center;gap:8px">' + L('Розшифровка в текст') +
    (st.connected ? L('<span class="pill good">підключено</span>')
                  : L('<span class="pill">не підключено</span>')) + '</div>' +
    '<div class="s" style="color:var(--t2);line-height:1.7;margin-top:6px">' +
    L('Під голосовим клієнта зʼявляється його текст: розмову можна прочитати, не слухаючи. ') +
    L('Розшифровує зовнішній сервіс за вашим ключем — записи йдуть туди, куди вирішите ви.</div>') +
    L('<div class="fld" style="margin-top:10px"><label>Сервіс</label>') +
    '<select id="sttProv">' + provs.map(function(x){
      return '<option value="' + x[0] + '"' + (prov === x[0] ? ' selected' : '') + '>' + esc(x[1]) + '</option>';
    }).join('') + '</select></div>' +
    '<div class="hint" id="sttHint">' + sttHint(prov) + '</div>' +
    L('<div class="fld" style="margin-top:10px"><label>Ключ API</label>') +
    '<input id="sttKey" type="password" autocomplete="new-password" placeholder="' +
      (st.keyHint ? L('збережено, закінчується на …') + esc(st.keyHint) : L('ключ із кабінету сервісу')) + '"></div>' +
    L('<div class="fld"><label>Адреса сервісу</label>') +
    '<input id="sttUrl" value="' + esc(st.baseUrl || '') + '" placeholder="https://api.groq.com/openai/v1"></div>' +
    L('<div class="fld"><label>Модель</label>') +
    '<input id="sttModel" value="' + esc(st.model || '') + '" placeholder="whisper-large-v3-turbo"></div>' +
    '<div class="acts" style="flex-wrap:wrap">' +
    '<select id="sttMode" style="width:auto;max-width:320px">' + modes.map(function(m){
      return '<option value="' + m[0] + '"' + ((st.mode || 'auto') === m[0] ? ' selected' : '') + '>' + esc(m[1]) + '</option>';
    }).join('') + '</select>' +
    '<select id="sttLang" style="width:auto;max-width:240px">' + langs.map(function(l){
      return '<option value="' + l[0] + '"' + ((st.language || '') === l[0] ? ' selected' : '') + '>' + esc(l[1]) + '</option>';
    }).join('') + '</select>' +
    '<button id="sttSave">' + L('Зберегти') + '</button>' +
    (aiFits ? '<button class="ghost" id="sttAi">' + L('Взяти ключ із налаштувань ШІ') + '</button>' : '') +
    (st.connected ? '<button class="ghost" id="sttDel">' + L('Відключити') + '</button>' : '') +
    '</div><div class="err" id="sttErr"></div></div></div>';
}

/** Что сказать про выбранный сервис: где взять ключ и сколько это стоит. */
function sttHint(prov){
  return prov === 'openai'
    ? L('Ключ: platform.openai.com → API keys. Розшифровка платна — OpenAI рахує за хвилину запису.')
    : prov === 'custom'
    ? L('Підійде будь-який сервіс, що приймає запити так само, як OpenAI: вкажіть його адресу, модель і ключ.')
    : L('Безкоштовно: зареєструйтесь на console.groq.com, створіть ключ у розділі API Keys і вставте його сюди. У безкоштовного тарифу є добовий ліміт.');
}

var STT_PRE = { groq:{ baseUrl:'https://api.groq.com/openai/v1', model:'whisper-large-v3-turbo' },
  openai:{ baseUrl:'https://api.openai.com/v1', model:'gpt-transcribe' } };

function wireStt(){
  /* Смена сервиса подставляет его адрес и модель. У «іншого» поля
     очищаются: чужой адрес в них был бы подсказкой не туда. */
  if (el('sttProv')) el('sttProv').onchange = function(){
    var p = STT_PRE[this.value];
    el('sttUrl').value = p ? p.baseUrl : '';
    el('sttModel').value = p ? p.model : '';
    el('sttHint').textContent = sttHint(this.value);
  };
  if (el('sttAi')) el('sttAi').onclick = function(){
    el('sttErr').textContent = '';
    busy(el('sttAi'), true);
    api('/settings/stt', { method:'PUT', body:{ fromAi: true, mode: el('sttMode').value, language: el('sttLang').value } })
      .then(function(){ toast(L('Розшифровку збережено')); sttLoad(); pageIntegrations() })
      .catch(function(e){
        var p = e.payload || {};
        el('sttErr').textContent = p.detail || L('Не вдалося зберегти');
        busy(el('sttAi'), false);
      });
  };
  if (el('sttSave')) el('sttSave').onclick = function(){
    el('sttErr').textContent = '';
    busy(el('sttSave'), true);
    api('/settings/stt', { method:'PUT', body:{
      apiKey: el('sttKey').value.trim(), baseUrl: el('sttUrl').value.trim(), model: el('sttModel').value.trim(),
      mode: el('sttMode').value, language: el('sttLang').value
    }}).then(function(){ toast(L('Розшифровку збережено')); sttLoad(); pageIntegrations() })
      .catch(function(e){
        var p = e.payload || {};
        el('sttErr').textContent = p.detail || L('Не вдалося зберегти');
        busy(el('sttSave'), false);
      });
  };
  if (el('sttDel')) armDelete([el('sttDel')], function(){
    return api('/settings/stt', { method:'DELETE' }).then(function(){ sttLoad(); pageIntegrations() });
  });
}

function smsSection(sm){
  return L('<div class="pg-sec"><h3>SMS</h3><div class="card">') +
    '<div class="t" style="display:flex;align-items:center;gap:8px">TurboSMS' +
    (sm.connected ? L('<span class="pill good">підключено</span>')
                  : L('<span class="pill">не підключено</span>')) + '</div>' +
    '<div class="s" style="color:var(--t2);line-height:1.7;margin-top:6px">' +
    L('SMS клієнту прямо з діалогу — коли месенджер мовчить або вікно WhatsApp закрите. ') +
    L('Рахунок ваш: ви платите TurboSMS напряму. Відповісти на SMS клієнт сюди не зможе.</div>') +

    L('<div class="row2" style="margin-top:10px"><label class="lbl">Токен</label>') +
    '<input id="smsToken" type="password" autocomplete="new-password" placeholder="' +
      (sm.keyHint ? L('записаний ') + esc(sm.keyHint) + L(' — залиште порожнім, щоб не змінювати')
                  : L('Токен HTTP API')) + '"></div>' +
    L('<div class="hint">У кабінеті TurboSMS: Налаштування API → увімкніть HTTP API і скопіюйте токен.</div>') +

    L('<div class="row2" style="margin-top:9px"><label class="lbl">Відправник</label>') +
    '<input id="smsSender" maxlength="25" placeholder="MyShop" value="' + esc(sm.sender || '') + '"></div>' +
    L('<div class="hint">Імʼя, яке клієнт побачить замість номера. Воно має бути додане й активоване ') +
    L('в кабінеті TurboSMS — інакше TurboSMS відхилить SMS або підставить загальне імʼя.</div>') +

    '<div class="acts" style="margin-top:10px">' +
    L('<button id="smsSave">Зберегти</button>') +
    (sm.connected ? L('<button class="ghost" id="smsCheck">Перевірити звʼязок</button>') +
                    L('<button class="ghost" id="smsOff">Відключити</button>') : '') +
    '</div>' +
    '<div class="err" id="smsErr">' + esc(sm.lastError || '') + '</div>' +
    '<div class="ok" id="smsOk"></div>' +
    '</div></div>';
}

/* Расшифровка голосовых: подключена ли и в каком режиме. Нужна ленте,
   чтобы знать, показывать ли под голосовым кнопку. */
var STT = { ready:false, mode:'off' };
function sttLoad(){
  return api('/settings/stt').then(function(d){
    STT.ready = Boolean(d && d.connected && d.mode !== 'off');
    STT.mode = (d && d.mode) || 'off';
    if (current){ lastThread = null; loadThread() }
    return d;
  }).catch(function(){ return null });
}

function smsLoad(){
  return api('/settings/sms').then(function(d){
    SMS.ready = Boolean(d && d.connected);
    SMS.sender = (d && d.sender) || '';
    if (current) renderComposer(true);
    return d;
  }).catch(function(){ return null });
}

function wireSms(sm){
  el('smsSave').onclick = function(){
    el('smsErr').textContent = ''; el('smsOk').textContent = '';
    busy(el('smsSave'), true);
    api('/settings/sms', { method:'PUT', body:{
      token: el('smsToken').value, sender: el('smsSender').value
    }}).then(function(){ toast(L('TurboSMS збережено')); smsLoad(); pageIntegrations() })
      .catch(function(e){
        var p = e.payload || {};
        el('smsErr').textContent =
          p.error === 'token_required' ? L('Введіть токен HTTP API з кабінету TurboSMS') :
          p.error === 'bad_sender' ? L('Імʼя відправника: від 2 до 25 латинських літер, цифр або знаків . _ & -') :
          p.detail || L('Не вдалося зберегти');
        busy(el('smsSave'), false);
      });
  };

  if (el('smsCheck')) el('smsCheck').onclick = function(){
    el('smsErr').textContent = ''; el('smsOk').textContent = '';
    busy(el('smsCheck'), true);
    api('/settings/sms/check', { method:'POST' })
      .then(function(r){
        var names = (r.senders || []).map(function(x){ return x.name + ' (' + smsSenderState(x.status) + ')' });
        var mine = (r.senders || []).filter(function(x){ return x.name === r.sender })[0];
        el('smsOk').textContent = L('Звʼязок є. Баланс: ') + r.balance +
          (names.length ? L('. Відправники в TurboSMS: ') + names.join(', ') : '');
        if ((r.senders || []).length && !mine)
          el('smsErr').textContent = L('Імені «') + r.sender + L('» немає серед відправників TurboSMS — SMS з ним може не піти.');
      })
      .catch(function(e){
        var p = e.payload || {};
        el('smsErr').textContent = p.detail || L('TurboSMS не відповів');
      })
      .then(function(){ busy(el('smsCheck'), false) });
  };

  if (el('smsOff')) armDelete([el('smsOff')], function(){
    return api('/settings/sms', { method:'DELETE' }).then(function(){ smsLoad(); pageIntegrations() });
  });
}

/** Состояние имени отправителя в TurboSMS — словами. */
function smsSenderState(st){
  return { moderate:L('на модерації'), operator:L('чекає операторів'), national:L('активне'),
           international:L('активне, міжнародний тариф'), revision:L('повернуто на доопрацювання'),
           rejected:L('відхилено') }[st] || st;
}

function pageIntegrations(){
  Promise.all([
    api('/settings/zoho'),
    api('/settings/ai').catch(function(){ return null }),
    api('/settings/crm').catch(function(){ return null }),
    api('/settings/crm/bitrix').catch(function(){ return null }),
    api('/settings/webhooks').catch(function(){ return null }),
    api('/settings/sms').catch(function(){ return null }),
    api('/settings/novaposhta').catch(function(){ return null }),
    api('/settings/stt').catch(function(){ return null })
  ]).then(function(res){
    var stt = res[7] || {};
    var sm = res[5] || {};
    var np = res[6] || { accounts:[] };
    var d = res[0], ai = res[1] || {}, crm = (res[2] && res[2].connections) || [];
    var wh = res[4] || { webhooks:[], events:[] };
    var cset = (res[2] && res[2].settings) || {};
    var list = d.installations || [];
    var bx = null, pd = null;
    crm.forEach(function(c){ if (c.kind === 'bitrix24') bx = c; if (c.kind === 'pipedrive') pd = c });

    // ── Zoho ──────────────────────────────────────────────────────
    var zohoBody = !d.configured
      ? L('<div class="int-s" style="white-space:normal">Підключення ще не налаштоване на сервері: ') +
        L('не задані ключі застосунку Zoho.</div>')
      : list.length
        ? list.map(function(z){
            return '<div class="int-row"><div style="min-width:0">' +
              '<div class="int-n">' + esc(z.org_name || L('Організація Zoho')) + '</div>' +
              '<div class="int-s">' + esc(z.api_domain || '') + ' · id ' + esc(z.zgid) + '</div>' +
              /* Прав не хватает. Подключение при этом рабочее, и «активно»
                 напротив него — правда, из-за которой человек ищет причину
                 где угодно, кроме этого места. */
              (z.stale
                ? L('<div class="int-s" style="white-space:normal;color:var(--warn)">Ця організація ') +
                  L('підключена до появи нових можливостей — товарів, замовлень чи записів розмов: Zoho видала менше прав, ніж треба. ') +
                  L('Натисніть «Увійти через Zoho» тим самим акаунтом — права оновляться.</div>')
                : '') +
              '</div>' +
              '<div class="int-rb">' +
              '<button class="ghost mini" data-zcheck="' + z.id + L('">Перевірити</button>') +
              '<button class="ghost mini" data-zdel="' + z.id + L('">Відключити</button></div></div>');
          }).join('')
        : L('<div class="int-s" style="white-space:normal">Увійдіть під акаунтом Zoho тієї ') +
          L('організації, з якою працюєте: ми попросимо доступ до контактів і лідів — рівно ') +
          L('стільки, щоб знайти клієнта за номером і створити нового.</div>');

    var zoho = crmCard({
      body: zohoBody,
      acts: d.configured
        ? '<button id="zGo">' + (list.length ? L('Підключити ще організацію') : L('Увійти через Zoho')) +
          '</button>' +
          /* Зона выбирается до перехода: на своём экране Zoho выбрать её
             не даёт и спрашивает согласие от той учётной записи, что
             открыта в зоне .com, — даже если нужная организация в Европе. */
          '<select id="zZone" title="' + L('Дата-центр Zoho') + '" style="width:auto;max-width:210px">' +
          ZOHO_ZONES.map(function(z){
            return '<option value="' + z[0] + '"' + (z[0] === zohoZone() ? ' selected' : '') + '>' +
              esc(z[1]) + '</option>';
          }).join('') + '</select>' +
          '<span class="err" id="zErr"></span><span class="ok" id="zOk"></span>' +
          '<div class="hint" style="flex-basis:100%;margin:0">' +
          L('Якщо Zoho відкриває не ту організацію — оберіть свій дата-центр. ') +
          L('Він видно в адресі вашої CRM: crm.zoho.eu — це Європа.') + '</div>'
        : ''
    });

    /* ── Битрикс24 ────────────────────────────────────────────────
       Приложение, а не вебхук: вкладка в карточке клиента ставится
       методом, на который вебхуку отвечают отказом. Вебхук остался
       ссылкой внизу — у кого он настроен, тот ничего не переделывает. */
    var bxa = res[3] || {};

    var bxConnected =
      '<div class="int-row"><div style="min-width:0">' +
      '<div class="int-n">' + esc(bx ? bx.title : bxa.portal) + '</div>' +
      '<div class="int-s">' + (bx && bx.lastError ? esc(bx.lastError)
        : bxa.installed ? L('вкладка Rozmovio стоїть у картках клієнтів, лідів і угод')
        : L('ліди йдуть сюди, вкладки в картці немає')) + '</div>' +
      '</div><div class="int-rb">' +
      (bxa.installed || bxa.webhook ? '<button class="ghost mini" id="bxCheck">' + L('Перевірити') + '</button>' : '') +
      (bx ? '<button class="ghost mini" data-crmdel="' + bx.id + L('">Відключити</button>') : '') +
      '</div></div>' +
      (bxa.installed ? '<div id="bxOl" class="hint" style="margin-top:12px">' + L('Відкриті лінії: завантаження…') + '</div>' : '') +
      (bxa.installed || !bxa.webhook ? '' :
        '<div class="hint">' +
        L('Це підключення вебхуком: воно заводить ліди, але вкладки в картці не дає. ') +
        L('Щоб зʼявилася вкладка, заведіть локальний застосунок нижче.') + '</div>');

    var bxSetup =
      '<ol class="steps">' +
      L('<li>У Бітріксі: <b>Розробникам → Інше → Локальний застосунок</b>.</li>') +
      L('<li><b>Шлях до обробника</b> і <b>початковий шлях для встановлення</b> — ось ця адреса:') +
      ' <code id="bxHnd">' + esc(bxa.handler || '') + '</code> ' +
      '<button class="ghost mini" id="bxCopy">' + L('Скопіювати') + '</button></li>' +
      L('<li>Права: <b>') + esc(bxa.scopes || 'crm, placement, user') +
      L('</b>. Для чатів у відкритих лініях додайте ще <b>imopenlines</b>. ') +
      L('Галочку «Використовувати лише API» не ставте: без інтерфейсу вкладка в картці не зʼявиться.</li>') +
      L('<li>Збережіть застосунок і скопіюйте звідти <b>код застосунку</b> і <b>ключ застосунку</b> сюди.</li>') +
      '</ol>' +
      '<div class="row2" style="margin-top:9px">' +
      L('<input id="bxCid" placeholder="код застосунку">') +
      L('<input id="bxSec" type="password" autocomplete="new-password" placeholder="ключ застосунку">') +
      '<button id="bxSave">' + L('Зберегти ключі') + '</button></div>' +
      (bxa.appSaved
        ? '<div class="hint" id="bxWait">' +
          L('Ключі збережено. Тепер відкрийте застосунок у Бітріксі — він сам скаже нам, що встановлений. ') +
          L('Ця сторінка оновиться сама.') + '</div>'
        : '<div class="hint">' +
          L('Ключі бачить лише сервер: назад ми їх не показуємо навіть вам.') + '</div>');

    var bxBody =
      (bx || bxa.installed ? bxConnected : '') +
      (bxa.installed ? '' : bxSetup) +
      (bx || bxa.installed ? '' :
        '<div class="hint" style="margin-top:10px">' +
        '<a class="lnk" id="bxWhLink">' + L('У мене вже є вхідний вебхук') + '</a></div>' +
        '<div id="bxWhBox" style="display:none">' +
        L('<div class="int-s" style="white-space:normal;margin-top:9px">Вебхук заводить ліди, але ') +
        L('вкладки в картці не дає. У Бітріксі: <b>Розробникам → Інше → Вхідний вебхук</b>, права <b>crm</b>.</div>') +
        '<div class="row2" style="margin-top:9px">' +
        L('<input id="bxUrl" placeholder="https://компанія.bitrix24.ua/rest/1/ключ/">') +
        L('<button id="bxAdd">Підключити</button></div></div>'));

    var bitrix = crmCard({
      body: bxBody,
      acts: '<span class="err" id="bxErr"></span><span class="ok" id="bxOk"></span>'
    });

    // ── Pipedrive ─────────────────────────────────────────────────
    var pdBody = pd
      ? '<div class="int-row"><div style="min-width:0">' +
        '<div class="int-n">' + esc(pd.title) + '</div>' +
        '<div class="int-s">' + (pd.lastError ? esc(pd.lastError) : L('ліди йдуть сюди')) + '</div>' +
        '</div><div class="int-rb">' +
        '<button class="ghost mini" data-crmcheck="' + pd.id + L('">Перевірити</button>') +
        '<button class="ghost mini" data-crmdel="' + pd.id + L('">Відключити</button></div></div>')
      : L('<div class="int-s" style="white-space:normal">Токен — у Pipedrive: ') +
        L('<b>Особисті налаштування → API</b>. Домен компанії видно в адресному рядку.</div>') +
        '<div class="row2" style="margin-top:9px">' +
        L('<input id="pdDom" placeholder="компанія.pipedrive.com">') +
        L('<input id="pdTok" type="password" autocomplete="new-password" placeholder="токен API">') +
        L('<button id="pdAdd">Підключити</button></div>');

    // Панель живёт только у установленного приложения — подключение по
    // токену для неё не годится, это разные вещи.
    var pdPanel = pd
      ? '<div class="hint" style="margin-top:10px">' +
        L('Панель Rozmovio в картці клієнта: створіть застосунок у Pipedrive Developer Hub, ') +
        L('у розділі App extensions додайте Custom panel з адресою ') +
        '<code id="pdurl">' + esc(PANEL_URL()) + '</code> ' +
        '<button class="ghost mini" id="pdcopy">' + L('Скопіювати') + '</button>' +
        L(', а потім натисніть «Встановити застосунок».') + '</div>' +
        '<div class="acts" style="margin-top:8px">' +
        '<button class="ghost" id="pdInstall">' + L('Встановити застосунок') + '</button></div>'
      : '';

    var pipedrive = crmCard({
      body: pdBody + pdPanel,
      acts: '<span class="err" id="pdErr"></span><span class="ok" id="pdOk"></span>'
    });

    // Состояние для плитки: точка, слово и ничего больше.
    var stz = list.length ? { on:1, text:L('підключено') } : { text:L('не підключено') };
    var stb = bxa.installed ? { on:1, text:L('підключено') }
      : bxa.appSaved ? { warn:1, text:L('застосунок не встановлено') }
      : bx ? (bx.status === 'active' ? { on:1, text:L('підключено вебхуком') }
                                     : { warn:1, text:L('потрібно перепідключити') })
      : { text:L('не підключено') };
    var stp = pd
      ? (pd.status === 'active' ? { on:1, text:L('підключено') }
                                : { warn:1, text:L('потрібно перепідключити') })
      : { text:L('не підключено') };

    var pill = function(st){
      return '<span class="pill' + (st.on ? ' good' : (st.warn ? ' warn' : ' soon')) + '">' +
        esc(st.text) + '</span>';
    };

    /* Кому какие настройки. Порядок вывода один и тот же: подключение,
       потом то, что оно умеет. */
    if (CRM_OPEN === 'zoho'){
      pageBox().innerHTML = '<div class="pg">' + crmBack() +
        pageHead('Zoho CRM', L('Листування прямо в картці клієнта.'), pill(stz)) +
        zoho +

        /* Куда уезжает заказ — умение одной этой связки, и стоит оно
           там же, где сама связка. */
        (list.length
          ? L('<div class="pg-sec"><h3>Замовлення з розмови</h3><div class="card">') +
            '<div id="osBox"></div></div></div>'
          : '') +

        (list.length
          ? L('<div class="pg-sec"><h3>Віджет у картці клієнта</h3><div class="card">') +
            L('<div class="int-s" style="white-space:normal;line-height:1.7">Zoho створює віджети ') +
            L('тільки зі своїх налаштувань — програмно їх створити не можна. Це робиться один раз і ') +
            L('займає хвилину.</div>') +
            '<ol class="steps" style="margin-top:10px">' +
            L('<li>У Zoho CRM: <b>Налаштування</b> (шестерня) → <b>Developer Space</b> → ') +
            '<b>Widgets</b> → <b>Create Widget</b>.</li>' +
            L('<li>Імʼя — <b>Rozmovio</b>, тип — <b>Related List</b>, хостинг — <b>External</b>.</li>') +
            L('<li>Base URL — ось ця адреса: <code id="wurl">') + esc(WIDGET_URL()) + '</code> ' +
            L('<button class="ghost mini" id="wcopy">Скопіювати</button></li>') +
            L('<li>Зберегти. Потім <b>Налаштування → Модулі і поля → Контакти → Звʼязані списки</b> ') +
            L('і додати <b>Rozmovio</b>. Те саме для модуля <b>Ліди</b>.</li>') +
            '</ol></div></div>'
          : '') +

        /* Вкладка стоит после виджета: виджет отвечает на вопрос «что
           писал этот клиент», вкладка — «кто сейчас ждёт ответа». Это
           два разных места в Zoho, и ставят их по отдельности. */
        (list.length
          ? L('<div class="pg-sec"><h3>Rozmovio вкладкою в меню Zoho</h3><div class="card">') +
            L('<div class="int-s" style="white-space:normal;line-height:1.7">Усі розмови всередині Zoho CRM — без другого вікна. ') +
            L('Віджет у картці показує листування з одним клієнтом, вкладка — кабінет цілком.</div>') +
            '<ol class="steps" style="margin-top:10px">' +
            L('<li>У Zoho CRM: <b>Налаштування</b> (шестерня) → <b>Customization</b> → ') +
            '<b>Modules and Fields</b> → <b>Web Tabs</b> → <b>+ New Tab</b>.</li>' +
            L('<li>Tab Name — <b>Rozmovio</b>, джерело (Source) — <b>Links</b>.</li>') +
            L('<li>У поле адреси вставте: <code id="wturl">') + esc(ZOHO_TAB_URL()) + '</code> ' +
            L('<button class="ghost mini" id="wtcopy">Скопіювати</button></li>') +
            L('<li>У <b>Web Tab Access</b> позначте профілі, яким вкладку видно, і натисніть <b>Save</b>.</li>') +
            '</ol>' +
            L('<div class="hint" style="margin-top:10px">Перший раз у вкладці треба увійти своєю поштою, як у звичайному кабінеті. ') +
            L('Сповіщення браузера всередині Zoho не приходять: сторінкам у рамці браузер їх не дозволяє.</div>') +
            '</div></div>'
          : '') +
        '</div>';
      wireCrm();
      return;
    }

    if (CRM_OPEN === 'bitrix24'){
      pageBox().innerHTML = '<div class="pg">' + crmBack() +
        pageHead(L('Бітрікс24'), L('Хмара і коробка на своєму сервері.'), pill(stb)) +
        bitrix +
        /* Заказ стоит под подключением: это умение этой связки, и
           настраивают его, глядя на то, какая воронка подключена. */
        /* Пока приложение не открыто в Битриксе, спрашивать у него
           воронки нечем: вместо красного отказа блока просто нет. */
        (bxa.installed || bxa.webhook
          ? L('<div class="pg-sec"><h3>Замовлення з розмови</h3><div class="card">') +
            '<div id="bosBox"></div></div></div>'
          : '') +
        '</div>';
      wireCrm();
      if (el('bosBox')) bosLoad();
      return;
    }

    if (CRM_OPEN === 'pipedrive'){
      pageBox().innerHTML = '<div class="pg">' + crmBack() +
        pageHead('Pipedrive', L('Клієнт і угода у воронці.'), pill(stp)) +
        pipedrive + '</div>';
      wireCrm();
      return;
    }

    if (WH_OPEN){
      var one = null;
      wh.webhooks.forEach(function(w){ if (w.id === WH_OPEN) one = w });
      if (!one && WH_OPEN !== 'new'){ WH_OPEN = null; pageIntegrations(); return }

      pageBox().innerHTML = '<div class="pg">' + whBack() +
        pageHead(one ? (one.title || L('Вебхук')) : L('Новий вебхук'),
          L('Події Rozmovio приходять на вашу адресу. Підпис у заголовку ') +
          '<code>x-rozmovio-signature</code>' + L(': HMAC-SHA256 від часу і тіла запиту.'),
          one ? '<span class="pill' + (whState(one).on ? ' good' : (whState(one).warn ? ' warn' : '')) +
            '">' + esc(whState(one).text) + '</span>' : '') +
        whForm(one, wh.events) +

        (WH_SECRET
          ? L('<div class="card" style="margin-top:12px"><div class="int-n">Ключ підпису</div>') +
            L('<div class="int-s" style="white-space:normal">Показуємо один раз. Збережіть ') +
            L('його зараз: другого разу не буде, буде тільки перевипуск.</div>') +
            '<div class="row2" style="margin-top:8px"><code id="whSec">' + esc(WH_SECRET) + '</code>' +
            L('<button class="ghost mini" id="whCopy">Скопіювати</button></div></div>')
          : '') +

        '<div class="acts" style="margin-top:12px">' +
        '<button id="whSave">' + (one ? L('Зберегти') : L('Створити')) + '</button>' +
        (one
          ? '<button class="ghost" id="whTest">' + L('Перевірити') + '</button>' +
            '<button class="ghost" id="whToggle">' +
              (one.isActive ? L('Вимкнути') : L('Увімкнути')) + '</button>' +
            '<button class="ghost" id="whKey">' + L('Перевипустити ключ') + '</button>' +
            '<button class="ghost" id="whDel">' + L('Видалити') + '</button>'
          : '') +
        '<span class="ok" id="whOk"></span></div>' +

        (one
          ? L('<div class="pg-sec"><h3>Останні спроби</h3><div class="card">') +
            '<div id="whLogBox">' + L('<div class="int-s">Завантажую…</div>') + '</div>' +
            '</div></div>'
          : '') +

        whHowTo() +
        '</div>';

      wireHooks(one, wh.events);
      return;
    }

    pageBox().innerHTML = '<div class="pg">' +
      pageHead(L('Інтеграції'), L('Rozmovio живе поряд з вашою CRM: листування видно в картці ') +
        L('клієнта, а нові звернення перетворюються на ліди.')) +

      /* Страница длинная, а Новая почта и SMS — не CRM: без переходов
         их ищут среди плиток и не находят. */
      '<div class="acts" style="margin:0 0 6px;flex-wrap:wrap">' +
      [['secNp', L('Нова пошта')], ['secSms', 'SMS'], ['secStt', L('Голосові')], ['secWh', L('Вебхуки')]].map(function(j){
        return '<button class="ghost mini" data-jump="' + j[0] + '">' + esc(j[1]) + ' ↓</button>';
      }).join('') + '</div>' +

      '<div class="pg-sec"><h3>CRM</h3><div class="tiles">' +
      crmTile({ kind:'zoho', icon:'zoho', mark:'Z', title:'Zoho CRM',
        sub:L('Листування в картці клієнта'), st:stz }) +
      crmTile({ kind:'bitrix24', icon:'bitrix', mark:'B24', title:L('Бітрікс24'),
        sub:L('Хмара і коробка'), st:stb }) +
      crmTile({ kind:'pipedrive', icon:'pipedrive', mark:'PD', title:'Pipedrive',
        sub:L('Клієнт і угода у воронці'), st:stp }) +
      '</div></div>' +

      /* Поведение связки. Общее для всех CRM, поэтому стоит под
         витриной, а не на странице одной из них: решение принимают,
         когда видят, куда именно поедут карточки. */
      L('<div class="pg-sec"><h3>Що робити з новим клієнтом</h3><div class="card">') +
      '<div class="acts" style="margin-top:0">' +
      '<select id="crmAs" style="max-width:260px">' +
      '<option value="lead"' + (cset.createAs === 'contact' ? '' : ' selected') + '>' +
        L('Заводити лід') + '</option>' +
      '<option value="contact"' + (cset.createAs === 'contact' ? ' selected' : '') + '>' +
        L('Заводити одразу контакт') + '</option></select>' +
      '<label class="ntev"><input type="checkbox" id="crmOwn"' +
        (cset.ownerByEmail ? ' checked' : '') + '> ' +
        L('Ставити відповідальним того, хто взяв чат') + '</label>' +
      L('<button id="crmSave">Зберегти</button></div>') +
      L('<div class="hint">Лід проходить кваліфікацію і стає угодою — так працює відділ продажів. ') +
      L('Там, де пишуть ті, хто вже купує, лід зайвий: картку все одно конвертують руками.<br>') +
      L('Відповідальний шукається за поштою: у CRM імена пишуть як заманеться, а пошта одна. ') +
      L('Немає співробітника з такою поштою — нічого не змінюємо і нікого не заводимо.</div>') +
      '<div class="err" id="crmSetErr"></div></div></div>' +

      /* Доставка и SMS стоят выше вебхуков: их подключает владелец
         магазина, а вебхуки — разработчик, и до них он дойдёт сам. */
      '<div id="secNp">' + npSection(np) + '</div>' +
      '<div id="secSms">' + smsSection(sm) + '</div>' +
      '<div id="secStt">' + sttSection(stt, ai) + '</div>' +

      /* Вебхуки. Не CRM и не плитка: подключений может быть несколько,
         у каждого свой адрес и свой список событий. */
      '<div id="secWh">' +
      L('<div class="pg-sec"><h3>Вебхуки</h3><div class="card">') +
      L('<div class="int-s" style="white-space:normal">Події Rozmovio — нове повідомлення, ') +
      L('зміна статусу, оформлене замовлення — приходять POST-запитом на вашу адресу. ') +
      L('Тіло підписане ключем, який знаєте тільки ви.</div>') +
      (wh.webhooks.length
        ? '<div style="margin-top:10px">' + wh.webhooks.map(whRow).join('') + '</div>'
        : '') +
      '<div class="acts"><button class="ghost" id="whNew">' + L('Додати вебхук') + '</button></div>' +
      '</div></div></div>' +

      aiSection(ai) +
      '</div>';

    if (el('whNew')) el('whNew').onclick = function(){
      WH_OPEN = 'new'; WH_SECRET = null; pageIntegrations();
    };
    Array.prototype.forEach.call(pageBox().querySelectorAll('[data-whopen]'), function(b){
      b.onclick = function(){ WH_OPEN = b.dataset.whopen; WH_SECRET = null; pageIntegrations() };
    });

    // Плитка открывается вся: попадать в маленький знак пальцем на
    // телефоне — работа, которой человек не просил.
    Array.prototype.forEach.call(pageBox().querySelectorAll('[data-crm]'), function(t){
      var go = function(){ CRM_OPEN = t.dataset.crm; pageIntegrations() };
      t.onclick = go;
      t.onkeydown = function(e){
        if (e.key === 'Enter' || e.key === ' '){ e.preventDefault(); go() }
      };
    });

    el('crmSave').onclick = function(){
      el('crmSetErr').textContent = '';
      busy(el('crmSave'), true);
      api('/settings/crm-behaviour', { method:'PATCH', body:{
        createAs: el('crmAs').value, ownerByEmail: el('crmOwn').checked
      }}).then(function(){ toast(L('Збережено')); pageIntegrations() })
        .catch(function(e){
          var p = e.payload || {};
          el('crmSetErr').textContent = p.detail || L('Не вдалося зберегти');
          busy(el('crmSave'), false);
        });
    };

    wireAi(ai);
    wireSms(sm);
    wireStt();
    Array.prototype.forEach.call(pageBox().querySelectorAll('[data-jump]'), function(b){
      b.onclick = function(){
        var t = el(b.dataset.jump);
        if (t) t.scrollIntoView({ behavior:'smooth', block:'start' });
      };
    });
    wireNpSettings(np);
  }).catch(sErr);
}

/*
 * Живые части страницы вебхука.
 *
 * Отдельной функцией, а не внутри рендера: страница перерисовывается
 * после каждого сохранения, и обработчики должны навешиваться заново,
 * а не копиться на старых узлах.
 */
function wireHooks(one, events){
  if (el('whBack')) el('whBack').onclick = function(){
    WH_OPEN = null; WH_SECRET = null; pageIntegrations();
  };
  if (!el('whSave')) return;

  if (one){
    el('whName').value = one.title || '';
    el('whUrl').value = one.url || '';
    el('whHName').value = one.headerName || '';
    // Значение чужого ключа мы не знаем и показать не можем: пустое
    // поле здесь означает «не трогати», а не «стерти».
    if (one.hasHeader) el('whHVal').placeholder = L('збережено, введіть нове щоб змінити');
  }

  if (el('whCopy')) el('whCopy').onclick = function(){ copyText(WH_SECRET || '') };

  var picked = function(){
    var out = [];
    Array.prototype.forEach.call(document.querySelectorAll('[data-whev]'), function(c){
      if (c.checked) out.push(c.dataset.whev);
    });
    return out;
  };

  var body = function(){
    var b = {
      title: el('whName').value.trim(),
      url: el('whUrl').value.trim(),
      events: picked()
    };
    var hn = el('whHName').value.trim(), hv = el('whHVal').value;
    // Заголовок правим только тогда, когда его правда трогали: иначе
    // сохранение имени вебхука стирало бы чужой ключ.
    if (hn || hv || (one && one.hasHeader && !hn)){ b.headerName = hn; b.headerValue = hv }
    return b;
  };

  var why = function(e){
    var p = (e && e.payload) || {};
    return p.detail || (p.error === 'no_events' ? L('Виберіть хоча б одну подію')
      : L('Не вдалося зберегти'));
  };

  el('whSave').onclick = function(){
    el('whErr').textContent = '';
    var b = body();
    if (!b.events.length){ el('whErr').textContent = L('Виберіть хоча б одну подію'); return }
    busy(el('whSave'), true);

    var go = one
      ? api('/settings/webhooks/' + one.id, { method:'PATCH', body: b })
      : api('/settings/webhooks', { method:'POST', body: b });

    go.then(function(r){
      if (r && r.secret){ WH_SECRET = r.secret; WH_OPEN = r.id }
      toast(L('Збережено'));
      pageIntegrations();
    }).catch(function(e){
      el('whErr').textContent = why(e);
      busy(el('whSave'), false);
    });
  };

  if (!one) return;

  el('whTest').onclick = function(){
    el('whErr').textContent = '';
    busy(el('whTest'), true);
    api('/settings/webhooks/' + one.id + '/test', { method:'POST' })
      .then(function(r){
        if (r.error) el('whErr').textContent = r.error;
        else toast(L('Відповів ') + r.status);
        whLogLoad(one.id);
      })
      .catch(function(e){ el('whErr').textContent = why(e) })
      .then(function(){ busy(el('whTest'), false) });
  };

  el('whToggle').onclick = function(){
    busy(el('whToggle'), true);
    api('/settings/webhooks/' + one.id, { method:'PATCH', body:{ isActive: !one.isActive } })
      .then(function(){ pageIntegrations() })
      .catch(function(e){ el('whErr').textContent = why(e); busy(el('whToggle'), false) });
  };

  el('whKey').onclick = function(){
    busy(el('whKey'), true);
    api('/settings/webhooks/' + one.id + '/secret', { method:'POST' })
      .then(function(r){ WH_SECRET = r.secret; pageIntegrations() })
      .catch(function(e){ el('whErr').textContent = why(e); busy(el('whKey'), false) });
  };

  // Удаление — в два нажатия, как и везде: события перестают приходить
  // сразу, и «упс» здесь стоит чужой сломанной интеграции.
  armDelete([el('whDel')], function(){
    return api('/settings/webhooks/' + one.id, { method:'DELETE' })
      .then(function(){ WH_OPEN = null; WH_SECRET = null; toast(L('Видалено')); pageIntegrations() });
  });

  whLogLoad(one.id);
}

/** Журнал: грузится отдельно от страницы — он нужен не сразу и не всем. */
function whLogLoad(id){
  if (!el('whLogBox')) return;
  api('/settings/webhooks/' + id + '/deliveries').then(function(d){
    if (!el('whLogBox')) return;
    el('whLogBox').innerHTML = whLog(d.deliveries || []);
    Array.prototype.forEach.call(el('whLogBox').querySelectorAll('[data-whretry]'), function(b){
      b.onclick = function(){
        busy(b, true);
        api('/settings/webhooks/' + id + '/deliveries/' + b.dataset.whretry + '/retry',
            { method:'POST' })
          .then(function(){ toast(L('Поставлено в чергу')); setTimeout(function(){ whLogLoad(id) }, 1500) })
          .catch(function(){ busy(b, false) });
      };
    });
  }).catch(function(){
    if (el('whLogBox')) el('whLogBox').innerHTML = L('<div class="int-s">Журнал недоступний.</div>');
  });
}

/*
 * Живые части страницы CRM.
 *
 * Одна на все три: кнопки проверки и отключения у них общие, а то, чего
 * на странице нет, просто не находится — проверка на наличие дешевле,
 * чем три почти одинаковых куска.
 */
var BX_T = null;

/* ── Открытые линии Битрикса ──────────────────────────────────────
   Блок внутри карточки подключения: выбрать линию и включить. Сам
   коннектор регистрируется на сервере в момент включения, поэтому
   отдельного шага «установить коннектор» у человека нет. */
function olLoad(){
  if (!el('bxOl')) return;
  api('/settings/crm/bitrix/openlines').then(olPaint).catch(function(){
    if (el('bxOl')) el('bxOl').textContent = L('Відкриті лінії: Бітрікс не відповів');
  });
}

function olPaint(d){
  var box = el('bxOl');
  if (!box) return;
  box.className = '';
  var head = '<div class="int-n" style="margin-bottom:4px">' + L('Відкриті лінії') + '</div>';
  var about = '<div class="hint" style="margin:0 0 10px">' +
    L('Повідомлення клієнтів з усіх каналів Rozmovio зʼявляються чатами в месенджері Бітрікса, ') +
    L('а відповідь оператора звідти йде клієнту в той самий канал.') + '</div>';

  if (!d || !d.ready){ box.innerHTML = ''; return }
  if (!d.scope){
    box.innerHTML = head + about + '<div class="hint" style="margin:0">' +
      L('Застосунку бракує права <b>Відкриті лінії (imopenlines)</b>. ') +
      L('Додайте його в картці застосунку в Бітріксі, натисніть «Перевстановити» і поверніться сюди.') + '</div>';
    return;
  }

  var lines = d.lines || [];
  var cur = null;
  lines.forEach(function(l){ if (d.on && l.id === d.line) cur = l });

  var pick = lines.length
    ? '<select id="olLine" style="width:auto;max-width:260px">' + lines.map(function(l){
        return '<option value="' + l.id + '"' + (l.id === d.line ? ' selected' : '') + '>' +
          esc(l.name || (L('Лінія ') + l.id)) + (l.active ? '' : L(' (вимкнена)')) + '</option>';
      }).join('') + '</select>'
    : '<span class="hint" style="margin:0">' + L('У Бітріксі ще немає відкритих ліній — створіть лінію в Контакт-центрі.') + '</span>';

  box.innerHTML = head + about +
    (d.on ? '<div class="int-s" style="margin-bottom:8px">' + L('Увімкнено: ') +
      esc(cur ? (cur.name || (L('Лінія ') + cur.id)) : (L('Лінія ') + d.line)) + '</div>' : '') +
    '<div class="acts" style="flex-wrap:wrap">' + pick +
    (lines.length ? '<button id="olGo">' + (d.on ? L('Змінити лінію') : L('Увімкнути')) + '</button>' : '') +
    (d.on ? '<button class="ghost" id="olOff">' + L('Вимкнути') + '</button>' : '') +
    '</div>' +
    '<div class="err" id="olErr">' + (d.error ? esc(d.error) : '') + '</div>' +
    '<div class="hint" style="margin:8px 0 0">' +
    L('Відповіді, написані в кабінеті Rozmovio, у чаті Бітрікса не показуються. ') +
    L('Файли клієнта приходять позначкою без самого файлу.') + '</div>';

  if (el('olGo')) el('olGo').onclick = function(){
    el('olErr').textContent = '';
    busy(el('olGo'), true);
    api('/settings/crm/bitrix/openlines', { method:'POST', body:{ line: Number(el('olLine').value) } })
      .then(function(){ toast(L('Відкриту лінію підключено')); olLoad() })
      .catch(function(e){
        var p = e.payload || {};
        el('olErr').textContent = p.detail || L('Не вдалося підключити лінію');
        busy(el('olGo'), false);
      });
  };
  if (el('olOff')) el('olOff').onclick = function(){
    busy(el('olOff'), true);
    api('/settings/crm/bitrix/openlines', { method:'DELETE' })
      .then(function(){ toast(L('Відкриту лінію вимкнено')); olLoad() })
      .catch(function(){ busy(el('olOff'), false) });
  };
}

/** Ждём, пока приложение откроют в Битриксе: он скажет нам сам. */
function bxWatch(){
  if (BX_T) clearTimeout(BX_T);
  BX_T = setTimeout(function(){
    if (!el('bxWait')) return;
    api('/settings/crm/bitrix').then(function(s){
      if (!el('bxWait')) return;
      if (s && s.installed){ toast(L('Бітрікс підключено')); pageIntegrations(); return }
      bxWatch();
    }).catch(function(){ bxWatch() });
  }, 4000);
}

function wireCrm(){
  if (el('crmBack')) el('crmBack').onclick = function(){ CRM_OPEN = null; pageIntegrations() };

  // Строка ответа своя у каждой CRM, и на чужой странице её нет.
  var say = function(id, text){ if (el(id)) el(id).textContent = text };

  if (el('osBox')) osLoad().catch(function(e){
      if (el('osBox')) el('osBox').innerHTML = '<div class="err">' + esc(ordWhy(e)) + '</div>';
    });

    if (S.zohoNote){ say('zOk', S.zohoNote); S.zohoNote = null }
    if (S.zohoError){ say('zErr', S.zohoError); S.zohoError = null }

    if (el('zZone')) el('zZone').onchange = function(){
      try { localStorage.setItem('rz.zohoZone', this.value) } catch (e) {}
    };

    if (el('zGo')) el('zGo').onclick = function(){
      busy(el('zGo'), true);
      var zone = el('zZone') ? el('zZone').value : '';
      api('/settings/zoho/start' + (zone ? '?zone=' + encodeURIComponent(zone) : ''))
        .then(function(r){ if (!leave(r.url)) busy(el('zGo'), false) })
        .catch(function(){
          busy(el('zGo'), false);
          say('zErr', L('Не вдалося почати підключення'));
        });
    };

    if (el('wcopy')) el('wcopy').onclick = function(){
      copyText(el('wurl').textContent);
    };
    if (el('wtcopy')) el('wtcopy').onclick = function(){
      copyText(el('wturl').textContent);
    };

    Array.prototype.forEach.call(pageBox().querySelectorAll('[data-zcheck]'), function(b){
      b.onclick = function(){
        busy(b, true);
        say('zErr', ''); say('zOk', '');
        api('/settings/zoho/' + b.dataset.zcheck + '/check', { method:'POST' })
          .then(function(r){
            say('zOk', L('Звʼязок є') + (r.user ? L(', увійшли як ') + r.user : ''));
            pageIntegrations();
          })
          .catch(function(e){
            var p = e.payload || {};
            say('zErr', p.error === 'token_rejected'
              ? L('Zoho більше не приймає доступ: ') + (p.detail || '') + L('. Підключіть заново.')
              : L('Не вдалося перевірити'));
            busy(b, false);
          });
      };
    });

    armDelete(pageBox().querySelectorAll('[data-zdel]'), function(b){
      return api('/settings/zoho/' + b.dataset.zdel, { method:'DELETE' }).then(pageIntegrations);
    });

    // ── Битрикс и Pipedrive: подключение, проверка, отключение ────
    if (el('bxAdd')) el('bxAdd').onclick = function(){
      el('bxErr').textContent = '';
      busy(el('bxAdd'), true);
      api('/settings/crm', { method:'POST', body:{ kind:'bitrix24', webhook: el('bxUrl').value } })
        .then(function(r){ toast(L('Бітрікс підключено') + (r.who ? ': ' + r.who : '')); pageIntegrations() })
        .catch(function(e){
          var p = e.payload || {};
          el('bxErr').textContent = p.detail || L('Не вдалося підключити');
          busy(el('bxAdd'), false);
        });
    };

    if (el('pdAdd')) el('pdAdd').onclick = function(){
      el('pdErr').textContent = '';
      busy(el('pdAdd'), true);
      api('/settings/crm', { method:'POST', body:{
        kind:'pipedrive', domain: el('pdDom').value, token: el('pdTok').value
      }})
        .then(function(r){ toast(L('Pipedrive підключено') + (r.who ? ': ' + r.who : '')); pageIntegrations() })
        .catch(function(e){
          var p = e.payload || {};
          el('pdErr').textContent = p.detail || L('Не вдалося підключити');
          busy(el('pdAdd'), false);
        });
    };

    if (el('bxCopy')) el('bxCopy').onclick = function(){ copyText(el('bxHnd').textContent) };

    if (el('bxWhLink')) el('bxWhLink').onclick = function(){
      el('bxWhBox').style.display = 'block';
      el('bxWhLink').style.display = 'none';
    };

    if (el('bxSave')) el('bxSave').onclick = function(){
      el('bxErr').textContent = '';
      busy(el('bxSave'), true);
      api('/settings/crm/bitrix/app', { method:'POST', body:{
        clientId: el('bxCid').value.trim(), clientSecret: el('bxSec').value.trim()
      }})
        .then(function(){ toast(L('Ключі збережено')); pageIntegrations() })
        .catch(function(e){
          var p = e.payload || {};
          el('bxErr').textContent = p.detail || L('Не вдалося зберегти ключі');
          busy(el('bxSave'), false);
        });
    };

    if (el('bxCheck')) el('bxCheck').onclick = function(){
      busy(el('bxCheck'), true);
      el('bxErr').textContent = ''; el('bxOk').textContent = '';
      api('/settings/crm/bitrix/check', { method:'POST' })
        .then(function(r){
          el('bxOk').textContent = L('Звʼязок є') + (r.who ? ': ' + r.who : '');
          pageIntegrations();
        })
        .catch(function(e){
          var p = e.payload || {};
          el('bxErr').textContent = p.detail || L('Бітрікс не відповів');
          busy(el('bxCheck'), false);
        });
    };

    // Установка происходит не у нас: человек в этот момент в Битриксе,
    // и возвращаться сюда нажимать «готово» он не должен.
    if (el('bxWait')) bxWatch();
    if (el('bxOl')) olLoad();

    if (el('pdcopy')) el('pdcopy').onclick = function(){ copyText(el('pdurl').textContent) };

    if (el('pdInstall')) el('pdInstall').onclick = function(){
      busy(el('pdInstall'), true);
      api('/settings/pipedrive/start')
        .then(function(r){ if (!leave(r.url)) busy(el('pdInstall'), false) })
        .catch(function(e){
          var p = e.payload || {};
          el('pdErr').textContent = p.error === 'app_not_configured'
            ? L('Застосунок Pipedrive ще не налаштований на сервері')
            : L('Не вдалося почати встановлення');
          busy(el('pdInstall'), false);
        });
    };

    Array.prototype.forEach.call(pageBox().querySelectorAll('[data-crmcheck]'), function(b){
      b.onclick = function(){
        busy(b, true);
        api('/settings/crm/' + b.dataset.crmcheck + '/check', { method:'POST' })
          .then(function(r){ toast(L('Звʼязок є') + (r.who ? ': ' + r.who : '')); pageIntegrations() })
          .catch(function(e){
            var p = e.payload || {};
            alertLine(p.detail || L('CRM не відповіла'));
            busy(b, false);
          });
      };
    });

    armDelete(pageBox().querySelectorAll('[data-crmdel]'), function(b){
      return api('/settings/crm/' + b.dataset.crmdel, { method:'DELETE' }).then(pageIntegrations);
    });
}

/** Копирование с запасным способом: буфер недоступен без https. */
function copyText(text){
  /* Внутри рамки Zoho буфер обмена закрыт: браузер отдаёт его только
     странице верхнего уровня. Отказ приходит не исключением, а
     отклонённым обещанием — без запасного пути кнопка молча ничего не
     делала бы, а человек вставлял бы в Zoho то, что скопировал раньше. */
  if (navigator.clipboard && navigator.clipboard.writeText){
    navigator.clipboard.writeText(text)
      .then(function(){ toast(L('Скопійовано')) })
      .catch(function(){ copyTextOld(text) });
    return;
  }
  copyTextOld(text);
}

function copyTextOld(text){
  var t = document.createElement('textarea');
  t.value = text; document.body.appendChild(t); t.select();
  document.execCommand('copy'); document.body.removeChild(t);
  toast(L('Скопійовано'));
}

/* ── Подключение Facebook: Messenger и Instagram ──────────────────
   Возврат из Facebook приходит на адрес приложения с меткой в хвосте
   ссылки: там либо идентификатор выбора страниц, либо причина отказа.
   Разбирается один раз при запуске, метка из адресной строки убирается,
   чтобы обновление страницы не пыталось подключить то же самое снова. */

var META_ERRORS = {
  cancelled:L('Вхід через Facebook скасовано.'),
  state:L('Посилання застаріло — натисніть «Увійти через Facebook» ще раз.'),
  exchange:L('Facebook не підтвердив вхід. Спробуйте ще раз.'),
  unavailable:L('Підключення Facebook ще не увімкнено на сервері.')
};

/**
 * Возврат из Pipedrive после разрешения.
 *
 * Их страница возвращает нас с одноразовым номером установки: токены
 * лежат на сервере, в адресе только номер. Привязываем к компании и
 * сразу чистим адресную строку, чтобы обновление страницы не пыталось
 * установить то же самое второй раз.
 */
function readPipedriveHash(){
  var h = location.hash || '';
  var ok = h.match(/pipedrive=([a-z0-9-]+)/i);
  var err = h.indexOf('pipedrive-error=') >= 0;
  if (!ok && !err) return;
  history.replaceState(null, '', location.pathname + location.search);

  // Возвращаемся на страницу той CRM, из которой уходили: человек ушёл
  // с неё и ждёт ответа именно о ней.
  CRM_OPEN = 'pipedrive';

  if (err){
    S.zohoError = h.indexOf('pipedrive-error=state') >= 0
      ? L('Посилання застаріло — натисніть «Встановити Pipedrive» ще раз.')
      : L('Pipedrive не підтвердив встановлення');
    setView('integrations');
    return;
  }

  api('/settings/pipedrive/attach', { method:'POST', body:{ installId: ok[1] } })
    .then(function(){ S.zohoNote = L('Застосунок Pipedrive встановлено'); setView('integrations') })
    .catch(function(e){
      /* Номер установки из чужого письма: сервер знает, кто её начинал,
         и к этой компании она не относится. Говорим прямо, а не
         «застаріло» — застарелое человек пробует ещё раз, а чужое
         должно насторожить. */
      S.zohoError = e && e.payload && e.payload.error === 'install_not_yours'
        ? L('Це встановлення належить іншому акаунту. Почніть установку у себе.')
        : L('Встановлення застаріло — почніть заново');
      setView('integrations');
    });
}

var ZOHO_ERRORS = {
  cancelled:L('Підключення Zoho скасовано.'),
  state:L('Посилання застаріло — натисніть «Увійти через Zoho» ще раз.'),
  exchange:L('Zoho не підтвердила доступ. Спробуйте ще раз.'),
  /* Повторювати тут нічого: Zoho відмовляє, поки зона цієї організації
     не відкрита з нашого боку. Людині треба написати нам, а не тиснути
     кнопку далі. */
  client:L('Ваша організація Zoho живе в іншому дата-центрі, і він поки не відкритий. Напишіть нам — відкриємо, це швидко.'),
  server:L('Zoho повернула невідому адресу сервера. Напишіть нам.'),
  org:L('Zoho не віддала відомості про організацію. Перевірте права акаунта.')
};

/**
 * Переход по ссылке из оповещения.
 *
 * В группу и в пуш уходит адрес вида #chat=<id>: человек нажимает на
 * оповещение и попадает в тот самый диалог, а не на главную, где ещё
 * надо найти, о чём было оповещение.
 */
function readNotifyHash(){
  var h = location.hash || '';
  var chat = h.match(/chat=([0-9a-f-]+)/i);
  var view = h.match(/view=([a-z]+)/i);
  if (!chat && !view) return false;
  history.replaceState(null, '', location.pathname + location.search);
  if (chat){ setView('chats'); openConv(chat[1]); return true }
  if (VIEWS[view[1]]) setView(view[1]);
  return true;
}

function readMetaHash(){
  var h = location.hash || '';

  // Возврат из Zoho: отдельная ветка, но разбирается там же — всё,
  // что приходит хвостом ссылки, должно сниматься в одном месте.
  var zok = h.indexOf('zoho=ok') >= 0;
  var zerr = h.match(/zoho-error=([a-z]+)/);
  if (zok || zerr){
    S.zohoNote = zok ? L('Організація Zoho підключена.') : null;
    S.zohoError = zerr ? (ZOHO_ERRORS[zerr[1]] || L('Не вдалося підключити Zoho')) : null;
    history.replaceState(null, '', location.pathname);
    CRM_OPEN = 'zoho';
    setView('integrations');
    return true;
  }

  var m = h.match(/meta-pick=([0-9a-f-]+)/);
  var e = h.match(/meta-error=([a-z]+)/);
  if (!m && !e) return false;
  if (m) S.metaPick = m[1];
  if (e) S.metaError = META_ERRORS[e[1]] || L('Не вдалося підключити Facebook');
  history.replaceState(null, '', location.pathname);
  // Раньше здесь открывалась модалка настроек, теперь это раздел.
  setView('channels');
  return true;
}

function startMeta(){
  busy(el('metaGo'), true);
  api('/settings/channels/meta/start')
    .then(function(r){ if (!leave(r.url)) busy(el('metaGo'), false) })
    .catch(function(e){
      busy(el('metaGo'), false);
      var p = (e && e.payload) || {};
      el('metaErr').textContent = p.error === 'meta_unavailable'
        ? META_ERRORS.unavailable : L('Не вдалося почати вхід');
    });
}

function showMetaPick(id){
  var box = el('metaBody');
  box.innerHTML = L('<div class="empty">Завантажую сторінки...</div>');
  api('/settings/channels/meta/pick/' + id).then(function(d){
    var pages = d.pages || [];
    var cm = d.comments || {};
    if (!pages.length){
      S.metaPick = null;
      box.innerHTML = L('<div class="err">У цього акаунта Facebook немає сторінок, або під час входу ') +
        L('не позначена жодна. Натисніть «Увійти через Facebook» і на кроці вибору позначте потрібні сторінки.</div>') +
        L('<div class="row2" style="margin-top:10px"><button id="metaGo">Увійти через Facebook</button></div>');
      el('metaGo').onclick = startMeta;
      return;
    }
    box.innerHTML = L('<div class="hint">Позначте, що підключити:</div>') +
      pages.map(function(p){
        return '<div class="item"><div><div class="t">' + esc(p.name) + '</div>' +
          '<div class="s"><label><input type="checkbox" data-mp="' + esc(p.id) + '" data-k="messenger" checked> Messenger</label>' +
          (p.instagram
            ? ' &nbsp; <label><input type="checkbox" data-mp="' + esc(p.id) + '" data-k="instagram" checked> Instagram' +
              (p.instagram.username ? ' @' + esc(p.instagram.username) : '') + '</label>'
            : L(' &nbsp; <span class="muted">Instagram до сторінки не привʼязаний</span>')) +
          /* Комментарии по умолчанию не отмечены: это отдельная лента и
             отдельная работа, и включать её молча за человека незачем.
             А предлагаем их только тому входу, которому Meta выдала на
             них разрешения: канал без разрешений выглядит подключённым
             и молчит, и человек ищет поломку у себя. */
          (cm.page || (cm.instagram && p.instagram)
            ? '<div style="margin-top:4px">' +
              (cm.page
                ? L('<label><input type="checkbox" data-mp="') + esc(p.id) +
                  L('" data-k="messengerComments"> Коментарі під постами</label>')
                : '') +
              (cm.instagram && p.instagram
                ? L(' &nbsp; <label><input type="checkbox" data-mp="') + esc(p.id) +
                  L('" data-k="instagramComments"> Коментарі в Instagram</label>')
                : '') +
              '</div>'
            : '') +
          '</div></div></div>';
      }).join('') +
      (cm.page || cm.instagram ? ''
        : L('<div class="hint" style="margin-top:8px">Коментарі поки недоступні: Meta ще не видала Rozmovio дозвіл на них.</div>')) +
      L('<div class="row2" style="margin-top:10px"><button id="metaSave">Підключити вибране</button></div>') +
      '<div class="err" id="metaErr"></div>';
    if (S.metaError){ el('metaErr').textContent = S.metaError; S.metaError = null; }
    el('metaSave').onclick = function(){
      var sel = {};
      Array.prototype.forEach.call(box.querySelectorAll('[data-mp]'), function(c){
        sel[c.dataset.mp] = sel[c.dataset.mp] || { id: c.dataset.mp };
        sel[c.dataset.mp][c.dataset.k] = c.checked;
      });
      busy(el('metaSave'), true);
      api('/settings/channels/meta/pick/' + id, { method:'POST',
        body:{ pages: Object.keys(sel).map(function(k){ return sel[k] }) } })
        .then(function(r){
          var bad = (r.results || []).filter(function(x){ return !x.ok });
          S.metaPick = bad.length ? id : null;
          var ok = (r.results || []).length - bad.length;
          toast(ok ? L('Підключено каналів: ') + ok : L('Нічого не підключено'));
          if (bad.length){
            S.metaError = bad.map(function(x){ return x.page + ': ' + x.error }).join('; ');
          }
          tabChannels();
        })
        .catch(function(){ busy(el('metaSave'), false); el('metaErr').textContent = L('Не вдалося підключити') });
    };
  }).catch(function(){
    S.metaPick = null;
    box.innerHTML = L('<div class="err">Вибір сторінок застарів (15 хвилин). Увійдіть через Facebook ще раз.</div>') +
      L('<div class="row2" style="margin-top:10px"><button id="metaGo">Увійти через Facebook</button></div>');
    el('metaGo').onclick = startMeta;
  });
}

function errLabel(e){
  var r = (e && e.reason) || '';
  if (r === 'session_revoked') return L('сеанс завершено в Telegram — підключіть номер заново');
  if (r === 'token_revoked') return L('токен бота відкликано — підключіть заново');
  /* Самая частая поломка официального WhatsApp, и самая незаметная:
     входящі приходять, а вихідні червоніють. Пишем не «нет прав», а
     что именно сделать — права отмечают галочками, и человеку надо
     знать, какую он не отметил. */
  if (r === 'wa_no_send_permission')
    return L('у маркера немає права надсилати — згенеруйте його заново з whatsapp_business_messaging');
  if (r === 'prom_bad_token') return L('Prom.ua не приймає токен — підключіть канал заново');
  if (r === 'prom_no_access') return L('у токена Prom.ua немає доступу до чату — видайте його в кабінеті Prom.ua');
  if (r.indexOf('prom_') === 0) return L('Prom.ua не відповідає: ') + ((e && e.detail) || r);
  if (r === 'rozetka_bad_login') return L('Rozetka не приймає логін або пароль — підключіть канал заново');
  if (r.indexOf('rozetka_') === 0) return L('Rozetka не відповідає: ') + ((e && e.detail) || r);
  if (r === 'bad_key') return L('ключ партнера не підійшов — перевірте його в кабінеті');
  if (r === 'refused') return L('партнер відмовив — подробиці в кабінеті партнера');
  return L('помилка: ') + (typeof e === 'string' ? e : JSON.stringify(e));
}

/* Вход в номерной Telegram. Сервер отдаёт готовую картинку QR,
   страница только опрашивает состояние раз в полторы секунды. */
var TGU = { id:null, timer:null };

function startTgUser(name){
  var box = el('uqrbox');
  if (TGU.timer) clearTimeout(TGU.timer);
  box.innerHTML = L('<div class="qrwrap"><div class="empty">Готую QR-код...</div></div>');
  busy(el('uqr'), true);
  api('/settings/channels/telegram-user/start', { method:'POST', body:{ displayName: name } })
    .then(function(r){ TGU.id = r.loginId; pollTgUser() })
    .catch(function(e){
      busy(el('uqr'), false);
      var p = (e && e.payload) || {};
      box.innerHTML = '<div class="err">' + (p.error === 'mtproto_unavailable'
        ? L('Номерний Telegram ще не увімкнений на сервері.') : L('Не вдалося почати вхід.')) + '</div>';
    });
}

function pollTgUser(){
  var box = el('uqrbox');
  if (!box || !TGU.id) return;
  var id = TGU.id;
  api('/settings/channels/telegram-user/login/' + id).then(function(st){
    if (TGU.id !== id || !el('uqrbox')) return;
    if (st.state === 'qr' && st.qrSvg) {
      box.innerHTML = '<div class="qrwrap"><div class="qr">' + st.qrSvg + '</div><ol class="steps">' +
        L('<li>Відкрийте Telegram на телефоні</li>') +
        L('<li><b>Налаштування → Пристрої → Підключити пристрій</b></li>') +
        L('<li>Наведіть камеру на цей код</li></ol></div>') +
        L('<div class="hint">Код оновлюється кожні півхвилини — це нормально.</div>');
    } else if (st.state === 'password') {
      if (!el('upw')) {
        box.innerHTML = '<div class="qrwrap"><div>' +
          L('<div class="t">На акаунті увімкнено хмарний пароль</div>') +
          '<div class="hint" id="uphint"></div>' +
          L('<div class="row2"><input id="upw" type="password" placeholder="Хмарний пароль Telegram" autocomplete="off">') +
          L('<button id="upwgo">Увійти</button></div>') +
          '<div class="err" id="upwerr"></div>' +
          L('<div class="hint">Пароль передається в Telegram і ніде в нас не зберігається.</div></div></div>');
        el('upwgo').onclick = function(){
          var pw = el('upw').value;
          if (!pw) return;
          busy(el('upwgo'), true);
          api('/settings/channels/telegram-user/login/' + id + '/password',
              { method:'POST', body:{ password: pw } })
            .catch(function(){ el('upwerr').textContent = L('Не вдалося надіслати пароль') })
            .then(function(){ el('upw').value = '' });
        };
        el('upw').onkeydown = function(ev){ if (ev.key === 'Enter') el('upwgo').click() };
        el('upw').focus();
      } else {
        busy(el('upwgo'), false);
      }
      el('uphint').textContent = st.passwordHint ? L('Підказка: ') + st.passwordHint : '';
      el('upwerr').textContent = st.passwordError ? L('Пароль не підійшов, спробуйте ще раз') : '';
    } else if (st.state === 'done') {
      TGU.id = null;
      box.innerHTML = L('<div class="ok">Номер підключено. Повідомлення почнуть надходити протягом хвилини.</div>');
      toast(L('Telegram за номером підключено'));
      setTimeout(tabChannels, 1500);
      return;
    } else if (st.state === 'error') {
      TGU.id = null;
      busy(el('uqr'), false);
      box.innerHTML = '<div class="err">' + esc(st.error || L('Вхід не вдався')) + '</div>';
      return;
    } else if (el('upwgo')) {
      busy(el('upwgo'), true);
    }
    TGU.timer = setTimeout(pollTgUser, 1500);
  }).catch(function(){
    if (TGU.id === id) TGU.timer = setTimeout(pollTgUser, 3000);
  });
}

/**
 * Доступ сотрудника к каналам.
 *
 * Список каналов галочками прямо под строкой человека: отдельная
 * страница ради пяти флажков — это два лишних перехода и возврат
 * «куда я попал». Пусто означает «все каналы», и это написано словами:
 * администратор, снявший все галочки, должен понимать, что открыл всё,
 * а не запретил всё.
 */
function tabUsers(){
  api('/users').then(function(d){
    USERS = d.users || [];
    var opts = Object.keys(ROLES).filter(function(r){ return r !== 'owner' })
      .map(function(r){ return '<option value="' + r + '">' + ROLES[r] + '</option>' }).join('');

    pageBox().innerHTML = '<div class="pg">' + setNav('users') +
      pageHead(L('Команда'), L('Оператори відповідають клієнтам, спостерігачі тільки читають, ') +
        L('адміністратори змінюють канали і склад команди.')) +
      L('<div class="card"><h3>Запросити співробітника</h3>') +
      L('<div class="row2"><input id="uem" type="email" placeholder="пошта" autocomplete="off">') +
      L('<input id="unm" placeholder="імʼя" autocomplete="off">') +
      '<select id="uro">' + opts + '</select>' +
      L('<button id="uadd">Додати</button></div>') +
      L('<div class="hint">Оператор бачить діалоги і відповідає. Спостерігач тільки читає. ') +
      L('Адміністратор може змінювати канали і склад команди.<br>') +
      L('Ми надішлемо лист із запрошенням: пароля у нас немає, людина увійде кодом на свою пошту.</div>') +
      '<div class="err" id="uerr"></div></div>' +

      L('<div class="card"><h3>Команда (') + USERS.length + ')</h3>' +
      L('<div class="hint" style="margin:0 0 10px">Відключений залишається у списку і в підписах ') +
      L('під своїми відповідями. Видалений зникає звідусіль: листування лишиться, а підпис ') +
      L('оператора під ним — ні.</div>') +
      USERS.map(function(u){
        var pill = u.is_active ? '' : L('<span class="pill warn">відключений</span>');
        var seen = u.last_seen_at ? L('був ') + fmtTime(u.last_seen_at) : L('ще не заходив');
        return '<div class="item"><div>' +
          '<div class="t">' + esc(u.full_name || u.email) + pill + '</div>' +
          '<div class="s">' + esc(u.email) + ' · ' + esc(ROLES[u.role] || u.role) +
          ' · ' + esc(seen) + '</div></div>' +
          '<div style="display:flex;gap:6px;flex:none;flex-wrap:wrap">' +
          (u.role === 'owner' ? '' :
            L('<button class="ghost mini" data-uinv="') + u.id + L('">Надіслати запрошення</button>') +
            '<button class="ghost mini" data-user="' + u.id + '" data-active="' +
            (u.is_active ? 'false' : 'true') + '">' +
            (u.is_active ? L('Відключити') : L('Увімкнути')) + '</button>' +
            L('<button class="ghost mini" data-udel="') + u.id + L('">Видалити</button>')) +
          '</div></div>';
      }).join('') + '</div>' +
      '<div id="mtx"></div>';

    el('uadd').onclick = function(){
      el('uerr').textContent = '';
      busy(el('uadd'), true);
      api('/users', { method:'POST', body:{
        email: el('uem').value.trim(), fullName: el('unm').value.trim(), role: el('uro').value
      }}).then(function(r){
        // Человек заведён в любом случае, а письмо могло не уйти: о
        // втором говорим отдельно, иначе «не запрошено» читается как
        // «не додано».
        toast(r && r.invited ? L('Запрошення надіслано') : L('Додано. Лист не пішов: пошта не налаштована'));
        el('uem').value = ''; el('unm').value = '';
        tabUsers();
      })
        .catch(function(e){
          var p = e.payload || {};
          el('uerr').textContent = p.error === 'seats_limit_reached'
            ? L('Місць за тарифом: ') + p.limit + L('. Відключіть когось або розширте тариф.')
            : p.error === 'bad_email' ? L('Перевірте адресу пошти') : L('Не вдалося додати');
          busy(el('uadd'), false);
        });
    };

    Array.prototype.forEach.call(pageBox().querySelectorAll('[data-user]'), function(b){
      b.onclick = function(){
        busy(b, true);
        api('/users/' + b.dataset.user, { method:'PATCH',
          body:{ isActive: b.dataset.active === 'true' } })
          .then(tabUsers).catch(function(){ busy(b, false) });
      };
    });

    Array.prototype.forEach.call(pageBox().querySelectorAll('[data-uinv]'), function(b){
      b.onclick = function(){
        busy(b, true);
        api('/users/' + b.dataset.uinv + '/invite', { method:'POST' })
          .then(function(){ toast(L('Запрошення надіслано')) })
          .catch(function(){ toast(L('Лист не пішов: пошта не налаштована')) })
          .then(function(){ busy(b, false) });
      };
    });

    /* Удаление — в два нажатия: переписка останется, но подпись
       оператора под ней снимется, и вернуть её будет нечем. */
    armDelete(pageBox().querySelectorAll('[data-udel]'), function(b){
      return api('/users/' + b.dataset.udel, { method:'DELETE' })
        .then(tabUsers)
        .catch(function(e){
          var p = (e && e.payload) || {};
          toast(p.error === 'cannot_delete_self' ? L('Себе видалити не можна')
            : p.error === 'cannot_delete_owner' ? L('Власника видалити не можна')
            : L('Не вдалося видалити'));
          throw e;
        });
    });
    loadAccess();
  }).catch(sErr);
}

/* ══════════════ Доступи ══════════════

   Кто какой канал видит и какими папками шаблонов пользуется — это
   пересечение людей и вещей, а не свойство человека. Раздавать его по
   одной карточке значит открывать десять карточек, чтобы ответить на
   вопрос «кто вообще видит Instagram».

   Пустой список у человека означает «всё», и это главная ловушка
   таблицы: пустая строка читается как «ничего не видит». Поэтому у
   такого человека галочки стоят все, но бледные, а в первом столбце
   написано «усі». Снять одну из бледных — значит сказать «все, кроме
   этой», и строка становится обычной.

   Обратно: отметили всё до единой — снова отправляем пустой список, а
   не полный. Разница видна не сегодня, а в тот день, когда подключат
   новый канал: «усі» получит его сам, а перечисленный поимённо — нет. */

var ACC = null;

function loadAccess(){
  return api('/access').then(function(d){ ACC = d; renderAccess() }).catch(function(){});
}

function accSet(kind, userId){
  return (kind === 'channel' ? ACC.channelIds : ACC.folderIds)[userId] || [];
}

function accItems(kind){
  return kind === 'channel' ? ACC.channels : ACC.folders;
}

function accTable(kind, title, hint, empty){
  var items = accItems(kind);
  if (!items.length) return L('<div class="pg-sec"><h3>') + esc(title) + '</h3>' +
    '<div class="card"><div class="hint">' + esc(empty) + '</div></div></div>';

  var rows = ACC.users.map(function(u){
    var picked = accSet(kind, u.id), all = u.unrestricted || !picked.length;
    return '<tr data-u="' + u.id + '">' +
      '<td><div class="who"><b>' + esc(u.name) + '</b>' +
      '<span class="pill">' + esc(u.unrestricted ? L('за роллю') : all ? L('усі') :
        picked.length + L(' з ') + items.length) + '</span></div></td>' +
      items.map(function(it){
        return '<td><input type="checkbox" data-k="' + kind + '" data-i="' + it.id + '"' +
          (all ? ' checked class="all"' : (picked.indexOf(it.id) >= 0 ? ' checked' : '')) +
          (u.unrestricted ? ' disabled' : '') + '></td>';
      }).join('') + '</tr>';
  }).join('');

  return L('<div class="pg-sec"><h3>') + esc(title) + '</h3><div class="card">' +
    '<div class="hint">' + esc(hint) + '</div>' +
    '<div class="mtxwrap"><table class="mtx"><thead><tr><th></th>' +
    items.map(function(it){ return '<th>' + esc(it.name) + '</th>' }).join('') +
    '</tr></thead><tbody>' + rows + '</tbody></table></div>' +
    '<div class="err" id="mtxerr-' + kind + '"></div></div></div>';
}

function renderAccess(){
  var box = el('mtx');
  if (!box || !ACC) return;

  box.innerHTML =
    accTable('channel', L('Доступ до каналів'),
      L('Порожній рядок неможливий: хто не обмежений — бачить усі канали, і галочки в нього бліді. Зніміть одну — і людина бачитиме решту.'),
      L('Каналів поки немає — спершу підключіть хоча б один.')) +
    accTable('folder', L('Доступ до папок шаблонів'),
      L('Шаблони поза папками доступні всім: «без папки» — це не папка, давати чи забирати там нічого.'),
      L('Папок поки немає — створіть їх у розділі «Шаблони».'));

  Array.prototype.forEach.call(box.querySelectorAll('input[data-i]'), function(inp){
    inp.onchange = function(){
      var tr = inp.parentNode.parentNode, kind = inp.dataset.k;
      var items = accItems(kind), userId = tr.dataset.u;
      var picked = [];
      Array.prototype.forEach.call(tr.querySelectorAll('input[data-i]'), function(x){
        if (x.checked) picked.push(x.dataset.i);
      });
      // Отмечено всё — значит «усі», а не перечисление: иначе новый
      // канал этому человеку не достанется, и никто не поймёт почему.
      if (picked.length === items.length) picked = [];
      saveAccess(kind, userId, picked);
    };
  });
}

function saveAccess(kind, userId, ids){
  var path = kind === 'channel' ? '/channels' : '/folders';
  var body = kind === 'channel' ? { channelIds: ids } : { folderIds: ids };
  return api('/users/' + userId + path, { method:'PUT', body: body })
    .then(function(){
      (kind === 'channel' ? ACC.channelIds : ACC.folderIds)[userId] = ids;
      renderAccess();
    })
    .catch(function(e){
      var p = e.payload || {};
      el('mtxerr-' + kind).textContent = p.detail || L('Не вдалося зберегти доступ');
      loadAccess();
    });
}

/* ══════════════ Оповіщення ══════════════
   Инбокс открыт не всегда: ночью, в выходной, в дороге. Клиент
   написал — и об этом некому узнать. Поэтому событие уходит туда,
   куда человек и так смотрит.

   Страница устроена как список адресатов, а не как набор галочек
   «слать/не слать»: групп бывает две — «продажи» и «поломки», — и у
   каждой свой список событий. */

/* open — какие адресаты показывают список каналов. Живёт рядом с
   данными, а не в разметке: страница перерисовывается целиком, и
   раскрытый список обязан пережить перерисовку. */
var NT = { data:null, open:{} };

function ntKind(k){
  return { telegram:L('Група Telegram'), email:L('Пошта'), push:L('Пуш у браузер') }[k] || k;
}

function ntWhere(t){
  var c = t.config || {};
  if (t.kind === 'telegram'){
    var bot = (NT.data.bots || []).filter(function(b){ return b.id === c.channelId })[0];
    var name = c.botName || (bot ? bot.display_name : L('бот не знайдений'));
    return name + ' → ' + (c.chatId || '—');
  }
  if (t.kind === 'email') return c.to || '—';
  return NT.data.pushSubscriptions + ' ' + L('пристроїв');
}

function ntEvents(t){
  return (NT.data.events || []).map(function(e){
    var on = (t.events || []).indexOf(e.id) >= 0;
    return '<label class="ntev" title="' + esc(e.hint) + '">' +
      '<input type="checkbox" data-ev="' + e.id + '" data-tid="' + t.id + '"' +
        (on ? ' checked' : '') + '>' + esc(e.title) + '</label>';
  }).join('');
}

/**
 * Из каких каналов оповещать.
 *
 * Пусто — из всех, и это не то же самое, что пусто у событий. События
 * выбирают осознанно, каналы у большинства не выбирают вовсе:
 * «жодного каналу» не хочет никто, а «всі канали» хотят по умолчанию.
 *
 * Список свёрнут, пока выбраны все: строка «усі канали» с кнопкой
 * честнее, чем полтора десятка отмеченных галочек, которые выглядят
 * как сделанная кем-то настройка.
 */
function ntChannels(t){
  var all = NT.data.channels || [];
  if (!all.length) return '';
  var picked = t.channels || [];

  var head = '<div class="ntch-h">' +
    (picked.length
      ? esc(L('Канали: ') + picked.length + L(' з ') + all.length)
      : L('Канали: усі')) +
    ' <a class="lnk" data-ntch="' + t.id + '">' +
    (NT.open[t.id] ? L('згорнути') : L('вибрати')) + '</a></div>';

  if (!NT.open[t.id]) return head;

  return head + '<div class="ntevs">' +
    all.map(function(c){
      var on = picked.indexOf(c.id) >= 0;
      return '<label class="ntev">' +
        '<input type="checkbox" data-ntc="' + c.id + '" data-tid="' + t.id + '"' +
          (on ? ' checked' : '') + '>' + esc(c.display_name) + '</label>';
    }).join('') + '</div>' +
    (picked.length
      ? L('<div class="hint">Відмічені канали — і тільки вони. Зніміть усі, щоб знову ') +
        L('отримувати з усіх.</div>')
      : L('<div class="hint">Нічого не відмічено — приходить з усіх каналів. Події без каналу ') +
        L('(заявка з сайту, оплата рахунку) приходять завжди.</div>'));
}

function ntCard(t){
  var err = t.lastError && t.lastError.detail;
  return '<div class="tile">' +
    '<div class="t1"><div style="min-width:0">' +
      '<div class="ttl">' + esc(t.title) + '</div>' +
      '<div class="sub">' + esc(ntKind(t.kind)) + ' · ' + esc(ntWhere(t)) + '</div>' +
    '</div></div>' +
    (t.isActive ? '' : L('<div><span class="pill warn">вимкнено</span></div>')) +
    (err ? '<div><span class="pill crit">' + esc(err) + '</span></div>' : '') +
    '<div class="ntevs">' + ntEvents(t) + '</div>' +
    ntChannels(t) +
    '<div class="acts">' +
      L('<button class="ghost mini" data-nt-test="') + t.id + L('">Перевірити</button>') +
      '<button class="ghost mini" data-nt-off="' + t.id + '" data-to="' + (t.isActive ? '0' : '1') + '">' +
        (t.isActive ? L('Вимкнути') : L('Увімкнути')) + '</button>' +
      L('<button class="ghost mini" data-nt-del="') + t.id + L('">Видалити</button>') +
    '</div></div>';
}

function ntWaitRow(){
  var minutes = NT.data.waitingAlertMinutes;
  var sla = NT.data.sla || {};
  var opts = [0, 5, 10, 15, 30, 60];
  if (opts.indexOf(minutes) < 0) opts.push(minutes);
  return '<div class="card" style="margin-bottom:14px"><div class="row2">' +
    '<div class="lbl" style="width:auto">' + L('Вважати, що клієнт чекає, через') + '</div>' +
    '<select id="ntWait" style="max-width:200px">' +
    opts.sort(function(a,b){ return a-b }).map(function(m){
      return '<option value="' + m + '"' + (m === minutes ? ' selected' : '') + '>' +
        (m === 0 ? L('не перевіряти') : m + ' ' + L('хв')) + '</option>';
    }).join('') + '</select></div>' +
    (sla && sla.firstReplyMinutes
      ? L('<div class="hint">Зараз цей поріг не діє: у розділі «Звіти → SLA» задана обіцянка ') +
        L('відповісти за ') + sla.firstReplyMinutes + L(' хв, і попередження приходить за нею — ') +
        L('коли лишається п’ята частина строку. Два числа про одне й те саме дали б два ') +
        L('сповіщення про один діалог з різницею в хвилину.</div></div>')
      : L('<div class="hint">Стосується події «Клієнт чекає відповіді». Нагадування приходить один раз ') +
        L('на повідомлення, а не щохвилини.</div></div>'));
}

function ntAdd(){
  var bots = NT.data.bots || [];
  var push = NT.data.push || {};

  /* Бот для оповещений — отдельная история от бота-канала. Канал-бот
     есть далеко не у всех: клиенты пишут в Instagram и на номер, а
     дежурной группе нужен свой бот, которого клиентам не показывают.
     Поэтому либо выбрать уже подключённого, либо вписать свой токен. */
  var tg = '<div class="tile"><div class="t1"><div class="chico telegram_bot">' + chIcon('telegram_bot') + '</div>' +
    L('<div><div class="ttl">Група Telegram</div><div class="sub">Повідомлення читають усі, хто в групі</div></div></div>') +
    L('<div class="sub" style="white-space:normal">Створіть бота у <b>@BotFather</b>, додайте його у вашу групу ') +
    L('і зробіть адміністратором. Потім натисніть «Знайти групи» — ми запитаємо їх у Telegram самі.</div>') +
    (bots.length
      ? '<div class="row2"><select id="ntBot">' +
        bots.map(function(b){ return '<option value="' + b.id + '">' + esc(b.display_name) + '</option>' }).join('') +
        L('<option value="">інший бот — за токеном</option></select></div>')
      : '') +
    '<div class="row2"><input id="ntTok" type="password" placeholder="123456789:AAF..." autocomplete="off">' +
    L('<button class="ghost" id="ntFind">Знайти групи</button></div>') +
    '<div id="ntChats"></div>' +
    '<div class="row2"><input id="ntChat" placeholder="-4846124329" autocomplete="off">' +
    L('<button id="ntAddTg">Додати</button></div>') +
    L('<div class="hint">Якщо група не знайшлася — напишіть у ній будь-що і натисніть «Знайти групи» ') +
    L('ще раз: Telegram віддає боту тільки свіжі оновлення.</div>') +
    '<div class="err" id="ntTgErr"></div></div>';

  var mail = '<div class="tile"><div class="t1"><div class="chico soon">@</div>' +
    L('<div><div class="ttl">Пошта</div><div class="sub">Кілька адрес через кому</div></div></div>') +
    '<div class="row2"><input id="ntMail" placeholder="shift@example.com" autocomplete="off">' +
    L('<button id="ntAddMail">Додати</button></div>') +
    '<div class="err" id="ntMailErr"></div></div>';

  var pushTile = '<div class="tile"><div class="t1"><div class="chico soon">!</div>' +
    L('<div><div class="ttl">Пуш у браузер</div><div class="sub">Приходить, навіть коли вкладку закрито</div></div></div>') +
    (push.ready
      ? L('<div class="sub" style="white-space:normal">Кожен співробітник вмикає сповіщення собі сам ') +
        L('і на кожному пристрої окремо.</div>') +
        (Number(push.subscriptions || 0)
          ? '<div class="sub" style="margin-top:4px">' + L('Пристроїв підписано: ') +
            esc(push.subscriptions) + '</div>'
          : '') +
        /* На iPhone пуш приходит только в приложение с домашнего
           экрана: во вкладке Safari его нет вовсе, и кнопка «дозволити»
           там честно отвечает отказом. Лучше сказать это до нажатия. */
        (iosTab()
          ? L('<div class="sub" style="white-space:normal;margin-top:6px">На iPhone сповіщення працюють ') +
            L('лише з додатка на екрані «Додому»: меню «Поділитися» → «На екран Додому», ') +
            L('відкрийте звідти і увімкніть.</div>')
          : L('<div class="acts"><button id="ntPushOn">Дозволити сповіщення</button></div>'))
      : L('<div class="sub" style="white-space:normal">Пуш не налаштований на сервері: немає ключів VAPID. ') +
        L('Їх видає команда npx web-push generate-vapid-keys, далі вони йдуть у змінні ') +
        L('VAPID_PUBLIC_KEY і VAPID_PRIVATE_KEY.</div>')) +
    '<div class="err" id="ntPushErr"></div></div>';

  return L('<div class="pg-sec"><h3>Додати адресата</h3><div class="grid">') +
    tg + mail + pushTile + '</div></div>';
}

/**
 * Журнал действий.
 *
 * Отвечает на единственный вопрос, ради которого его завели: кто и
 * когда что сделал в этом кабинете. Страница намеренно скучная —
 * список строк без графиков и сводок: в журнал приходят, когда надо
 * найти одну строку, а не посмотреть на красивое.
 *
 * Названия действий переводим в слова. «PATCH /users/:id» — верно, но
 * человек, заполняющий анкету безопасности, должен читать «змінив
 * роль співробітника», а не разбирать методы HTTP.
 */
var AUDIT_WORDS = {
  'conversation.read': 'Читав переписку',
  'data.export': 'Вивантажив дані',
  'PATCH /users/:id': 'Змінив співробітника',
  'POST /users': 'Запросив співробітника',
  'DELETE /users/:id': 'Видалив співробітника',
  'POST /conversations/:id/messages': 'Відповів клієнту',
  'POST /conversations/:id/notes': 'Залишив нотатку',
  'POST /conversations/:id/calls': 'Відмітив дзвінок',
  'DELETE /channels/:id': 'Відключив канал',
  'POST /settings/pipedrive/attach': 'Підключив Pipedrive',
  'DELETE /settings/crm/:id': 'Відключив CRM',
  'PATCH /tenant': 'Змінив дані компанії',
  'PATCH /me': 'Змінив свій профіль'
};

function auditWord(a){
  if (AUDIT_WORDS[a]) return L(AUDIT_WORDS[a]);
  /* Чего нет в словаре — показываем как есть. Это лучше пустоты:
     ручку завели вчера, а строка о ней нужна сегодня. */
  return a;
}

var AUD = { rows: [], q: '', who: '' };

function tabAudit(){
  var q = [];
  if (AUD.q) q.push('action=' + encodeURIComponent(AUD.q));
  if (AUD.who) q.push('userId=' + encodeURIComponent(AUD.who));

  api('/audit' + (q.length ? '?' + q.join('&') : '')).then(function(d){
    AUD.rows = d.entries || [];
    var keep = d.keepDays || 365;

    var who = '<select id="auWho"><option value="">' + L('Усі співробітники') + '</option>' +
      (USERS || []).map(function(u){
        return '<option value="' + u.id + '"' + (AUD.who === u.id ? ' selected' : '') +
          '>' + esc(u.full_name || u.email) + '</option>';
      }).join('') + '</select>';

    var rows = AUD.rows.map(function(r){
      var what = auditWord(r.action);
      return '<tr><td style="white-space:nowrap">' + esc(fmtDate(r.created_at)) + ' ' +
        esc(clockTime(r.created_at)) + '</td>' +
        '<td>' + esc(r.user_name || r.user_email || L('—')) + '</td>' +
        '<td>' + esc(what) + '</td>' +
        '<td class="dim" style="font-size:12px">' + esc(r.resource_id || '') + '</td>' +
        '<td class="dim" style="font-size:12px">' + esc(r.ip || '') + '</td></tr>';
    }).join('');

    pageBox().innerHTML = '<div class="pg">' + setNav('audit') +
      pageHead(L('Журнал дій'),
        L('Хто і коли що робив у цьому кабінеті. Записи зберігаються ') + keep + L(' днів.')) +
      '<div class="card">' +
      '<div class="row2" style="margin-bottom:10px">' +
      '<input id="auQ" placeholder="' + L('дія') + '" value="' + esc(AUD.q) + '">' +
      who + '</div>' +
      (rows
        ? '<div style="overflow:auto"><table class="tbl"><thead><tr>' +
          L('<th>Коли</th><th>Хто</th><th>Що</th><th>Над чим</th><th>Звідки</th>') +
          '</tr></thead><tbody>' + rows + '</tbody></table></div>'
        : L('<div class="empty">Поки що порожньо</div>')) +
      '</div></div>';

    /* Переключатель разделов слушается на всём разделе страницы —
       привязывать его здесь было бы вторым таким местом. */
    if (el('auQ')) el('auQ').onchange = function(){ AUD.q = this.value.trim(); tabAudit() };
    if (el('auWho')) el('auWho').onchange = function(){ AUD.who = this.value; tabAudit() };
  }).catch(function(){
    pageBox().innerHTML = '<div class="pg">' + setNav('audit') +
      L('<div class="empty">Журнал недоступний</div>') + '</div>';
  });
}

/**
 * Что именно не так с официальным WhatsApp.
 *
 * Meta на отказ отвечает одной фразой — «нет разрешения отправлять от
 * имени этого аккаунта», — и под ней лежит полдюжины разных поломок.
 * Снаружи они неотличимы, а чинятся по-разному, и человек перебирает
 * их наугад весь вечер. Здесь спрашиваем Meta и пишем, что не сходится.
 *
 * Словами, а не кодами: тот, кто читает этот экран, уже устал.
 */
var WA_PROBLEMS = {
  token_invalid: 'Маркер недійсний — згенеруйте новий.',
  no_send_scope: 'У маркера немає права whatsapp_business_messaging.',
  token_unreadable: 'Meta не впізнала маркер.',
  not_cloud_api: 'Номер працює не через Cloud API, а через On-Premises — звідси й відмова. Перенесіть номер на Cloud API.',
  waba_mismatch: 'Номер належить іншому акаунту WhatsApp, ніж записано в каналі. Підключіть канал заново.',
  number_unreadable: 'Маркер не бачить цього номера — права видані не на той акаунт.',
  waba_unreadable: 'Маркер не бачить акаунт WhatsApp, якому належить номер.'
};

/**
 * Список шаблонов номера.
 *
 * Отвечает на три вопроса сразу: есть ли у меня шаблоны, схвалені ли
 * они, и — молча — работает ли вообще связь с Meta. Список пришёл,
 * значит маркер жив, акаунт найден и права на месте; это дешевле, чем
 * отдельная проверка, и понятнее человеку.
 */
function waTplList(id){
  var out = el('waTplOut');
  if (!out) return;
  out.innerHTML = L('<div class="sub" style="margin-top:8px">Завантажую...</div>');

  api('/channels/' + id + '/whatsapp-templates').then(function(d){
    var list = d.templates || [];
    if (!list.length){
      /* Пусто — это не поломка, а обычное состояние нового номера.
         Говорим, что делать, а не «нічого немає». */
      out.innerHTML = L('<div class="hint" style="margin-top:10px">Схвалених шаблонів немає. ') +
        (d.detail ? esc(d.detail) + '. ' : '') +
        L('Створіть і подайте на погодження у WhatsApp Manager — ') +
        L('зазвичай Meta відповідає за кілька годин.</div>');
      return;
    }
    out.innerHTML =
      L('<div class="sub" style="margin-top:10px">Схвалено: ') + list.length + '</div>' +
      '<div class="kv" style="margin-top:8px">' +
      list.map(function(t){
        return '<div class="k">' + esc(t.name) + ' · ' + esc(t.language) + '</div>' +
          '<div style="white-space:pre-wrap">' + esc(t.body || '') +
          (t.variables ? L('<div class="dim" style="font-size:12px">змінних: ') + t.variables + '</div>' : '') +
          '</div>';
      }).join('') + '</div>';
  }).catch(function(e){
    var p = (e && e.payload) || {};
    out.innerHTML = L('<div class="err" style="margin-top:10px">Не вдалося отримати шаблони: ') +
      esc(p.detail || p.error || '') + '</div>';
  });
}

/*
 * Создание шаблона WhatsApp.
 *
 * Раньше здесь стояла фраза «створюють їх у WhatsApp Manager» — то есть
 * указатель на чужой кабинет. А шаблон нужен ровно в ту минуту, когда
 * окно закрылось и ответить нечем: человек упирается в это у нас и
 * уходит решать задачу в другом месте, с другим языком и своей логикой.
 *
 * Поля примеров рисуются по тексту, а не стоят готовой тройкой: сколько
 * переменных написал человек, столько и полей. Пустая клетка «значення
 * для {{3}}» там, где третьей переменной нет, — это вопрос без ответа.
 */
function waTplVars(text){
  var found = String(text || '').match(/\{\{\s*\d+\s*\}\}/g) || [];
  var nums = [];
  for (var i = 0; i < found.length; i++){
    var n = Number(found[i].replace(/[^0-9]/g, ''));
    if (nums.indexOf(n) < 0) nums.push(n);
  }
  return nums.sort(function(a, b){ return a - b });
}

function waTplForm(id){
  var box = el('waTplForm');
  var body = el('waTplBody');
  if (!box || !body) return;

  var show = function(on){
    box.style.display = on ? '' : 'none';
    if (on) body.focus();
  };

  el('waTplNew').onclick = function(){ show(box.style.display === 'none') };
  el('waTplCancel').onclick = function(){ show(false); el('waTplErr').textContent = '' };

  /* Примеры нужны не нам, а модератору Meta: без них она не берёт
     шаблон на проверку вовсе — ей нечего показать человеку. */
  var drawEx = function(){
    var nums = waTplVars(body.value);
    var keep = {};
    Array.prototype.forEach.call(el('waTplEx').querySelectorAll('input'), function(inp){
      keep[inp.dataset.n] = inp.value;
    });
    el('waTplEx').innerHTML = nums.length
      ? L('<div class="sub" style="margin-top:4px">Приклади значень — їх побачить тільки перевіряючий</div>') +
        nums.map(function(n){
          return '<div class="f"><label>{{' + n + '}}</label>' +
            '<input data-n="' + n + '" value="' + esc(keep[n] || '') + '" maxlength="120">' +
            '</div>';
        }).join('')
      : '';
  };
  body.oninput = drawEx;
  drawEx();

  el('waTplSend').onclick = function(){
    var err = el('waTplErr');
    err.textContent = '';
    var ex = [];
    Array.prototype.forEach.call(el('waTplEx').querySelectorAll('input'), function(inp){
      ex.push(inp.value.trim());
    });

    busy(el('waTplSend'), true);
    api('/channels/' + id + '/whatsapp-templates', { method:'POST', body:{
      name: el('waTplName').value.trim(),
      category: el('waTplCat').value,
      language: el('waTplLang').value,
      body: body.value,
      examples: ex
    }}).then(function(d){
      busy(el('waTplSend'), false);
      show(false);
      el('waTplName').value = '';
      body.value = '';
      drawEx();
      /* Категорию говорим ту, что вернула Meta: утилитарный текст с
         рекламным оттенком она переводит в маркетинговый сама, а от
         категории зависит, уйдёт ли сообщение и за чей счёт. */
      toast(L('Шаблон ') + d.name + L(' подано на перевірку') +
        (d.category ? L(' як ') + waTplCatName(d.category) : ''));
      waTplList(id);
    }).catch(function(e){
      busy(el('waTplSend'), false);
      var p = (e && e.payload) || {};
      err.textContent = L(WA_TPL_ERR[p.error] || '') || p.detail || p.error ||
        L('Не вдалося створити шаблон');
    });
  };
}

function waTplCatName(c){
  return c === 'MARKETING' ? L('маркетинговий')
    : c === 'AUTHENTICATION' ? L('для кодів')
    : L('службовий');
}

/* Отказы Meta на создание шаблона приходят одной фразой на все случаи.
   Здесь — то, что мы проверяем сами и потому можем назвать точно. */
var WA_TPL_ERR = {
  template_name_required: 'Вкажіть назву шаблона',
  template_name_bad: 'У назві лише малі латинські літери, цифри і підкреслення',
  template_category_bad: 'Оберіть категорію',
  template_language_required: 'Оберіть мову',
  template_body_required: 'Напишіть текст шаблона',
  template_body_long: 'Текст довший за 1024 символи',
  template_vars_gap: 'Змінні мають іти підряд: {{1}}, {{2}}, {{3}}',
  template_var_first: 'Текст не може починатися зі змінної',
  template_var_last: 'Текст не може закінчуватися змінною',
  template_examples_required: 'Заповніть приклади для всіх змінних',
  waba_unknown: 'Не вдалося визначити акаунт WhatsApp Business',
  template_rejected: 'Meta не прийняла шаблон'
};

function waCheck(id){
  var out = el('waCheckOut');
  if (!out) return;
  out.innerHTML = L('<div class="sub" style="margin-top:8px">Питаю Meta…</div>');

  api('/settings/channels/whatsapp/' + id + '/check', { method:'POST' }).then(function(d){
    var t = d.token || {}, n = d.number || {}, w = d.waba || {};
    var rows = [];
    var add = function(k, v){ if (v) rows.push([k, String(v)]) };

    add(L('Маркер видано застосунку'), (t.appName || '') + (t.appId ? ' (' + t.appId + ')' : ''));
    add(L('Тип маркера'), t.type);
    add(L('Маркер дійсний'), t.valid === false ? L('ні') : t.valid === true ? L('так') : '');
    add(L('Права'), (t.scopes || []).join(', '));
    add(L('Номер'), n.phone);
    add(L('Назва номера'), n.verifiedName);
    add(L('Платформа номера'), n.platform);
    add(L('Якість номера'), n.quality);
    add(L('Акаунт номера'), (n.wabaName || '') + (n.wabaId ? ' (' + n.wabaId + ')' : ''));
    add(L('Акаунт у каналі'), d.storedWaba);
    add(L('Стан акаунта'), w.review);
    add(L('Верифікація бізнесу'), w.verification);
    if (t.error) add(L('Помилка маркера'), t.error);
    if (n.error) add(L('Помилка номера'), n.error);
    if (w.error) add(L('Помилка акаунта'), w.error);

    var found = (d.problems || []).map(function(p){
      return '<li>' + esc(L(WA_PROBLEMS[p] || p)) + '</li>';
    }).join('');

    out.innerHTML =
      (found
        ? L('<div class="err" style="margin-top:10px"><b>Знайдено:</b><ul style="margin:6px 0 0 16px">') +
          found + '</ul></div>'
        : L('<div class="ok" style="margin-top:10px">Усе, що видно звідси, у порядку. ') +
          L('Якщо відправка все одно не йде — покажіть цей екран нам.</div>')) +
      '<div class="kv" style="margin-top:10px">' +
      rows.map(function(r){
        return '<div class="k">' + esc(r[0]) + '</div><div>' + esc(r[1]) + '</div>';
      }).join('') + '</div>';
  }).catch(function(e){
    out.innerHTML = L('<div class="err" style="margin-top:10px">Перевірка не вдалася: ') +
      esc((e && e.payload && e.payload.error) || (e && e.message) || '') + '</div>';
  });
}

function tabNotify(){
  api('/settings/notify').then(function(d){
    NT.data = d;
    ntPaint();
  }).catch(sErr);
}

/* Рисуем отдельно от загрузки: раскрытие списка каналов и снятая
   галочка меняют страницу, но не данные на сервере — спрашивать его
   об этом заново незачем. */
function ntPaint(){
  var d = NT.data || {};
  var list = (d.targets || []).map(ntCard).join('');

  pageBox().innerHTML = '<div class="pg">' + setNav('notify') +
    pageHead(L('Сповіщення'),
      L('Куди повідомляти про те, що відбувається в інбоксі, коли на нього ніхто не дивиться.')) +
    ntWaitRow() +
    (list
      ? L('<div class="pg-sec"><h3>Кому надсилати</h3><div class="grid">') + list + '</div></div>'
      : L('<div class="pg-sec"><div class="empty">Поки нікому. Додайте адресата нижче.</div></div>')) +
    ntAdd() +
    '</div>';

  wireNotify();
}

function ntSave(id, body, done){
  api('/settings/notify/' + id, { method:'PATCH', body:body })
    .then(function(){ if (done) done() })
    .catch(function(e){ toast(((e.payload||{}).detail) || L('Не вдалося зберегти')) });
}

function wireNotify(){
  el('ntWait').onchange = function(){
    var v = Number(this.value);
    api('/settings/notify-waiting', { method:'PATCH', body:{ waitingAlertMinutes:v } })
      .then(function(){ NT.data.waitingAlertMinutes = v; toast(L('Збережено')) })
      .catch(function(){ toast(L('Не вдалося зберегти')) });
  };

  Array.prototype.forEach.call(document.querySelectorAll('[data-ev]'), function(box){
    box.onchange = function(){
      var t = (NT.data.targets || []).filter(function(x){ return x.id === box.dataset.tid })[0];
      if (!t) return;
      var set = (t.events || []).filter(function(e){ return e !== box.dataset.ev });
      if (box.checked) set.push(box.dataset.ev);
      t.events = set;
      ntSave(t.id, { events:set });
    };
  });

  Array.prototype.forEach.call(document.querySelectorAll('[data-ntch]'), function(a){
    a.onclick = function(){
      NT.open[a.dataset.ntch] = !NT.open[a.dataset.ntch];
      ntPaint();
    };
  });

  Array.prototype.forEach.call(document.querySelectorAll('[data-ntc]'), function(box){
    box.onchange = function(){
      var t = (NT.data.targets || []).filter(function(x){ return x.id === box.dataset.tid })[0];
      if (!t) return;
      var set = (t.channels || []).filter(function(c){ return c !== box.dataset.ntc });
      if (box.checked) set.push(box.dataset.ntc);
      t.channels = set;
      ntSave(t.id, { channels:set });
      ntPaint();
    };
  });

  Array.prototype.forEach.call(document.querySelectorAll('[data-nt-test]'), function(b){
    b.onclick = function(){
      busy(b, true);
      api('/settings/notify/' + b.dataset.ntTest + '/test', { method:'POST' })
        .then(function(){ toast(L('Надіслали перевірку')) })
        .catch(function(){ toast(L('Не вдалося надіслати')) })
        .then(function(){ busy(b, false) });
    };
  });

  Array.prototype.forEach.call(document.querySelectorAll('[data-nt-off]'), function(b){
    b.onclick = function(){
      ntSave(b.dataset.ntOff, { isActive: b.dataset.to === '1' }, tabNotify);
    };
  });

  Array.prototype.forEach.call(document.querySelectorAll('[data-nt-del]'), function(b){
    b.onclick = function(){
      api('/settings/notify/' + b.dataset.ntDel, { method:'DELETE' })
        .then(tabNotify)
        .catch(function(){ toast(L('Не вдалося видалити')) });
    };
  });

  if (el('ntFind')) el('ntFind').onclick = ntFindChats;

  if (el('ntAddTg')) el('ntAddTg').onclick = function(){
    var token = el('ntTok') ? el('ntTok').value.trim() : '';
    var bot = el('ntBot') ? el('ntBot').value : '';
    if (!token && !bot){
      el('ntTgErr').textContent = L('Виберіть бота або вкажіть токен');
      return;
    }
    ntCreate('telegram', { channelId: bot, chatId: el('ntChat').value.trim() }, 'ntTgErr', token);
  };
  if (el('ntAddMail')) el('ntAddMail').onclick = function(){
    ntCreate('email', { to: el('ntMail').value.trim() }, 'ntMailErr');
  };
  if (el('ntPushOn')) el('ntPushOn').onclick = ntPushSubscribe;
}

/* Новый адресат создаётся сразу подписанным на всё: человек добавляет
   его, чтобы получать оповещения, а не чтобы потом искать галочки. */
function ntCreate(kind, config, errBox, token){
  var events = (NT.data.events || []).map(function(e){ return e.id });
  el(errBox).textContent = '';
  api('/settings/notify', {
    method:'POST',
    body:{ kind:kind, config:config, events:events, token: token || undefined },
  })
    .then(function(){ toast(L('Адресата додано')); tabNotify() })
    .catch(function(e){
      el(errBox).textContent = ((e.payload||{}).detail) || L('Не вдалося додати');
    });
}

/**
 * Найти группы, в которых состоит бот.
 *
 * Идентификатор группы негде посмотреть в самом Telegram, и на этом
 * настройка обычно и заканчивалась: человек упирался в поле «-4846...»
 * и шёл искать стороннего бота. Спрашиваем у Telegram напрямую — для
 * бота добавление в группу тоже обновление.
 */
function ntFindChats(){
  var box = el('ntChats'), err = el('ntTgErr');
  err.textContent = '';
  busy(el('ntFind'), true);

  var body = {};
  var token = el('ntTok') ? el('ntTok').value.trim() : '';
  if (token) body.token = token;
  else if (el('ntBot') && el('ntBot').value) body.channelId = el('ntBot').value;
  else { busy(el('ntFind'), false); err.textContent = L('Виберіть бота або вкажіть токен'); return }

  api('/settings/notify/telegram/chats', { method:'POST', body:body })
    .then(function(d){
      busy(el('ntFind'), false);
      var list = d.chats || [];
      if (!list.length){
        box.innerHTML = L('<div class="hint">Групи не знайшлися. Додайте бота у групу, ') +
          L('напишіть у ній будь-що і спробуйте ще раз.</div>');
        return;
      }
      box.innerHTML = '<div class="row2"><select id="ntChatPick">' +
        list.map(function(c){
          return '<option value="' + esc(c.id) + '">' + esc(c.title) + ' (' + esc(c.id) + ')</option>';
        }).join('') + '</select></div>';
      el('ntChat').value = list[0].id;
      el('ntChatPick').onchange = function(){ el('ntChat').value = this.value };
    })
    .catch(function(e){
      busy(el('ntFind'), false);
      err.textContent = ((e.payload||{}).detail) || L('Не вдалося запитати Telegram');
    });
}

/**
 * Разрешение на пуш.
 *
 * Три отдельных шага, и на каждом браузер может сказать «нет»: спросить
 * разрешение, зарегистрировать служебный сценарий, подписаться. Молча
 * ничего не делать здесь нельзя — человек нажал кнопку и ждёт ответа.
 */
function ntPushSubscribe(){
  var box = el('ntPushErr');
  box.textContent = '';
  if (!('serviceWorker' in navigator) || !('PushManager' in window)){
    box.textContent = L('Браузер не підтримує пуш-сповіщення');
    return;
  }
  var key = (NT.data.push || {}).publicKey;
  if (!key){ box.textContent = L('Пуш не налаштований на сервері'); return }

  busy(el('ntPushOn'), true);
  Notification.requestPermission().then(function(perm){
    if (perm !== 'granted') throw new Error(L('Сповіщення заборонені у налаштуваннях браузера'));
    return navigator.serviceWorker.register('/sw.js');
  }).then(function(){
    // register() возвращается, как только браузер принял файл, — но
    // подписываться в этот момент не на что: сценарий ещё не активен, и
    // PushManager отвечает «no active Service Worker». Ждём готовности.
    return navigator.serviceWorker.ready;
  }).then(function(reg){
    // Старая подписка могла остаться от прежней пары ключей VAPID.
    // Подписаться поверх неё браузер не даст, а прежняя всё равно уже
    // не работает — снимаем её и подписываемся заново.
    return reg.pushManager.getSubscription().then(function(old){
      return old ? old.unsubscribe().then(function(){ return reg }) : reg;
    });
  }).then(function(reg){
    return reg.pushManager.subscribe({ userVisibleOnly:true, applicationServerKey: ntKeyBytes(key) });
  }).then(function(sub){
    var j = sub.toJSON();
    return api('/me/push', { method:'POST', body:{ endpoint:j.endpoint, keys:j.keys } });
  }).then(function(){
    toast(L('Пуш увімкнено на цьому пристрої'));
    tabNotify();
  }).catch(function(e){
    busy(el('ntPushOn'), false);
    box.textContent = (e && e.message) || L('Не вдалося увімкнути пуш');
  });
}

/* iPhone во вкладке браузера. Пуш там не поддерживается вообще — он
   работает только в приложении, добавленном на домашний экран. */
function iosTab(){
  var ios = /iPad|iPhone|iPod/.test(navigator.userAgent || '');
  var app = navigator.standalone === true ||
    (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches);
  return ios && !app;
}

/* Ключ приходит в виде base64url, а подписка ждёт байты. */
function ntKeyBytes(key){
  var pad = new Array((4 - key.length % 4) % 4 + 1).join('=');
  var b64 = (key + pad).replace(/-/g, '+').replace(/_/g, '/');
  var raw = atob(b64), out = new Uint8Array(raw.length);
  for (var i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

/* ══════════════ Статусы диалога ══════════════ */

/**
 * Статусы — короткий справочник, и страница у него соответствующая:
 * строка на статус, всё правится на месте, ничего не открывается в
 * отдельной форме. Единственное, что здесь объясняется словами, — род
 * статуса, потому что это единственное решение, которое человек может
 * принять неправильно и не заметить.
 */
function kindSelect(id, value){
  return '<select id="' + id + '" style="max-width:150px">' +
    '<option value="open"' + (value === 'closed' ? '' : ' selected') + '>' +
      L('У роботі') + '</option>' +
    '<option value="closed"' + (value === 'closed' ? ' selected' : '') + '>' +
      L('Закритий') + '</option></select>';
}

/* ══════════════ Звіти ══════════════

   Считаются по ленте событий, а не по нынешнему состоянию диалогов:
   состояние знает только последнее значение, а спрашивают всегда про
   прошлое. Диалог переназначили — и весь июнь задним числом стал бы
   заслугой того, кто взял его вчера.

   Среднее показано рядом с медианой и девятым децилем не для полноты.
   Среднее время ответа сдвигает вдвое один забытый на ночь диалог, и
   человек делает вывод о смене, которая работала нормально. Медиана
   говорит про обычный день, девятый дециль — про худшее, что
   случается регулярно. */

var RP = { days: 7, channelId: [], userId: [], tab: 'overview', data: null, breaches: null };

/* Проваливание из отчёта в переписку. Держится отдельно от фильтров и
   видно на экране полоской: скрытое состояние списка — это когда
   человек не понимает, почему в нём один диалог. */
var DRILL = null;

function rpFrom(){
  var d = new Date();
  d.setDate(d.getDate() - RP.days);
  return d;
}

/** Секунды человеческими словами: «12 хв», «2 год 5 хв», «—». */
function dur(sec){
  if (sec == null) return '—';
  var s = Math.max(0, Math.round(sec));
  if (s < 60) return s + L(' с');
  var m = Math.round(s / 60);
  if (m < 60) return m + L(' хв');
  var h = Math.floor(m / 60);
  return h + L(' год ') + (m % 60) + L(' хв');
}

/**
 * Отчёты разложены по страницам, а не свалены в одну простыню.
 *
 * Причина простая: вопросы разные. «Как мы вообще работаем» смотрят раз
 * в неделю, «какой канал тонет» — когда что-то пошло не так, «кто
 * сколько сделал» — в конце месяца, «где мы нарушили обещание» — сразу
 * после жалобы. Одна страница со всем этим заставляет каждый раз
 * искать глазами свой кусок среди четырёх чужих.
 *
 * Полоса отбора общая для всех страниц: период и каналы человек
 * выбирает один раз, а не заново на каждой вкладке.
 */
var RP_TABS = [
  ['overview', 'Огляд'],
  ['when', 'Коли пишуть'],
  ['channels', 'Канали'],
  ['team', 'Команда'],
  ['sla', 'SLA'],
];

function rpQuery(){
  var p = ['from=' + encodeURIComponent(rpFrom().toISOString())];
  if (RP.channelId.length) p.push('channelId=' + encodeURIComponent(RP.channelId.join(',')));
  if (RP.userId.length) p.push('userId=' + encodeURIComponent(RP.userId.join(',')));
  return p.join('&');
}

/** Выгрузка таблицы. Разделитель — точка с запятой: так Excel в наших
    краях открывает файл сразу, а не одной колонкой. */
function csvDump(name, head, rows){
  var nl = String.fromCharCode(10);
  var cell = function(v){
    var t = String(v == null ? '' : v);
    return t.indexOf(';') >= 0 || t.indexOf('"') >= 0 || t.indexOf(nl) >= 0
      ? '"' + t.split('"').join('""') + '"' : t;
  };
  var body = [head].concat(rows).map(function(r){ return r.map(cell).join(';') }).join(nl);
  // Метка порядка байтов: без неё Excel читает кириллицу как кракозябры.
  var blob = new Blob([String.fromCharCode(65279) + body], { type:'text/csv;charset=utf-8' });
  var a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name + '-' + new Date().toISOString().slice(0, 10) + '.csv';
  a.click();
  setTimeout(function(){ URL.revokeObjectURL(a.href) }, 1000);

  /* Отметка в журнал. Таблица собирается здесь, в браузере, из того,
     что он уже получил, — перехватить выгрузку на сервере негде.
     Поэтому о ней сообщаем сами. Молча не удалось — не беда: ответ
     на вопрос «хто виніс дані» даёт отметка о чтении, её ставит
     сервер и обойти её нечем. */
  api('/audit/export', { method:'POST', body:{ what: name, rows: rows.length } })
    .catch(function(){});
}

/** Доля в процентах, без деления на ноль. */
function pct(part, whole){
  if (!whole) return '—';
  return Math.round(part / whole * 100) + '%';
}

function tabReports(){
  var calls = [api('/analytics?' + rpQuery())];
  if (RP.tab === 'sla') calls.push(api('/analytics/breaches?' + rpQuery()).catch(function(){
    return { breaches: [] };
  }));

  Promise.all(calls).then(function(res){
    RP.data = res[0];
    RP.breaches = res[1] || null;
    var d = RP.data, t = d.totals || {};

    /* Отбор стоит в шапке, рядом с названием: он относится ко всему
       отчёту сразу, а не к той вкладке, под которой лежал. */
    /* В шапке справа только период: это первое, что меняют. Отбор по
       каналам и людям и выгрузка стоят строкой ниже, рядом с
       вкладками, — они уточняют уже выбранный отчёт. */
    var bar = '<div class="rpseg" role="group">' +
      [[7, L('7 днів')], [30, L('30 днів')], [90, L('90 днів')]].map(function(x){
        return '<button' + (RP.days === x[0] ? ' class="on"' : '') +
          ' data-days="' + x[0] + '">' + esc(x[1]) + '</button>';
      }).join('') + '</div>';
    var filt = '<div class="rpbar">' +
      '<button class="fbtn" id="rpCh"></button>' +
      '<button class="fbtn" id="rpUs"></button>' +
      L('<button class="ghost mini" id="rpCsv">CSV</button>') +
      '</div>';

    pageBox().innerHTML = '<div class="pg wide">' +
      pageHead(L('Звіти'), rpSummary(d, t) ||
        (L('Рахуються за стрічкою подій: те, що сталося, а не те, як воно виглядає зараз. ') +
        L('Час відповіді — у робочих годинах компанії.')), bar) +

      '<div class="rprow"><div class="tabs rptabs">' +
      RP_TABS.map(function(x){
        return '<button class="tab' + (RP.tab === x[0] ? ' on' : '') +
          '" data-rtab="' + x[0] + '">' + esc(L(x[1])) + '</button>';
      }).join('') + '</div>' + filt + '</div>' +

      (RP.tab === 'overview' ? rpOverview(d, t)
        : RP.tab === 'when' ? rpWhen(d)
        : RP.tab === 'channels' ? rpChannels(d)
        : RP.tab === 'team' ? rpTeam(d)
        : rpSla(d, t)) +
      '</div>';

    Array.prototype.forEach.call(pageBox().querySelectorAll('[data-days]'), function(b){
      b.onclick = function(){ RP.days = Number(b.dataset.days); tabReports() };
    });
    Array.prototype.forEach.call(pageBox().querySelectorAll('[data-rtab]'), function(b){
      b.onclick = function(){ RP.tab = b.dataset.rtab; tabReports() };
    });

    function paintRp(){
      el('rpCh').textContent = RP.channelId.length
        ? L('Каналів: ') + RP.channelId.length : L('Усі канали');
      el('rpUs').textContent = RP.userId.length
        ? L('Співробітників: ') + RP.userId.length : L('Усі співробітники');
      el('rpCh').classList.toggle('on', RP.channelId.length > 0);
      el('rpUs').classList.toggle('on', RP.userId.length > 0);
    }
    paintRp();

    el('rpCh').onclick = function(ev){
      ev.stopPropagation();
      pickMany(el('rpCh'), CHANNELS.map(function(c){
        return { v:c.id, t:c.display_name || CH[c.type] || c.type };
      }), RP.channelId, L('Усі канали'), function(out){ RP.channelId = out; tabReports() });
    };
    el('rpUs').onclick = function(ev){
      ev.stopPropagation();
      pickMany(el('rpUs'), (USERS.length ? USERS : MATES).map(function(u){
        return { v:u.id, t:u.full_name || u.name || u.email };
      }), RP.userId, L('Усі співробітники'), function(out){ RP.userId = out; tabReports() });
    };
    el('rpCsv').onclick = rpExport;

    /* Проваливание: строка таблицы — это не итог, а вопрос «а что там».
       Щелчок по каналу или человеку переносит в список чатов уже с этим
       отбором, щелчок по просрочке открывает саму переписку. */
    Array.prototype.forEach.call(pageBox().querySelectorAll('[data-drill-ch]'), function(r){
      r.onclick = function(){ drillTo({ channelId: [r.dataset.drillCh] }) };
    });
    Array.prototype.forEach.call(pageBox().querySelectorAll('[data-drill-us]'), function(r){
      r.onclick = function(){ drillTo({ assignee: [r.dataset.drillUs] }) };
    });
    Array.prototype.forEach.call(pageBox().querySelectorAll('[data-drill-conv]'), function(r){
      r.onclick = function(){ drillConv(r.dataset.drillConv) };
    });

    if (RP.tab === 'sla') wireSla(d.sla || {});
    if (RP.tab === 'team') wireKpi();
  }).catch(sErr);
}

/* ══════════════ Графики ══════════════ */

/**
 * Подсказка под курсором.
 *
 * Одна на всю страницу и вешается один раз: столбцов в отчёте сотни, и
 * свой обработчик на каждом — это сотни обработчиков, которые надо
 * снимать при каждой перерисовке.
 *
 * Подписывать каждое значение прямо на графике нельзя: числа на каждом
 * пикселе не читаются. Поэтому значения живут в подсказке, а рядом с
 * графиком всегда есть таблица с теми же числами — для тех, кому мышь
 * не помощник.
 */
var TIP = null;

function tipShow(text, x, y){
  if (!TIP){
    TIP = document.createElement('div');
    TIP.className = 'vtip';
    document.body.appendChild(TIP);
  }
  TIP.textContent = text;
  TIP.style.display = 'block';
  var w = TIP.offsetWidth, h = TIP.offsetHeight;
  TIP.style.left = Math.max(8, Math.min(x + 14, window.innerWidth - w - 8)) + 'px';
  TIP.style.top = Math.max(8, y - h - 12) + 'px';
}

function tipHide(){ if (TIP) TIP.style.display = 'none' }

function wireTips(){
  document.addEventListener('mouseover', function(e){
    var n = e.target && e.target.closest ? e.target.closest('[data-tip]') : null;
    if (n) tipShow(n.dataset.tip, e.clientX, e.clientY);
  });
  document.addEventListener('mousemove', function(e){
    if (!TIP || TIP.style.display === 'none') return;
    var n = e.target && e.target.closest ? e.target.closest('[data-tip]') : null;
    if (n) tipShow(n.dataset.tip, e.clientX, e.clientY);
    else tipHide();
  });
  document.addEventListener('mouseout', function(e){
    var n = e.target && e.target.closest ? e.target.closest('[data-tip]') : null;
    if (n) tipHide();
  });
  window.addEventListener('scroll', tipHide, true);
}

/** Круглое число для верхней линии сетки: 7 превращается в 10, 43 — в 50. */
function niceTop(v){
  if (v <= 5) return 5;
  var p = Math.pow(10, String(Math.round(v)).length - 1);
  return Math.ceil(v / (p / 2)) * (p / 2);
}

/**
 * Два ряда по дням.
 *
 * Именно столбцы, а не линия: дни дискретны, и линия между вторником и
 * средой рисует значения, которых не существует. Ряда два — входящие и
 * исходящие; третьим тут была бы уже каша.
 *
 * Подписи дней прореживаются: на месяце тридцать подписей налезают
 * друг на друга и не читаются ни одна.
 */
function vizDays(days, a, b, labelA, labelB){
  if (!days.length) return '';
  var top = niceTop(Math.max.apply(null, [1].concat(days.map(function(x){
    return Math.max(x[a] || 0, x[b] || 0);
  }))));
  var every = days.length > 24 ? 7 : days.length > 12 ? 2 : 1;

  return '<div class="viz">' +
    '<div class="vgrid">' +
      [0, 0.5, 1].map(function(k){
        return '<u style="top:' + Math.round((1 - k) * 100) + '%"><b>' +
          esc(Math.round(top * k)) + '</b></u>';
      }).join('') +
    '</div>' +
    '<div class="vbars">' +
      days.map(function(x, i){
        var t = fmtDate(x.day) + NL + labelA + ': ' + (x[a] || 0) + NL + labelB + ': ' + (x[b] || 0);
        return '<div class="vday" data-tip="' + esc(t) + '">' +
          '<div class="vcol">' +
            '<i class="a" style="height:' + Math.round((x[a] || 0) / top * 100) + '%"></i>' +
            '<i class="b" style="height:' + Math.round((x[b] || 0) / top * 100) + '%"></i>' +
          '</div>' +
          '<span>' + (i % every === 0 || i === days.length - 1 ? esc(x.day.slice(5)) : '') + '</span>' +
        '</div>';
      }).join('') +
    '</div>' +
    '<div class="vlegend">' +
      '<span><i style="background:var(--viz1)"></i>' + esc(labelA) + '</span>' +
      '<span><i style="background:var(--viz2)"></i>' + esc(labelB) + '</span>' +
    '</div>' +
  '</div>';
}

/**
 * Распределение времени первой ответа.
 *
 * Медиана говорит про обычный случай, девятый дециль — про худшее, но
 * форму не показывает ни то ни другое: бывает, что половина ответов
 * уходит за минуту, а вторая — за час, и «медиана двадцать минут»
 * описывает случай, которого не было ни разу.
 */
var WAIT_LABELS = [
  L('до 5 хвилин'), L('5–15 хвилин'), L('15–30 хвилин'),
  L('30–60 хвилин'), L('1–4 години'), L('довше 4 годин')
];

function vizWait(buckets){
  var list = buckets || [];
  var total = list.reduce(function(s, x){ return s + (x.count || 0) }, 0);
  if (!total) return L('<div class="hint">Відповідей за цей період не було.</div>');
  var top = Math.max.apply(null, [1].concat(list.map(function(x){ return x.count || 0 })));

  return '<div class="viz">' + list.map(function(x){
    var share = Math.round((x.count || 0) / total * 100);
    return '<div class="vrow" data-tip="' + esc(WAIT_LABELS[x.bucket] + ': ' + x.count + ' (' + share + '%)') + '">' +
      '<span>' + esc(WAIT_LABELS[x.bucket] || '') + '</span>' +
      '<span class="f"><i style="width:' + Math.round((x.count || 0) / top * 100) + '%"></i></span>' +
      '<span class="n">' + esc(x.count || 0) + '</span>' +
    '</div>';
  }).join('') + '</div>';
}

/**
 * Когда пишут клиенты: часы против дней недели.
 *
 * Единственная картинка в отчёте, по которой составляют расписание
 * смен. Один тон от светлого к тёмному: величина одна, и цвет обязан
 * читаться как «больше», а не как «другое». Радуга здесь была бы
 * красивой и нечитаемой.
 */
var DOW = [L('Пн'), L('Вт'), L('Ср'), L('Чт'), L('Пт'), L('Сб'), L('Нд')];

function vizHeat(cells){
  var list = cells || [];
  if (!list.length) return L('<div class="hint">Вхідних за цей період не було.</div>');

  var byKey = {}, top = 0;
  list.forEach(function(c){
    byKey[c.dow + ':' + c.hour] = c.count;
    if (c.count > top) top = c.count;
  });

  var head = '<div class="vheat"><span class="h"></span>' +
    Array.from({ length: 24 }, function(_, h){
      return '<span class="h" style="text-align:center">' + (h % 3 === 0 ? h : '') + '</span>';
    }).join('') +
    [1, 2, 3, 4, 5, 6, 7].map(function(d){
      return '<span class="h">' + DOW[d - 1] + '</span>' +
        Array.from({ length: 24 }, function(_, h){
          var n = byKey[d + ':' + h] || 0;
          // Пять ступеней: больше глаз всё равно не различает, а
          // меньше — и вечерний пик сливается с обеденным.
          var step = !n ? 0 : Math.min(5, Math.ceil(n / top * 5));
          var t = DOW[d - 1] + ', ' + h + ':00 — ' + n;
          return '<span class="c' + (step ? ' s' + step : '') + '" data-tip="' + esc(t) + '"></span>';
        }).join('');
    }).join('') +
    '</div>';

  return head +
    '<div class="vscale">' + L('менше') +
      [1, 2, 3, 4, 5].map(function(s){ return '<i style="background:var(--heat' + s + ')"></i>' }).join('') +
      L('більше · до ') + esc(top) + L(' за годину') +
    '</div>';
}

/** Доли по величине: один ряд, поэтому один тон и подпись у каждого. */
function vizShare(rows, label, value, total){
  var top = Math.max.apply(null, [1].concat(rows.map(function(r){ return r[value] || 0 })));
  return '<div class="viz">' + rows.map(function(r){
    var share = total ? Math.round((r[value] || 0) / total * 100) : 0;
    return '<div class="vrow" data-tip="' + esc(r[label] + ': ' + (r[value] || 0) + ' (' + share + '%)') + '">' +
      '<span>' + esc(r[label]) + '</span>' +
      '<span class="f"><i style="width:' + Math.round((r[value] || 0) / top * 100) + '%"></i></span>' +
      '<span class="n">' + esc(r[value] || 0) + '</span>' +
    '</div>';
  }).join('') + '</div>';
}

function rpOverview(d, t){
  var days = d.byDay || [];
  var msgs = (t.messagesIn || 0) + (t.messagesOut || 0);
  var p = d.prev || {};
  var f = d.faces || {};
  var top = d.topContacts || [];

  return rpBento(d, t) +

    '<div class="nums rp-more">' +
    numD(t.messagesIn, L('вхідних'), t.messagesIn, p.messagesIn) +
    numD(t.messagesOut, L('вихідних'), t.messagesOut, p.messagesOut) +
    num(t.conversations ? (msgs / t.conversations).toFixed(1) : '—', L('повідомлень на діалог')) +
    num(pct(f.fresh, f.total), L('частка нових')) +
    '</div>' +

    L('<div class="pg-sec"><h3>Час першої відповіді</h3><div class="card">') +
    '<div class="nums">' +
    numD(dur(t.medianWait), L('медіана'), t.medianWait, p.medianWait, true) +
    num(dur(t.avgWait), L('середнє')) +
    numD(dur(t.p90Wait), L('9 з 10 швидше ніж'), t.p90Wait, p.p90Wait, true) +
    num(pct(t.repliedConversations, t.conversations), L('діалогів з відповіддю')) +
    '</div>' +
    L('<div class="hint">Медіана — про звичайний день: половина клієнтів дочекалась швидше. ') +
    L('Середнє один забутий на ніч діалог зсуває вдвічі, тому дивіться на обидва числа.</div>') +
    '</div></div>' +

    L('<div class="pg-sec"><h3>Закриття</h3><div class="card">') +
    '<div class="nums">' +
    numD(t.resolved, L('закрито'), t.resolved, p.resolved) +
    num(dur((d.resolve || {}).median), L('медіана до закриття')) +
    num(dur((d.resolve || {}).avg), L('середнє до закриття')) +
    num(pct(t.resolved, t.conversations), L('від нових')) +
    '</div>' +
    L('<div class="hint">Час до закриття рахується за календарем, а не в робочих годинах: ') +
    L('діалог живе і вночі, і у вихідні, і саме стільки клієнт чекає розвʼязки.</div>') +
    '</div></div>' +

    L('<div class="pg-sec"><h3>Розподіл часу першої відповіді</h3><div class="card">') +
    vizWait(d.waitBuckets) +
    L('<div class="hint">Медіана ховає форму: буває, що половина відповідей іде за хвилину, ') +
    L('а друга половина — за годину, і «медіана 20 хвилин» описує випадок, якого не було жодного разу.</div>') +
    '</div></div>' +

    (days.length
      ? L('<div class="pg-sec"><h3>Повідомлення по днях</h3><div class="card">') +
        vizDays(days, 'messagesIn', 'messagesOut', L('вхідні'), L('вихідні')) +
        '</div></div>' +
        L('<div class="pg-sec"><h3>Діалоги по днях</h3><div class="card">') +
        vizDays(days, 'conversations', 'resolved', L('нові'), L('закриті')) +
        L('<div class="hint">Нові і закриті поруч: якщо закритих постійно менше, черга росте, ') +
        L('і це видно раніше, ніж за скаргами.</div>') +
        '</div></div>'
      : '');
}

/* Отчёт одной фразой — под заголовком, как на макете: сколько
   обращений за период, больше или меньше прошлого и какой день был
   самым тяжёлым. Пока обращений нет, фразы нет: вернётся пустая
   строка, и под заголовком останется пояснение, как отчёт считается. */
function rpSummary(d, t){
  var n = Number(t.conversations || 0);
  if (!n) return '';
  var prev = Number((d.prev || {}).conversations || 0);
  var s = L('За ') + RP.days + ' ' + plural(RP.days, L('день'), L('дні'), L('днів')) + ' — ' + n + ' ' +
    plural(n, L('звернення'), L('звернення'), L('звернень'));
  if (prev > 0 && prev !== n){
    var diff = Math.round((n - prev) / prev * 100);
    if (diff) s += L(', на ') + Math.abs(diff) + (diff > 0 ? L('% більше') : L('% менше')) +
      L(', ніж за попередній період');
  }
  s += '.';
  var days = d.byDay || [], peak = null;
  days.forEach(function(x){ if (x.conversations > 0 && (!peak || x.conversations > peak.conversations)) peak = x });
  if (peak && days.length > 1){
    s += ' ' + L('Найважчий день — ') +
      new Date(peak.day).toLocaleDateString(locale(), { weekday:'long', day:'numeric', month:'long' }) + '.';
  }
  return esc(s);
}

/* Насколько число выросло или упало против прошлого периода. Рост с
   нуля не считаем: «+∞%» — не сведение. */
function rpDelta(now, before, lowerIsBetter){
  var a = Number(now || 0), b = Number(before || 0);
  if (!(b > 0) || a === b) return '';
  var diff = Math.round(((a - b) / b) * 100);
  if (!diff) return '';
  var up = diff > 0, good = lowerIsBetter ? !up : up;
  return '<span class="dl ' + (good ? 'up' : 'dn') + '">' + (up ? '+' : '') + diff + '% ' +
    (RP.days === 7 ? L('до минулого тижня') : RP.days === 30 ? L('до минулого місяця')
      : L('до минулого періоду')) + '</span>';
}

/**
 * Верх обзора — то, ради чего в отчёт заходят: сколько обращений,
 * как быстро отвечаем, сколько ждут прямо сейчас и держим ли обещание.
 * Под ними четыре панели: дни, каналы, самые «дорогие» клиенты и
 * сколько среди написавших новых. Подробные таблицы идут ниже.
 */
function rpBento(d, t){
  var p = d.prev || {}, f = d.faces || {}, sla = d.sla || {};
  var days = d.byDay || [];
  var chans = (d.byChannel || []).slice().sort(function(a, b){
    return b.messagesIn - a.messagesIn }).slice(0, 6);
  var top = (d.topContacts || []).slice(0, 5);
  var judged = (t.replyInTime || 0) + (t.replyLate || 0);
  var promised = !!(sla.firstReplyMinutes && judged);
  var share = promised ? Math.round(t.replyInTime / judged * 100)
    : t.conversations ? Math.round((t.repliedConversations || 0) / t.conversations * 100) : null;
  if (share != null) share = Math.max(0, Math.min(100, share));
  var waiting = Number(COUNTS.waiting || 0);

  /* Больше месяца столбиками по дню не читается: складываем в недели. */
  var bars = days.map(function(x){ return { day:x.day, n:x.conversations } });
  var weekly = bars.length > 31;
  if (weekly){
    var packed = [];
    bars.forEach(function(x, i){
      if (i % 7 === 0) packed.push({ day:x.day, n:0 });
      packed[packed.length - 1].n += x.n;
    });
    bars = packed;
  }
  var maxBar = Math.max.apply(null, [1].concat(bars.map(function(x){ return x.n })));
  var peak = -1;
  bars.forEach(function(x, i){ if (x.n > 0 && (peak < 0 || x.n > bars[peak].n)) peak = i });
  var barLabel = function(x){
    var dt = new Date(x.day);
    return bars.length <= 8 && !weekly
      ? dt.toLocaleDateString(locale(), { weekday:'short' })
      : dt.toLocaleDateString(locale(), { day:'numeric', month: weekly ? 'numeric' : undefined });
  };
  var maxCh = Math.max.apply(null, [1].concat(chans.map(function(c){ return c.messagesIn })));
  var none = '<div class="hint">' + L('За цей період подій не було.') + '</div>';

  return '<div class="kpis">' +
    '<div class="kpi"><span>' + L('Звернень') + '</span><b>' + esc(t.conversations || 0) + '</b>' +
      rpDelta(t.conversations, p.conversations) + '</div>' +
    '<div class="kpi"><span>' + L('Перша відповідь, медіана') + '</span><b>' + esc(dur(t.medianWait)) + '</b>' +
      rpDelta(t.medianWait, p.medianWait, true) + '</div>' +
    '<div class="kpi"><span>' + L('Чекають просто зараз') + '</span><b>' + waiting + '</b>' +
      (waiting ? '<span class="dl fl">' + L('у черзі відкритих') + '</span>' : '') + '</div>' +
    (share == null ? '' :
      '<div class="kpi solid"><div class="ringw"><svg viewBox="0 0 100 100" aria-hidden="true">' +
        '<defs><linearGradient id="rpG" x1="0" y1="0" x2="1" y2="1">' +
        '<stop offset="0" style="stop-color:var(--brand1)"/><stop offset="1" style="stop-color:var(--brand2)"/>' +
        '</linearGradient></defs>' +
        '<circle class="bg" cx="50" cy="50" r="42"/>' +
        '<circle class="fg" cx="50" cy="50" r="42" style="stroke-dashoffset:' +
          Math.round(264 - 264 * share / 100) + '"/></svg><b>' + share + '%</b></div>' +
        '<div class="ringt"><span>' + (promised ? L('відповіли вчасно') : L('отримали відповідь')) + '</span>' +
        (promised ? '<em>' + L('обіцянка: ') + esc(dur(sla.firstReplyMinutes * 60)) + '</em>' : '') +
        '</div></div>') +
    '</div>' +

    '<div class="bento">' +
    '<div class="card"><h3>' + (weekly ? L('Звернення по тижнях') : L('Звернення по днях')) + '</h3>' +
      (bars.length
        ? '<div class="chart">' + bars.map(function(x, i){
            return '<div' + (i === peak ? ' class="on"' : '') + '><em>' + x.n + '</em>' +
              '<i style="height:' + Math.max(4, Math.round(x.n / maxBar * 100)) + '%"></i>' +
              '<span>' + esc(barLabel(x)) + '</span></div>';
          }).join('') + '</div>'
        : none) + '</div>' +

    '<div class="card"><h3>' + L('Канали') + '</h3>' +
      (chans.length
        ? chans.map(function(c){
            return '<div class="hb" data-ch="' + esc(c.type || 'custom') + '"><span>' +
              esc(c.name || CH[c.type] || c.type) + '</span><u><i style="width:' +
              Math.max(2, Math.round(c.messagesIn / maxCh * 100)) + '%"></i></u><em>' +
              c.messagesIn + '</em></div>';
          }).join('')
        : none) + '</div>' +

    '<div class="card"><h3>' + L('Хто займає найбільше часу') + '</h3>' +
      (top.length
        ? top.map(function(c){
            return '<div class="tbr"><span class="tav" style="' + avStyle(c.name || c.id) + '">' +
              esc(initials(c.name)) + '</span><span class="tn">' + esc(c.name || L('Без імені')) +
              '</span><b>' + c.messagesIn + ' ' +
              plural(c.messagesIn, L('повідомлення'), L('повідомлення'), L('повідомлень')) + '</b></div>';
          }).join('')
        : none) + '</div>' +

    '<div class="card"><h3>' + L('Люди') + '</h3>' +
      '<div class="hint">' + L('Нові і ті, хто повернувся') + '</div>' +
      '<div class="split"><i style="width:' + (f.total ? Math.round(f.fresh / f.total * 100) : 0) + '%"></i></div>' +
      '<div class="kv3"><span>' + L('Нових') + '</span><b>' + esc(f.fresh || 0) + '</b>' +
      '<span>' + L('Повернулись') + '</span><b>' + esc(f.known || 0) + '</b></div></div>' +
    '</div>';
}

function rpChannels(d){
  var list = d.byChannel || [];
  if (!list.length) return L('<div class="card"><div class="hint">За цей період подій не було.</div></div>');
  var top = Math.max.apply(null, [1].concat(list.map(function(c){ return c.messagesIn })));

  return '<div class="card">' +
    '<div class="mtxwrap"><table class="mtx"><thead><tr>' +
    L('<th>Канал</th><th>Діалогів</th><th>Вхідних</th><th>Вихідних</th><th>Медіана</th><th></th>') +
    '</tr></thead><tbody>' +
    list.map(function(c){
      return '<tr data-drill-ch="' + esc(c.id) + '" style="cursor:pointer" title="' +
        L('Показати ці чати') + '"><td>' + esc(c.name || CH[c.type] || c.type) + '</td><td>' +
        c.conversations + '</td><td>' + c.messagesIn + '</td><td>' + c.messagesOut +
        '</td><td>' + esc(dur(c.medianWait)) + '</td>' +
        '<td style="width:120px"><span class="sbar"><i style="width:' +
        Math.round(c.messagesIn / top * 100) + '%"></i></span></td></tr>';
    }).join('') + '</tbody></table></div>' +
    L('<div class="hint">Рядок клікається: відкриється список чатів цього каналу.</div></div>') +

    L('<div class="pg-sec"><h3>Частки каналів</h3><div class="card">') +
    vizShare(list.map(function(c){
      return { name: c.name || CH[c.type] || c.type, messagesIn: c.messagesIn };
    }), 'name', 'messagesIn', list.reduce(function(s2, c){ return s2 + (c.messagesIn || 0) }, 0)) +
    L('<div class="hint">Рахуємо по вхідних: саме вони показують, звідки насправді йдуть клієнти, ') +
    L('а не де ми більше написали.</div>') +
    '</div></div>';
}

/**
 * Когда пишут клиенты.
 *
 * Отдельная вкладка, а не картинка в обзоре: по ней составляют
 * расписание смен, и смотреть её приходят отдельно.
 */
function rpWhen(d){
  return L('<div class="pg-sec"><h3>Коли пишуть клієнти</h3><div class="card">') +
    vizHeat(d.heat) +
    L('<div class="hint">Години у вашому часовому поясі. Темніше — більше вхідних. ') +
    L('За цією картинкою складають графік змін: порожні ранки і завалений вечір видно одразу.</div>') +
    '</div></div>';
}

/**
 * План рядом с фактом.
 *
 * Голое «18 відповідей» не значит ничего: восемнадцать за неделю на
 * одном канале — хорошо, на четырёх — беда. План считается из дневной
 * цели и числа рабочих дней в периоде, и это число тут же написано,
 * чтобы не гадать, откуда взялось.
 */
function planCell(fact, perDay, days){
  if (!perDay) return String(fact);
  var plan = perDay * Math.max(days, 1);
  var p = Math.round(fact / plan * 100);
  return fact + '<span class="dim"> / ' + plan + '</span>' +
    '<div class="plan"><i class="' + (p >= 100 ? 'ok' : p >= 70 ? 'mid' : 'bad') +
    '" style="width:' + Math.min(p, 100) + '%"></i></div>';
}

function rpTeam(d){
  var list = d.byUser || [];
  if (!list.length) return L('<div class="card"><div class="hint">За цей період ніхто не відповідав.</div></div>');
  var days = d.workingDays || 1;
  var base = d.goalDefault || {};

  return '<div class="card">' +
    '<div class="mtxwrap"><table class="mtx"><thead><tr>' +
    L('<th>Співробітник</th><th>Відповідей</th><th>Закрито</th><th>У строк</th><th>Медіана</th><th></th>') +
    '</tr></thead><tbody>' +
    list.map(function(u){
      var g = u.goal || {};
      return '<tr><td><span data-drill-us="' + esc(u.id) + '" style="cursor:pointer" title="' +
        L('Показати ці чати') + '">' + esc(u.name) + '</span>' +
        (u.goalOwn ? L(' <span class="pill">своя ціль</span>') : '') + '</td>' +
        '<td>' + planCell(u.replies, g.repliesPerDay, days) + '</td>' +
        '<td>' + planCell(u.resolved, g.resolvedPerDay, days) + '</td>' +
        '<td>' + (u.inTimePercent == null ? '—'
          : u.inTimePercent + '%' + (g.inTimePercent
              ? '<span class="dim"> / ' + g.inTimePercent + '%</span>' : '')) + '</td>' +
        '<td>' + esc(dur(u.medianWait)) + '</td>' +
        '<td><button class="ghost mini" data-goal="' + esc(u.id) + '" data-name="' +
          esc(u.name) + L('">Ціль</button></td></tr>');
    }).join('') + '</tbody></table></div>' +
    L('<div class="hint">План — це денна ціль, помножена на робочі дні періоду: їх тут ') + days +
    L('. Імʼя клікається — відкриється список чатів цієї людини. ') +
    L('Числа — про роботу, а не про людину: у того, кому дістаються складні звернення, медіана буде гіршою.</div>') +
    '</div>' +

    L('<div class="pg-sec"><h3>Спільна ціль</h3><div class="card">') +
    '<div class="acts" style="margin-top:0">' +
    L('<label class="ntev">Відповідей на день <input id="kpiRep" type="number" min="0" max="100" style="max-width:90px"></label>') +
    L('<label class="ntev">Закриттів на день <input id="kpiRes" type="number" min="0" max="100" style="max-width:90px"></label>') +
    L('<label class="ntev">У строк, % <input id="kpiPct" type="number" min="0" max="100" style="max-width:90px"></label>') +
    L('<button id="kpiSave">Зберегти</button></div>') +
    L('<div class="hint">Нуль — цілі немає, і тоді в таблиці просто факт без плану: ') +
    L('вигадана ціль гірша за її відсутність, бо за нею потім розмовляють з людьми. ') +
    L('Ціль однієї людини задається кнопкою «Ціль» у її рядку.</div>') +
    '<div class="err" id="kpiErr"></div></div></div>' +
    '<span id="kpiBase" data-r="' + (base.repliesPerDay || 0) + '" data-c="' +
      (base.resolvedPerDay || 0) + '" data-p="' + (base.inTimePercent || 0) + '"></span>';
}

function rpSla(d, t){
  var sla = d.sla || {};
  var br = (RP.breaches || {}).breaches || [];
  var total = (t.replyInTime || 0) + (t.replyLate || 0);

  return L('<div class="card"><h3>Обіцянка</h3>') +
    '<div class="acts" style="margin-top:0">' +
    L('<label class="ntev">Перша відповідь, хвилин <input id="slaFirst" type="number" min="0" max="2880" style="max-width:110px"></label>') +
    L('<label class="ntev">Закриття, хвилин <input id="slaResolve" type="number" min="0" max="2880" style="max-width:110px"></label>') +
    L('<button id="slaSave">Зберегти</button></div>') +
    L('<div class="hint">Нуль — не обіцяємо нічого, і тоді жодне число не називається простроченням: ') +
    L('вигадати обіцянку за компанію гірше, ніж не мати її. Рахується в робочих годинах.</div>') +
    '<div class="err" id="slaErr"></div></div>' +

    (sla.firstReplyMinutes
      ? L('<div class="pg-sec"><h3>Як тримаємо</h3><div class="card">') +
        '<div class="nums">' +
        num(t.replyInTime, L('у строк')) +
        num(t.replyLate, L('прострочено')) +
        num(pct(t.replyInTime, total), L('вкладаємось')) +
        num(dur(sla.firstReplyMinutes * 60), L('обіцяно')) +
        '</div></div></div>' +

        L('<div class="pg-sec"><h3>Прострочення</h3><div class="card">') +
        (br.length
          ? '<div class="mtxwrap"><table class="mtx"><thead><tr>' +
            L('<th>Клієнт</th><th>Канал</th><th>Хто відповів</th><th>Чекав</th><th>За годинником</th>') +
            '</tr></thead><tbody>' +
            br.map(function(x){
              return '<tr data-drill-conv="' + esc(x.conversationId) + '" style="cursor:pointer" title="' +
                L('Відкрити переписку') + '"><td>' + esc(x.contact || L('Без імені')) + '</td><td>' +
                esc(x.channel || CH[x.channelType] || '') + '</td><td>' + esc(x.user || '—') +
                '</td><td>' + esc(dur(x.waitSeconds)) + '</td><td>' + esc(dur(x.clockSeconds)) +
                '</td></tr>';
            }).join('') + '</tbody></table></div>' +
            L('<div class="hint">Рядок клікається: відкриється сама переписка. ') +
            L('«Чекав» — у робочих годинах, «за годинником» — як це відчув клієнт.</div>')
          : L('<div class="hint">Жодного прострочення за цей період.</div>')) +
        '</div></div>'
      : L('<div class="hint">Поки обіцянки немає, рахувати прострочення нема від чого.</div>'));
}

/**
 * Настройка целей.
 *
 * Общая цель — полем на странице, личная — окошком в строке человека.
 * Личных целей обычно одна-две: раздавать их всем через таблицу из
 * трёх полей на каждого значит показывать двадцать пустых полей ради
 * двух заполненных.
 */
function wireKpi(){
  var base = el('kpiBase');
  if (!base) return;
  el('kpiRep').value = base.dataset.r;
  el('kpiRes').value = base.dataset.c;
  el('kpiPct').value = base.dataset.p;

  el('kpiSave').onclick = function(){
    el('kpiErr').textContent = '';
    busy(el('kpiSave'), true);
    saveKpi(null, {
      repliesPerDay: Number(el('kpiRep').value),
      resolvedPerDay: Number(el('kpiRes').value),
      inTimePercent: Number(el('kpiPct').value)
    }).catch(function(){ busy(el('kpiSave'), false) });
  };

  Array.prototype.forEach.call(pageBox().querySelectorAll('[data-goal]'), function(b){
    b.onclick = function(ev){
      ev.stopPropagation();
      var u = (RP.data.byUser || []).filter(function(x){ return x.id === b.dataset.goal })[0] || {};
      var g = u.goalOwn ? (u.goal || {}) : {};
      var box = popBox(b, 'fpick');
      box.innerHTML = '<div style="padding:4px 6px;font-weight:600">' + esc(b.dataset.name) + '</div>' +
        L('<label class="fopt">Відповідей на день <input id="gRep" type="number" min="0" max="100" style="max-width:80px"></label>') +
        L('<label class="fopt">Закриттів на день <input id="gRes" type="number" min="0" max="100" style="max-width:80px"></label>') +
        L('<label class="fopt">У строк, % <input id="gPct" type="number" min="0" max="100" style="max-width:80px"></label>') +
        '<div class="fact">' +
        L('<button class="ghost mini" id="gClr">Як у всіх</button> ') +
        L('<button class="mini" id="gOk">Зберегти</button></div>');
      popAt(box, b);
      el('gRep').value = g.repliesPerDay || 0;
      el('gRes').value = g.resolvedPerDay || 0;
      el('gPct').value = g.inTimePercent || 0;

      // «Как у всех» — это убрать личную цель, а не обнулить её: тогда
      // человек снова попадает под общую, а не остаётся без цели вовсе.
      el('gClr').onclick = function(){
        box.remove();
        saveKpi(b.dataset.goal, { repliesPerDay:0, resolvedPerDay:0, inTimePercent:0 });
      };
      el('gOk').onclick = function(){
        var body = {
          repliesPerDay: Number(el('gRep').value),
          resolvedPerDay: Number(el('gRes').value),
          inTimePercent: Number(el('gPct').value)
        };
        box.remove();
        saveKpi(b.dataset.goal, body);
      };
    };
  });
}

function saveKpi(userId, goal){
  goal.userId = userId;
  return api('/kpi', { method:'PUT', body: goal })
    .then(function(){ tabReports(); toast(L('Ціль збережено')) })
    .catch(function(e){
      var p = e.payload || {};
      if (el('kpiErr')) el('kpiErr').textContent = p.detail || L('Не вдалося зберегти');
      throw e;
    });
}

function wireSla(sla){
  el('slaFirst').value = sla.firstReplyMinutes || 0;
  el('slaResolve').value = sla.resolveMinutes || 0;
  el('slaSave').onclick = function(){
    el('slaErr').textContent = '';
    busy(el('slaSave'), true);
    api('/settings/sla', { method:'PATCH', body:{
      firstReplyMinutes: Number(el('slaFirst').value),
      resolveMinutes: Number(el('slaResolve').value)
    }}).then(function(){ tabReports(); toast(L('Обіцянку збережено')) })
      .catch(function(e){
        var p = e.payload || {};
        el('slaErr').textContent = p.detail || L('Не вдалося зберегти');
        busy(el('slaSave'), false);
      });
  };
}

/** Выгрузка той таблицы, которая сейчас на экране. */
function rpExport(){
  var d = RP.data || {}, t = d.totals || {};
  if (RP.tab === 'channels'){
    csvDump('kanaly', [L('Канал'), L('Діалогів'), L('Вхідних'), L('Вихідних'), L('Медіана, с')],
      (d.byChannel || []).map(function(c){
        return [c.name, c.conversations, c.messagesIn, c.messagesOut, c.medianWait];
      }));
  } else if (RP.tab === 'team'){
    var days = d.workingDays || 1;
    csvDump('komanda', [L('Співробітник'), L('Відповідей'), L('План відповідей'), L('Закрито'),
      L('План закриттів'), L('У строк, %'), L('Медіана, с')],
      (d.byUser || []).map(function(u){
        var g = u.goal || {};
        return [u.name, u.replies, g.repliesPerDay ? g.repliesPerDay * days : '',
          u.resolved, g.resolvedPerDay ? g.resolvedPerDay * days : '',
          u.inTimePercent == null ? '' : u.inTimePercent, u.medianWait];
      }));
  } else if (RP.tab === 'sla'){
    csvDump('sla', [L('Клієнт'), L('Канал'), L('Хто відповів'), L('Чекав, с'), L('За годинником, с')],
      (((RP.breaches || {}).breaches) || []).map(function(x){
        return [x.contact, x.channel, x.user, x.waitSeconds, x.clockSeconds];
      }));
  } else {
    csvDump('po-dnyah', [L('День'), L('Вхідних'), L('Вихідних'), L('Нових діалогів')],
      (d.byDay || []).map(function(x){
        return [x.day, x.messagesIn, x.messagesOut, x.conversations];
      }).concat([[]], [[L('Разом'), t.messagesIn, t.messagesOut, t.conversations]]));
  }
}

/** Из отчёта — в список чатов с этим отбором. */
function drillTo(filters){
  DRILL = null;
  F.status = 'all';
  F.channelId = filters.channelId || [];
  F.assignee = filters.assignee || [];
  F.tag = [];
  F.statusId = [];
  F.q = '';
  if (el('fQ')) el('fQ').value = '';
  Array.prototype.forEach.call(document.querySelectorAll('.tab[data-status]'), function(x){
    x.classList.toggle('on', x.dataset.status === 'all');
  });
  setView('chats');
  paintFilters();
  paintDrill();
  lastList = null;
  refresh();
}

/** Из отчёта — прямо в переписку. */
function drillConv(id){
  DRILL = id;
  F.status = 'all';
  F.channelId = []; F.assignee = []; F.tag = []; F.statusId = []; F.q = '';
  setView('chats');
  paintFilters();
  paintDrill();
  lastList = null;
  refresh().then(function(){ openConv(id) });
}

function paintDrill(){
  var box = el('drill');
  if (!box) return;
  box.style.display = DRILL ? 'flex' : 'none';
  if (!DRILL) return;
  box.innerHTML = L('<span>Показаний один діалог зі звіту.</span>') +
    L('<button class="ghost mini" id="drillOff">Показати всі</button>');
  el('drillOff').onclick = function(){
    DRILL = null;
    paintDrill();
    lastList = null;
    refresh();
  };
}

function tabStatuses(){
  api('/statuses').then(function(d){
    STATUSES = d.statuses || [];
    fillStatusFilter();
    lastList = null;

    pageBox().innerHTML = '<div class="pg">' + setNav('statuses') +
      pageHead(L('Статуси діалогів'),
        L('Системних станів чотири, і вони про механіку: чат відкритий або закритий. ') +
        L('Статуси — про вашу роботу: <b>«Чекаємо оплату»</b>, <b>«Передано на склад»</b>, ') +
        L('<b>«Немає товару»</b>. Оператор бачить їх у списку чатів і фільтрує за ними.')) +

      L('<div class="card"><h3>Новий статус</h3>') +
      '<div class="row2" style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">' +
      L('<input id="stName" placeholder="назва, наприклад Чекаємо оплату" style="flex:1;min-width:200px">') +
      kindSelect('stKind', 'open') + swatch('stColor', SCOLORS[0]) +
      L('<button id="stAdd">Додати</button></div>') +
      /* Род объясняется здесь один раз и подробно: это единственное
         место, где человек решает судьбу счётчиков, и «у роботі» против
         «закритий» без объяснения читается как оттенок смысла. */
      L('<div class="hint"><b>У роботі</b> — чат залишається у вкладці «Відкриті» ') +
      L('і потрапляє в лічильники. <b>Закритий</b> — чат їде у «Закриті», ') +
      L('як і кнопка «Закрити чат». Клієнт написав — чат повернеться у роботу сам.</div>') +
      '<div class="err" id="stErr"></div></div>' +

      L('<div class="card"><h3>Статуси (') + STATUSES.length + ')</h3>' +
      (STATUSES.length ? STATUSES.map(function(t, i){
        return '<div class="item"><div style="min-width:0;flex:1;display:flex;gap:9px;' +
          'align-items:center;flex-wrap:wrap">' +
          '<input value="' + esc(t.name) + '" data-nm="' + t.id +
            '" style="flex:0 1 220px;min-width:130px">' +
          kindSelect('k-' + t.id, t.kind) + swatch('c-' + t.id, t.color) +
          '</div>' +
          '<div style="display:flex;gap:6px;flex:none">' +
          '<button class="ghost mini" data-up="' + t.id + '"' + (i ? '' : ' disabled') +
            L(' title="Вище">↑</button>') +
          '<button class="ghost mini" data-down="' + t.id + '"' +
            (i === STATUSES.length - 1 ? ' disabled' : '') + L(' title="Нижче">↓</button>') +
          '<button class="ghost mini" data-del="' + t.id + L('">Видалити</button></div></div>');
      }).join('')
        : L('<div class="hint">Поки порожньо. Додайте перший — він зʼявиться в кожному чаті.</div>')) +
      '</div></div>';

    el('stAdd').onclick = function(){
      el('stErr').textContent = '';
      busy(el('stAdd'), true);
      api('/statuses', { method:'POST', body:{
        name: el('stName').value, kind: el('stKind').value, color: el('stColor').dataset.c
      }}).then(function(){ tabStatuses(); toast(L('Статус додано')) })
        .catch(function(e){
          var p = e.payload || {};
          el('stErr').textContent = p.error === 'duplicate' ? L('Такий статус вже є')
            : p.error === 'too_many' ? L('Більше статусів не буває сенсу: для дрібніших відтінків є мітки')
            : L('Впишіть назву статусу');
          busy(el('stAdd'), false);
        });
    };

    wireSwatch('stColor');

    /* Название сохраняется по уходу из поля, а не кнопкой: иначе на
       каждой строке была бы своя кнопка «Зберегти», и их было бы
       столько же, сколько статусов. */
    Array.prototype.forEach.call(pageBox().querySelectorAll('[data-nm]'), function(inp){
      var was = inp.value;
      inp.onchange = function(){
        if (inp.value.trim() === was.trim()) return;
        saveStatus(inp.dataset.nm, { name: inp.value });
      };
    });

    STATUSES.forEach(function(t){
      var k = el('k-' + t.id);
      k.onchange = function(){
        /* Смена рода двигает все диалоги под этим статусом — об этом
           говорим прямо, потому что человек менял слово, а получит
           переехавшие чаты. */
        saveStatus(t.id, { kind: k.value }, k.value === 'closed'
          ? L('Чати з цим статусом тепер у «Закритих»')
          : L('Чати з цим статусом повернулися в роботу'));
      };
      wireSwatch('c-' + t.id, function(c){ saveStatus(t.id, { color: c }) });
    });

    Array.prototype.forEach.call(pageBox().querySelectorAll('[data-up],[data-down]'), function(b){
      b.onclick = function(){
        if (b.disabled) return;
        moveStatus(b.dataset.up || b.dataset.down, b.dataset.up ? -1 : 1);
      };
    });

    /* Удаление снимает статус с диалогов, но не переоткрывает их: чат,
       закрытый вместе со статусом, остаётся закрытым. Об этом сказано
       на кнопке подтверждения, а не в сноске под списком. */
    armDelete(pageBox().querySelectorAll('[data-del]'), function(b){
      return api('/statuses/' + b.dataset.del, { method:'DELETE' })
        .then(function(){ tabStatuses(); toast(L('Статус видалено — чати залишилися як були')) });
    });
  }).catch(sErr);
}

function saveStatus(id, body, note){
  return api('/statuses/' + id, { method:'PATCH', body: body })
    .then(function(){ tabStatuses(); toast(note || L('Збережено')) })
    .catch(function(e){
      var p = e.payload || {};
      el('stErr').textContent = p.error === 'duplicate' ? L('Такий статус вже є')
        : p.error === 'name_required' ? L('Назва не може бути порожньою') : L('Не вдалося зберегти');
    });
}

/**
 * Перестановка. Порядок хранится числом, и двум соседям достаточно
 * обменяться своими числами — переписывать весь список ради одного шага
 * значит ставить десяток запросов там, где хватает двух.
 */
function moveStatus(id, dir){
  var i = -1;
  for (var k = 0; k < STATUSES.length; k++) if (STATUSES[k].id === id) i = k;
  var j = i + dir;
  if (i < 0 || j < 0 || j >= STATUSES.length) return;

  var a = STATUSES[i], b = STATUSES[j];
  /* Числа могут совпадать — тогда обмен ничего не изменит. Раздаём
     заново по месту в списке: это дешевле, чем объяснять человеку,
     почему стрелка не сработала. */
  var sa = a.sort, sb = b.sort;
  if (sa === sb){ sa = (i + 1) * 10; sb = (j + 1) * 10 }

  api('/statuses/' + a.id, { method:'PATCH', body:{ sort: sb } })
    .then(function(){ return api('/statuses/' + b.id, { method:'PATCH', body:{ sort: sa } }) })
    .then(function(){ tabStatuses() })
    .catch(sErr);
}

/* ── Папки шаблонов ───────────────────────────────────────────────
   Папка — это имя в поле шаблона, а не сущность со своей жизнью.
   Поэтому здесь нет ни создания, ни удаления: папка появляется с
   первым шаблоном и исчезает с последним. Раскладка повторяет ту, что
   делает сервер (packages/core/src/replies.ts): порядок в настройках и
   в поле ответа обязан быть одним, иначе человек ищет шаблон дважды
   по-разному. */
function qrFolder(v){
  // Без регулярных выражений: в этом файле обратный слэш запрещён — он
  // ломается при сборке интерфейса в одну строку.
  var s = String(v == null ? '' : v);
  [13, 10, 9].forEach(function(code){ s = s.split(String.fromCharCode(code)).join(' ') });
  while (s.indexOf('  ') >= 0) s = s.split('  ').join(' ');
  return s.trim();
}

function qrGroups(withEmpty){
  var map = {}, order = [];
  /* Пустые папки существуют: человек заводит их заранее, чтобы было
     куда класть. В настройках они обязаны быть видны — иначе созданная
     папка исчезает сразу после создания. В списке же шаблонов в поле
     ответа их нет: там выбирают текст, а не разглядывают пустые ящики. */
  if (withEmpty) QRF.forEach(function(f){
    var key = qrFolder(f).toLowerCase();
    if (key && !map[key]){ map[key] = { folder:qrFolder(f), items:[] }; order.push(key) }
  });
  QR.forEach(function(q){
    var name = qrFolder(q.folder), key = name.toLowerCase();
    if (!map[key]){ map[key] = { folder:name, items:[] }; order.push(key) }
    map[key].items.push(q);
  });
  var out = order.map(function(k){ return map[k] });
  out.forEach(function(g){
    g.items.sort(function(a, b){ return a.shortcut.localeCompare(b.shortcut, 'uk') });
  });
  // «Без папки» — в конец: это обычно остатки, и держать их наверху
  // значит показывать беспорядок раньше порядка.
  return out.sort(function(a, b){
    if (!a.folder) return 1;
    if (!b.folder) return -1;
    return a.folder.localeCompare(b.folder, 'uk');
  });
}

/* Список папок приходит с сервера вместе с шаблонами: он нужен для
   подсказки и для выбора, и считать его второй раз здесь — значит
   завести второе мнение о том, какие папки существуют. */
var QRF = [];

function qrFolders(){ return QRF }

/** Строка шаблона. Вынесена, потому что рисуется внутри каждой папки. */
function qrItem(q){
  var files = q.attachments || [];
  var chips = files.map(function(a, i){
    return '<span class="fchip" title="' + esc(a.filename || L('файл')) + '">' +
      '<span class="ic">' + (String(a.mime || '').indexOf('image/') === 0 ? '🖼' : '📄') + '</span>' +
      '<a href="#" data-open="' + q.id + '" data-oi="' + i + '">' + esc(a.filename || L('файл')) + '</a>' +
      '<span class="dim">' + Math.round((a.size || 0) / 1024) + L(' КБ</span>') +
      '<span class="x" data-del="' + q.id + '" data-di="' + i + L('" title="Прибрати файл">×</span></span>');
  }).join('');
  return '<div class="item"><div style="min-width:0">' +
    '<div class="t"><code>/' + esc(q.shortcut) + '</code></div>' +
    '<div class="s">' + esc(q.body) + '</div>' +
    (chips ? '<div class="fchips">' + chips + '</div>' : '') +
    '</div>' +
    '<div style="display:flex;gap:6px;flex:none">' +
    '<select class="mvsel" data-mv="' + q.id + '" title="' + L('Папка') + '">' +
      '<option value=""' + (qrFolder(q.folder) ? '' : ' selected') + '>' + L('Без папки') + '</option>' +
      qrFolders().map(function(f){
        return '<option value="' + esc(f) + '"' +
          (qrFolder(q.folder).toLowerCase() === f.toLowerCase() ? ' selected' : '') +
          '>' + esc(f) + '</option>';
      }).join('') +
      '<option value="__new">' + L('Нова папка...') + '</option>' +
    '</select>' +
    (files.length < 3
      ? '<button class="ghost mini" data-file="' + q.id + L('">Файл</button>') : '') +
    '<button class="ghost mini" data-qr="' + q.id + L('">Видалити</button></div></div>');
}

function moveReply(id, folder){
  return api('/quick-replies/' + id, { method:'PATCH', body:{ folder: folder } })
    .then(function(){
      tabReplies();
      renderComposer(true);
      toast(folder ? L('Перекладено: ') + folder : L('Прибрано з папки'));
    })
    .catch(sErr);
}

function tabReplies(){
  api('/quick-replies').then(function(d){
    QR = d.quickReplies || [];
    QRF = d.folders || [];
    pageBox().innerHTML = '<div class="pg qr-pg">' +
      pageHead(L('Шаблони відповідей'), L('Заготовки, які оператор вставляє в листування командою ') +
        L('<b>/імʼя</b>. До шаблону можна додати до трьох файлів — прайс, схему проїзду, інструкцію.')) +
      L('<div class="card"><h3>Новий шаблон</h3>') +
      '<div class="row2" style="display:flex;gap:8px;flex-wrap:wrap">' +
      L('<input id="qsc" placeholder="коротке імʼя, наприклад ціна" style="flex:1;min-width:180px">') +
      /* Папка задаётся при создании, а не после: шаблон создают пачками,
         и переносить потом по одному — та же работа второй раз. Список
         существующих папок подсказкой, но вписать можно и новую. */
      L('<input id="qfd" list="qfdl" placeholder="папка (необовʼязково)" style="flex:1;min-width:150px">') +
      '<datalist id="qfdl">' + qrFolders().map(function(f){
        return '<option value="' + esc(f) + '">';
      }).join('') + '</datalist></div>' +
      '<div class="row2" style="margin-top:9px">' +
      L('<textarea id="qbd" rows="3" placeholder="Текст, який підставиться в поле відповіді"></textarea>') +
      '</div>' +
      // Файл прикладывается сразу при создании. Раньше кнопка «Файл»
      // была только у сохранённого шаблона, и в пустом списке человек
      // её не видел вовсе — выходило, что файлов у шаблонов нет.
      '<div class="row2" style="margin-top:9px;display:flex;gap:8px;align-items:center">' +
      L('<button class="ghost mini" id="qnewFile">Додати файл</button>') +
      L('<span class="dim" id="qnewName">файл не вибрано</span></div>') +
      L('<div class="row2" style="margin-top:9px"><button id="qadd">Зберегти</button></div>') +
      L('<div class="hint">У діалозі наберіть <b>/імʼя</b> і натисніть Enter — текст розгорнеться ') +
      L('у поле відповіді, залишиться натиснути Enter другий раз.</div>') +
      '<div class="err" id="qerr"></div>' +
      '<input type="file" id="qrFile" style="display:none">' +
      '<input type="file" id="qrNewFile" style="display:none"></div>' +

      L('<div class="card"><h3>Папки</h3>') +
      '<div class="acts" style="margin-top:0">' +
      L('<input id="qfdNew" placeholder="назва папки" style="max-width:220px">') +
      L('<button class="ghost" id="qfdAdd">Створити папку</button></div>') +
      L('<div class="hint">Папку можна створити порожньою і скласти в неї шаблони потім. ') +
      L('Видалення папки шаблони не чіпає: вони просто виходять з неї.</div>') +
      '<div class="err" id="qfdErr"></div></div>' +

      L('<div class="card"><h3>Шаблони (') + QR.length + ')</h3>' +
      ((QR.length || QRF.length)
        ? qrGroups(true).map(function(g){
            return '<div class="qfd">' +
              '<span class="nm">' + (g.folder ? esc(g.folder) : L('Без папки')) + '</span>' +
              '<span class="dim">' + g.items.length + '</span>' +
              (g.folder
                ? '<button class="ghost mini" data-ren="' + esc(g.folder) + L('">Перейменувати</button>') +
                  '<button class="ghost mini" data-fdel="' + esc(g.folder) + L('">Видалити папку</button>')
                : '') +
              '</div>' +
              (g.items.length ? g.items.map(qrItem).join('')
                : L('<div class="hint" style="padding:6px 0 10px">Порожня папка. Перекладіть сюди шаблон кнопкою «Папка».</div>'));
          }).join('')
        : L('<div class="hint">Поки порожньо.</div>')) + '</div></div>';

    // Файл к новому шаблону выбирается до сохранения и уезжает сразу
    // после того, как шаблон получил свой номер.
    var newFile = null;
    el('qnewFile').onclick = function(){ el('qrNewFile').value = ''; el('qrNewFile').click() };
    el('qrNewFile').onchange = function(){
      var f = this.files && this.files[0];
      if (!f) return;
      if (f.size > 20 * 1024 * 1024){ alertLine(L('Файл більший за 20 МБ — Telegram не пропустить')); return }
      newFile = f;
      el('qnewName').textContent = f.name;
    };

    el('qadd').onclick = function(){
      el('qerr').textContent = '';
      busy(el('qadd'), true);
      api('/quick-replies', { method:'POST', body:{
        shortcut: el('qsc').value, body: el('qbd').value, folder: el('qfd').value
      }}).then(function(created){
        var id = created && (created.quickReply ? created.quickReply.id : created.id);
        if (!newFile || !id) return null;
        var f = newFile;
        return readAsBase64(f).then(function(b64){
          return api('/quick-replies/' + id + '/attachment', { method:'POST', body:{
            filename: f.name,
            mime: f.type || 'application/octet-stream',
            type: fileKind(f.type, f.name),
            dataBase64: b64
          }});
        });
      }).then(function(){ tabReplies(); renderComposer(true) })
        .catch(function(e){
          var p = e.payload || {};
          el('qerr').textContent = p.error === 'shortcut_too_long'
            ? L('Коротке імʼя довше за 32 символи') : L('Заповніть імʼя і текст');
          busy(el('qadd'), false);
        });
    };

    armDelete(pageBox().querySelectorAll('[data-qr]'), function(b){
      return api('/quick-replies/' + b.dataset.qr, { method:'DELETE' })
        .then(function(){ tabReplies(); renderComposer(true) });
    });

    el('qfdAdd').onclick = function(){
      el('qfdErr').textContent = '';
      var name = el('qfdNew').value.trim();
      if (!name){ el('qfdErr').textContent = L('Впишіть назву папки'); return }
      busy(el('qfdAdd'), true);
      api('/quick-replies/folders', { method:'POST', body:{ name: name } })
        .then(function(){ tabReplies(); toast(L('Папку створено')) })
        .catch(function(e){
          var p = e.payload || {};
          el('qfdErr').textContent = p.error === 'duplicate'
            ? L('Така папка вже є') : L('Не вдалося створити папку');
          busy(el('qfdAdd'), false);
        });
    };

    /* Удаление папки шаблоны не трогает — они выходят из неё. Пишем это
       и в сообщении после удаления: иначе человек будет гадать, куда
       делись заготовки, которые в ней лежали. */
    armDelete(pageBox().querySelectorAll('[data-fdel]'), function(b){
      return api('/quick-replies/folders', { method:'DELETE', body:{ name: b.dataset.fdel } })
        .then(function(r){
          tabReplies();
          renderComposer(true);
          var n = (r && r.moved) || 0;
          toast(n ? L('Папку видалено · шаблонів вийшло з неї: ') + n : L('Папку видалено'));
        });
    });

    /* Перекладывание шаблона. Новая папка заводится прямо отсюда: иначе
       первый шаблон в новую папку положить нечем — она ведь и появляется
       только вместе с ним. */
    Array.prototype.forEach.call(pageBox().querySelectorAll('[data-mv]'), function(sel){
      sel.onchange = function(){
        var id = sel.dataset.mv;
        if (sel.value !== '__new'){ moveReply(id, sel.value); return }
        var inp = document.createElement('input');
        inp.placeholder = L('назва папки');
        inp.style.maxWidth = '150px';
        sel.parentNode.replaceChild(inp, sel);
        inp.focus();
        inp.onkeydown = function(ev){ if (ev.key === 'Enter') inp.blur() };
        inp.onblur = function(){
          var v = inp.value.trim();
          if (v) moveReply(id, v); else tabReplies();
        };
      };
    });

    /* Переименование папки. Одним запросом на всю папку, а не по
       шаблону: на двадцати шаблонах обрыв посередине оставил бы
       половину в старой папке. */
    Array.prototype.forEach.call(pageBox().querySelectorAll('[data-ren]'), function(b){
      b.onclick = function(){
        var head = b.parentNode, from = b.dataset.ren;
        head.innerHTML = '';
        var inp = document.createElement('input');
        inp.value = from;
        inp.style.maxWidth = '220px';
        var ok = document.createElement('button');
        ok.className = 'mini';
        ok.textContent = L('Зберегти');
        var no = document.createElement('button');
        no.className = 'ghost mini';
        no.textContent = L('Скасувати');
        head.appendChild(inp); head.appendChild(ok); head.appendChild(no);
        inp.focus(); inp.select();
        no.onclick = function(){ tabReplies() };
        ok.onclick = function(){
          busy(ok, true);
          var to = inp.value.trim();
          api('/quick-replies/folders', { method:'PATCH', body:{ from: from, to: to } })
            .then(function(){
              tabReplies();
              renderComposer(true);
              // Пустое имя — это не ошибка, а «вынести из папки». Так и
              // говорим, иначе человек решит, что шаблоны пропали.
              toast(to ? L('Папку перейменовано') : L('Шаблони прибрано з папки'));
            })
            .catch(function(e){ busy(ok, false); sErr(e) });
        };
      };
    });

    // Файл выбирается одним скрытым полем на всю страницу: по одному
    // на каждый шаблон — это десяток невидимых полей в разметке.
    var picker = el('qrFile');
    Array.prototype.forEach.call(pageBox().querySelectorAll('[data-file]'), function(b){
      b.onclick = function(){ picker.dataset.qr = b.dataset.file; picker.value = ''; picker.click() };
    });
    picker.onchange = function(){
      var f = this.files && this.files[0];
      if (!f) return;
      if (f.size > 20 * 1024 * 1024){ alertLine(L('Файл більший за 20 МБ — Telegram не пропустить')); return }
      var id = this.dataset.qr;
      readAsBase64(f).then(function(b64){
        return api('/quick-replies/' + id + '/attachment', { method:'POST', body:{
          filename: f.name,
          mime: f.type || 'application/octet-stream',
          type: fileKind(f.type, f.name),
          dataBase64: b64
        }});
      }).then(function(){ tabReplies(); renderComposer(true) })
        .catch(function(e){
          var p = e.payload || {};
          el('qerr').textContent = p.error === 'too_many_files'
            ? L('До одного шаблону можна додати не більше трьох файлів')
            : p.error === 'file_too_large' ? L('Файл більший за 20 МБ') : L('Не вдалося завантажити файл');
        });
    };

    Array.prototype.forEach.call(pageBox().querySelectorAll('[data-open]'), function(a){
      a.onclick = function(ev){
        ev.preventDefault();
        // Токен нельзя положить в ссылку, поэтому файл забираем запросом
        // и открываем уже локальную копию.
        fetch('/quick-replies/' + a.dataset.open + '/attachment/' + a.dataset.oi,
          { headers:{ Authorization:'Bearer ' + TOKEN } })
          .then(function(r){ return r.blob() })
          .then(function(b){ window.open(URL.createObjectURL(b), '_blank') })
          .catch(function(){ alertLine(L('Файл недоступний')) });
      };
    });

    armDelete(pageBox().querySelectorAll('[data-del]'), function(b){
      return api('/quick-replies/' + b.dataset.del + '/attachment/' + b.dataset.di,
        { method:'DELETE' }).then(function(){ tabReplies(); renderComposer(true) });
    });
  }).catch(sErr);
}


/* ══════════════ Иконки, аватары, оповещения ══════════════ */

/* Иконки нарисованы контуром в одном стиле и наследуют цвет текста.
   Эмодзи, которые стояли раньше, выглядят по-разному в каждой системе
   и сразу выдают, что оформлением никто не занимался. */
var ICONS = {
  chat:'<path d="M21 11.5a8.4 8.4 0 0 1-9 8.4 8.9 8.9 0 0 1-3.9-.9L3 21l1.9-4.6a8.4 8.4 0 0 1-.9-3.9 8.4 8.4 0 0 1 8.4-8.4h.6a8.4 8.4 0 0 1 8 8z"/>',
  bot:'<rect x="4" y="8" width="16" height="12" rx="2"/><path d="M12 8V4M8 4h8M9 14h.01M15 14h.01"/>',
  filter:'<path d="M3 6h18M6 12h12M10 18h4"/>',
  queue:'<path d="M4 6h9M4 12h6M4 18h3M17 5v14M13.5 15.5 17 19l3.5-3.5"/>',
  // Три ровные черты — не то же, что «фильтр»: у того они сходятся.
  menu:'<path d="M4 7h16M4 12h16M4 17h16"/>',
  /* Три точки в ряд: «здесь есть ещё», общее место любого интерфейса.
     Точки нарисованы отрезками нулевой длины с круглым концом, а не
     кружками: значки в кабинете рисуются обводкой без заливки, и
     кружок вышел бы тремя колечками. */
  dots:'<path d="M5 12h.01M12 12h.01M19 12h.01"/>',
  search:'<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>',
  side:'<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M15 4v16"/>',
  clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  check:'<path d="M20 6 9 17l-5-5"/>',
  plus:'<path d="M12 5v14M5 12h14"/>',
  spark:'<path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z"/>',
  pen:'<path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
  arrow:'<path d="M5 12h14M13 6l6 6-6 6"/>',
  flow:'<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/><path d="M6.5 10v4a3 3 0 0 0 3 3H14"/>',
  gear:'<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1A1.7 1.7 0 0 0 9 19.4a1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1A1.7 1.7 0 0 0 4.6 9a1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  bell:'<path d="M18 8a6 6 0 1 0-12 0c0 7-3 9-3 9h18s-3-2-3-9M13.7 21a2 2 0 0 1-3.4 0"/>',
  bellOff:'<path d="M13.7 21a2 2 0 0 1-3.4 0M18.6 13A17 17 0 0 1 18 8a6 6 0 0 0-9.3-5M6.3 6.3A6 6 0 0 0 6 8c0 7-3 9-3 9h14M2 2l20 20"/>',
  exit:'<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>',
  clip:'<path d="M21 12.8l-8.5 8.5a5 5 0 0 1-7-7l8.5-8.5a3.3 3.3 0 1 1 4.7 4.7l-8.5 8.5a1.7 1.7 0 0 1-2.4-2.4l7.8-7.8"/>',
  play:'<path d="M8 5.500v13l10.500-6.500z"/>',
  mic:'<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11.500a6.500 6.500 0 0 0 13 0M12 18v3"/>',
  bolt:'<path d="M13 2L4.1 13.3a.7.7 0 0 0 .5 1.2H11l-1 8.5 8.9-11.3a.7.7 0 0 0-.5-1.2H12z"/>',
  plug:'<path d="M9 3v6M15 3v6M6 9h12v3a6 6 0 0 1-12 0zM12 18v3"/>',
  link:'<path d="M10 13a5 5 0 0 0 7.5.5l3-3A5 5 0 0 0 13.4 3.4l-1.7 1.7M14 11a5 5 0 0 0-7.5-.5l-3 3A5 5 0 0 0 10.6 20.6l1.7-1.7"/>',
  team:'<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8M22 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8"/>',
  chart:'<path d="M3 3v18h18"/><path d="M7 15l4-5 3 3 5-7"/>',
  tag:'<path d="M20.6 13.4l-7.2 7.2a2 2 0 0 1-2.8 0l-7.2-7.2a2 2 0 0 1-.6-1.4V4.8A1.8 1.8 0 0 1 4.6 3h7.2a2 2 0 0 1 1.4.6l7.4 7.4a2 2 0 0 1 0 2.4"/><path d="M7.5 7.5h.01"/>',
  smile:'<circle cx="12" cy="12" r="9"/><path d="M8.5 14.5a4.5 4.5 0 0 0 7 0M9 9.5h.01M15 9.5h.01"/>',
  sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  moon:'<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>',
  auto:'<circle cx="12" cy="12" r="9"/><path d="M12 3a9 9 0 0 0 0 18z" fill="currentColor" stroke="none"/>',
  card:'<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M2 10h20M6 15h4"/>',
  phone:'<path d="M15.5 21A12.5 12.5 0 0 1 3 8.5 2.5 2.5 0 0 1 5.5 6h2a1 1 0 0 1 1 .8l.6 2.6a1 1 0 0 1-.3 1l-1.4 1.3a11 11 0 0 0 4.9 4.9l1.3-1.4a1 1 0 0 1 1-.3l2.6.6a1 1 0 0 1 .8 1v2A2.5 2.5 0 0 1 15.5 21z"/>',
  phoneOff:'<path d="M3 13.5c5-4.7 13-4.7 18 0l-1.6 2.4a1 1 0 0 1-1.2.4l-2.5-1a1 1 0 0 1-.6-.9v-1.6a10 10 0 0 0-6.2 0v1.6a1 1 0 0 1-.6.9l-2.5 1a1 1 0 0 1-1.2-.4z"/>',
  help:'<circle cx="12" cy="12" r="9"/><path d="M9.2 9a2.9 2.9 0 0 1 5.6 1c0 1.9-2.8 2.4-2.8 4M12 17.5h.01"/>'
};

function icon(name){
  return '<svg viewBox="0 0 24 24">' + (ICONS[name] || '') + '</svg>';
}

/**
 * Проставляет иконки кнопкам, у которых указан data-icon.
 *
 * Признаком «уже нарисовано» служит сама иконка, а не отметка в
 * данных кнопки. Отметка держалась даже тогда, когда иконку успевали
 * стереть перерисовкой подписей, — и вернуть её было нечем до
 * обновления страницы.
 */
function paintIcons(root){
  Array.prototype.forEach.call((root || document).querySelectorAll('[data-icon]'), function(b){
    if (b.querySelector('svg')) return;
    b.insertAdjacentHTML('afterbegin', icon(b.dataset.icon));
  });
}

/**
 * Аватар контакта.
 *
 * Как и вложения, картинка забирается через fetch: браузер не отправит
 * заголовок с токеном для обычного src. Кэш здесь на всю сессию —
 * список перерисовывается постоянно, и без него каждый цикл опроса
 * означал бы запрос на каждого собеседника.
 */
var avatarCache = {};

/**
 * Аватары.
 *
 * Запрашиваем у сервера для каждого собеседника, не глядя на признак
 * из списка. Признак берётся из поля контакта, а поле могло не
 * заполниться, хотя картинка скачана и лежит в хранилище: файл кладёт
 * одна служба, ссылку проставляет другая. Сервер в этом случае сам
 * находит файл и чинит связь, а мы получаем лицо вместо инициалов.
 *
 * Плата — по одному запросу на контакт без фото, который вернёт 404.
 * Ответ запоминается на время жизни страницы, поэтому повторов нет.
 */
function paintAvatars(){
  Array.prototype.forEach.call(document.querySelectorAll('[data-av]'), function(node){
    var id = node.dataset.av;
    if (!id || node.dataset.done) return;
    node.dataset.done = '1';

    if (avatarCache[id] === false) return;
    if (avatarCache[id]) {
      node.style.backgroundImage = 'url(' + avatarCache[id] + ')';
      node.textContent = '';
      return;
    }

    fetch('/avatars/' + id, { headers:{ Authorization:'Bearer ' + TOKEN } })
      .then(function(r){ return r.ok ? r.blob() : Promise.reject(r.status) })
      .then(function(b){
        // Пустой или не-картиночный ответ — это не лицо. Раньше такой
        // файл всё равно шёл в фон, буква стиралась, и на месте
        // аватарки оставался пустой серый кружок.
        if (!b || !b.size || String(b.type || '').indexOf('image/') !== 0){
          avatarCache[id] = false;
          return;
        }
        var url = URL.createObjectURL(b);
        // Байты могут не быть картинкой, даже если так написано в
        // заголовке: провайдер иногда отдаёт заглушку или обрезанный
        // файл. Проверяем разбором и только потом стираем букву.
        var probe = new Image();
        probe.onload = function(){
          avatarCache[id] = url;
          // Узел мог быть заменён перерисовкой, пока картинка ехала.
          Array.prototype.forEach.call(document.querySelectorAll('[data-av="' + id + '"]'), function(n){
            n.style.backgroundImage = 'url(' + url + ')';
            n.textContent = '';
          });
        };
        probe.onerror = function(){
          avatarCache[id] = false;
          URL.revokeObjectURL(url);
        };
        probe.src = url;
      })
      .catch(function(){ avatarCache[id] = false; });
  });
}

/* ── Звук и уведомления ─────────────────────────────────────────── */

/**
 * Звук синтезируется, а не берётся файлом.
 *
 * Файл пришлось бы положить рядом, отдать отдельным маршрутом и следить,
 * чтобы он не потерялся при сборке образа. Две короткие ноты через
 * WebAudio — двадцать строк, ноль зависимостей и ноль сетевых запросов.
 */
var audioCtx = null;

function beep(){
  if (!PREFS.sound) return;
  try {
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    // Браузер запускает звук только после действия человека. Если контекст
    // ещё спит — будим; на первом сообщении звука может не быть, дальше есть.
    if (audioCtx.state === 'suspended') audioCtx.resume();

    var t = audioCtx.currentTime;
    [880, 1174].forEach(function(freq, i){
      var osc = audioCtx.createOscillator();
      var gain = audioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      // Плавное затухание: резкий обрыв даёт щелчок.
      gain.gain.setValueAtTime(0.0001, t + i * 0.09);
      gain.gain.exponentialRampToValueAtTime(0.16, t + i * 0.09 + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + i * 0.09 + 0.16);
      osc.connect(gain); gain.connect(audioCtx.destination);
      osc.start(t + i * 0.09);
      osc.stop(t + i * 0.09 + 0.18);
    });
  } catch (e) { /* звук не критичен: молча пропускаем */ }
}

var PREFS = {
  sound: localStorage.getItem('od_sound') !== '0',
  push: localStorage.getItem('od_push') === '1'
};

function savePrefs(){
  localStorage.setItem('od_sound', PREFS.sound ? '1' : '0');
  localStorage.setItem('od_push', PREFS.push ? '1' : '0');
  paintBell();
}

function paintBell(){
  var b = el('bell');
  if (!b) return;
  var on = PREFS.sound || PREFS.push;
  b.innerHTML = '';
  b.insertAdjacentHTML('afterbegin', icon(on ? 'bell' : 'bellOff'));
  b.classList.toggle('live', on);
  b.title = (PREFS.sound ? L('Звук увімкнено') : L('Звук вимкнено')) + ' · ' +
    (PREFS.push ? L('сповіщення увімкнені') : L('сповіщення вимкнені')) +
    L(' — натисніть, щоб переключити');
}

/**
 * Кнопка темы. Три положения по кругу: как в системе, светлая, тёмная.
 * Отдельного меню нет намеренно — на три пункта оно не нужно, а место
 * в панели разделов дорогое.
 */
function paintThemeBtn(){
  var b = el('themeTitle');
  if (!b) return;
  var v = themeGet();
  b.innerHTML = '';
  b.insertAdjacentHTML('afterbegin', icon(v === 'light' ? 'sun' : v === 'dark' ? 'moon' : 'auto'));
  b.title = v === 'auto'
    ? L('Тема як у системі — натисніть, щоб вибрати світлу')
    : v === 'light' ? L('Світла тема — натисніть, щоб вибрати темну')
      : L('Темна тема — натисніть, щоб повернути системну');
}

/**
 * Уведомление в системе.
 *
 * Показываем только когда вкладка не на виду. Всплывающее окно поверх
 * экрана, на который человек и так смотрит, — это раздражение,
 * а не помощь.
 */
function notify(c){
  if (!PREFS.push || !('Notification' in window)) return;
  if (Notification.permission !== 'granted') return;
  if (document.visibilityState === 'visible' && !document.hidden) return;

  try {
    var n = new Notification(c.display_name || L('Нове повідомлення'), {
      body: c.preview || L('Клієнт написав у ') + (CH[c.channel_type] || c.channel_type),
      // tag по диалогу: три сообщения подряд заменяют друг друга,
      // а не выстраиваются в стопку из трёх окон.
      tag: 'od-' + c.id,
      renotify: true
    });
    n.onclick = function(){ window.focus(); openConv(c.id); n.close() };
  } catch (e) { /* не поддерживается — не беда */ }
}

/**
 * Поиск новых входящих между двумя опросами.
 *
 * Первый проход только запоминает состояние и ничего не показывает:
 * иначе при каждом открытии страницы человек получал бы уведомления
 * обо всех непрочитанных за неделю.
 */
var seenAt = {}, primed = false;

function detectNew(list){
  var fresh = [];
  list.forEach(function(c){
    var prev = seenAt[c.id];
    seenAt[c.id] = c.last_message_at;
    if (primed && c.unread_count > 0 && prev !== undefined && prev !== c.last_message_at) {
      fresh.push(c);
    }
  });
  if (!primed) { primed = true; return [] }
  return fresh;
}

function announce(list){
  if (!list.length) return;
  beep();
  // Больше трёх окон подряд — это уже не уведомление, а помеха.
  list.slice(0, 3).forEach(notify);
}

/* ══════════════ Загрузка и опрос ══════════════ */

/**
 * Фильтры с галочками.
 *
 * Значений в фильтре может быть несколько, и это главное отличие от
 * выпадающего списка: там выбор одного отменял предыдущий, а вопросы у
 * оператора складываются — «мои и ничьи», «в этих двух каналах».
 *
 * Подпись кнопки показывает не количество, а первое имя и сколько ещё:
 * «Telegram +2» человек читает, не открывая, а «вибрано 3» — нет.
 */
function filterOptions(key){
  if (key === 'channelId') {
    return CHANNELS.map(function(c){ return { v:c.id, t:c.display_name || CH[c.type] || c.type } });
  }
  if (key === 'assignee') {
    // Поимённо, а не «мои и ничьи»: чат передают конкретному человеку,
    // и посмотреть, что у него, — первое, что делает старший смены.
    return [{ v:'me', t:L('Мої') }, { v:'none', t:L('Без відповідального') }]
      .concat(MATES.map(function(u){ return { v:u.id, t:u.name } })
        .filter(function(o){ return !(ME && ME.user && o.v === ME.user.id) }));
  }
  if (key === 'tag') {
    return TAGS.map(function(t){ return { v:t.tag, t:t.tag + ' (' + t.count + ')' } });
  }
  return [{ v:'none', t:L('Без статусу') }].concat(STATUSES.map(function(t){
    return { v:t.id, t:t.name };
  }));
}

function filterLabel(key, all){
  var opts = filterOptions(key), sel = F[key];
  if (!sel.length) return all;
  var names = sel.map(function(v){
    for (var i = 0; i < opts.length; i++) if (opts[i].v === v) return opts[i].t;
    return v;
  });
  var first = String(names[0]).split(' (')[0];
  return names.length > 1 ? first + ' +' + (names.length - 1) : first;
}

function paintFilters(){
  [['fCh', 'channelId', L('Усі канали')],
   ['fAs', 'assignee', L('Усі відповідальні')],
   ['fTag', 'tag', L('Усі мітки')],
   ['fSt', 'statusId', L('Усі статуси')]].forEach(function(x){
    var b = el(x[0]);
    if (!b) return;
    // Фильтр, за которым нечего выбирать, не показываем вовсе: пустое
    // окошко обещает срез, которого не существует.
    var has = filterOptions(x[1]).length > 0;
    b.style.display = has ? '' : 'none';
    b.textContent = filterLabel(x[1], x[2]);
    b.classList.toggle('on', F[x[1]].length > 0);
    b.title = b.textContent;
    b.onclick = function(ev){
      ev.stopPropagation();
      openFilter(b, x[1], x[2]);
    };
  });
  /* Непрочитанные — не список значений, а выключатель: одно нажатие.
     Число рядом — сколько сообщений не прочитано в открытых диалогах. */
  var un = el('fUn');
  if (un){
    var n = Number(COUNTS.unread || 0);
    un.textContent = L('Непрочитані') + (n > 0 ? ' · ' + (n > 99 ? '99+' : n) : '');
    un.classList.toggle('on', F.unread);
    un.setAttribute('aria-pressed', F.unread ? 'true' : 'false');
    un.onclick = function(){
      F.unread = !F.unread;
      paintFilters();
      lastList = null;
      refresh();
    };
  }
  paintFilterBox();
}

/**
 * Выбор нескольких значений из списка.
 *
 * Вынесено из фильтров чатов, потому что тот же выбор нужен отчётам, а
 * две копии одного окошка разъезжаются в мелочах — и человек привыкает
 * к одному поведению, чтобы наткнуться на другое через экран.
 */
function pickMany(anchor, opts, selected, all, onChange){
  var box = popBox(anchor, 'fpick');
  box.innerHTML = opts.map(function(o){
    return '<label class="fopt"><input type="checkbox" value="' + esc(o.v) + '"' +
      (selected.indexOf(o.v) >= 0 ? ' checked' : '') + '><span>' + esc(o.t) + '</span></label>';
  }).join('') +
    '<div class="fact"><button class="ghost mini" id="fClr">' + esc(all) + '</button></div>';
  popAt(box, anchor);

  function apply(){
    var out = [];
    Array.prototype.forEach.call(box.querySelectorAll('input'), function(i){
      if (i.checked) out.push(i.value);
    });
    onChange(out);
  }

  Array.prototype.forEach.call(box.querySelectorAll('input'), function(i){
    i.onchange = apply;
  });
  // «Усі» — это снять все галочки, а не ещё одно значение в списке.
  el('fClr').onclick = function(){
    Array.prototype.forEach.call(box.querySelectorAll('input'), function(i){ i.checked = false });
    apply();
    box.remove();
  };
}

function openFilter(anchor, key, all){
  pickMany(anchor, filterOptions(key), F[key], all, function(out){
    F[key] = out;
    paintFilters();
    paintSeg();
    lastList = null;
    refresh();
  });
}

function fillChannelFilter(){ paintFilters(); paintStartBtn() }

/* Метки в фильтре подтягиваются отдельно от списка: список — это
   страница, а фильтр обязан знать про все метки, иначе нужной в нём не
   окажется ровно тогда, когда она понадобится. */
var TAGS = [];

function fillTagFilter(){ paintFilters() }

function loadTags(){
  return api('/tags').then(function(d){ TAGS = d.tags || []; fillTagFilter() }).catch(function(){});
}

/* ══════════════ Свои статусы диалога ══════════════ */

/* Системных статусов четыре, и они про механику. Свои — про работу:
   «Чекаємо оплату», «Передано на склад». Каждый свой статус знает свой
   род — открытый он или закрытый, — и именно род ставит системный
   статус. Поэтому счётчик «Відкриті» остаётся правдой, сколько бы
   статусов ни придумали.

   Палитра повторяет список в packages/core/src/statuses.ts: сервер
   чужой цвет не примет, и показывать выбор, который не сохранится,
   нельзя. Совпадение проверяется тестом, а не доверием. */
var SCOLORS = ['#2563eb','#0ea5e9','#0d9488','#16a34a','#65a30d','#ca8a04',
  '#ea580c','#dc2626','#db2777','#9333ea','#6366f1','#64748b'];

var STATUSES = [];

function statusById(id){
  for (var i = 0; i < STATUSES.length; i++) if (STATUSES[i].id === id) return STATUSES[i];
  return null;
}

function loadStatuses(){
  return api('/statuses').then(function(d){
    STATUSES = d.statuses || [];
    fillStatusFilter();
    lastList = null;
  }).catch(function(){});
}

function fillStatusFilter(){ paintFilters() }

/** Цветная плашка статуса — то, за чем в список и приходят. */
function statusChip(c){
  if (!c.status_id || !c.status_name) return '';
  return '<span class="chip st" style="background-color:' + esc(c.status_color || SCOLORS[0]) +
    '">' + esc(c.status_name) + '</span>';
}

function refresh(){
  return api(query()).then(function(d){
    convs = d.conversations || [];
    announce(detectNew(convs));
    renderList();
    if (current){
      renderHead();
      loadThread();
    }
    return api('/conversations/counts');
  }).then(function(d){
    COUNTS = (d && d.counts) || {};
    renderCounts();
  }).catch(showErr);
}

/* Доступ закрыли, пока человек работал. Говорим об этом словами, а
   не «токен застарів»: это разные вещи, и первое человек понесёт не в
   поддержку, а к тому, кто его отключил. */
function showErr(e){
  if (!e || e.status !== 401) return;
  logout();
  el('gateErr').textContent = e.payload && e.payload.error === 'session_revoked'
    ? L('Доступ до цього кабінету закрито')
    : L('Токен недійсний або застарів');
}


/* ══════════════ Почта ══════════════ */

/**
 * Записи DNS для почтового домена.
 *
 * Показываются целиком и всегда: приём без MX не работает, а отправка
 * без DKIM уезжает в спам. Решать за клиента, что из этого ему «не
 * нужно», мы не вправе — это его домен.
 *
 * Состояние домена не угадывается по времени: есть кнопка, и она
 * спрашивает Resend. DNS расходится десятки минут, и «проверили один
 * раз при подключении» означало бы вечное «ожидаем».
 */
function mlRecords(records){
  if (!records || !records.length) return L('<div class="dim" style="font-size:12.5px">Записів немає.</div>');
  return '<div class="mlrec">' + records.map(function(r){
    return '<div class="mlrow">' +
      '<div class="t">' + esc(r.type || '') + '</div>' +
      '<div class="n">' + esc(r.name || '@') + '</div>' +
      '<div class="v"><code>' + esc(r.value || '') + '</code>' +
        (r.priority != null ? L(' <span class="dim">пріоритет ') + esc(r.priority) + '</span>' : '') +
      '</div>' +
      '<div class="s">' + (String(r.status || '').toLowerCase() === 'verified'
        ? L('<span class="pill ok">є</span>')
        : L('<span class="pill warn">чекаємо</span>')) + '</div>' +
    '</div>';
  }).join('') + '</div>';
}

function mlPanel(id, c){
  var meta = (c && c.meta) || {};
  var box = el('mlBox');
  if (!box) return;

  /*
   * Ящик клиента. Здесь нет ни домена, ни записей DNS — есть адрес,
   * сервера и то, пустила ли почта в последний обход. Показывать ему
   * «очікує записів» значило бы просить добавить то, чего не нужно.
   */
  if (meta.mode === 'mailbox'){
    box.innerHTML =
      L('<div class="pg-sec"><h3>Поштова скринька</h3><div class="tile">') +
      '<div class="kv">' +
        L('<div class="k">Адреса</div><div><code>') + esc(meta.address || '') + '</code></div>' +
        L('<div class="k">IMAP</div><div><code>') + esc(meta.imap || '') + '</code></div>' +
        L('<div class="k">SMTP</div><div><code>') + esc(meta.smtp || '') + '</code></div>' +
        L('<div class="k">Стан</div><div>') +
          (c.lastError ? L('<span class="pill warn">не пускає</span>')
                       : L('<span class="pill ok">читаємо</span>')) + '</div>' +
      '</div>' +
      (c.lastError ? '<div class="err" style="margin-top:8px">' + esc(c.lastError) + '</div>' : '') +
      L('<div class="sub" style="white-space:normal;margin-top:10px">Нові листи забираємо раз на хвилину. ') +
      L('Стару переписку не завантажуємо: у стрічці зʼявляться листи, що прийшли після підключення.</div>') +
      '</div></div>';
    return;
  }

  box.innerHTML =
    L('<div class="pg-sec"><h3>Домен і записи DNS</h3><div class="tile">') +
    '<div class="kv">' +
      L('<div class="k">Адреса</div><div><code>') + esc(meta.address || '') + '</code></div>' +
      L('<div class="k">Стан домену</div><div>') +
        (String(meta.status || '').toLowerCase() === 'verified'
          ? L('<span class="pill ok">підтверджено</span>')
          : L('<span class="pill warn">очікує записів</span>')) + '</div>' +
    '</div>' +
    '<div style="margin-top:10px">' + mlRecords(meta.records) + '</div>' +
    L('<div class="sub" style="white-space:normal;margin-top:10px">Додайте ці записи у свого реєстратора. ') +
    L('MX приймає листи, решта — щоб ваші відповіді не потрапляли в спам. ') +
    L('DNS розходиться до години.</div>') +
    L('<div class="acts"><button class="ghost mini" id="mlCheck">Перевірити</button></div>') +
    '<div class="ok" id="mlOk"></div><div class="err" id="mlErr"></div>' +
    '</div></div>';

  el('mlCheck').onclick = function(){
    busy(el('mlCheck'), true);
    el('mlErr').textContent = '';
    el('mlOk').textContent = '';
    api('/channels/' + id + '/email/verify', { method:'POST' })
      .then(function(r){
        el('mlOk').textContent = r.ready ? L('домен підтверджено') : L('записи ще не бачимо');
        // Канал мог стать рабочим — перечитываем список, чтобы плитка
        // и фильтры показывали новое состояние.
        api('/channels').then(function(d){
          CHANNELS = d.channels || [];
          var upd = null;
          for (var i = 0; i < CHANNELS.length; i++) if (CHANNELS[i].id === id) upd = CHANNELS[i];
          if (upd) mlPanel(id, upd);
        }).catch(function(){});
      })
      .catch(function(e){
        var p = (e && e.payload) || {};
        el('mlErr').textContent = p.error === 'email_unavailable'
          ? L('Пошта не налаштована на сервері')
          : (p.detail || L('Не вдалося перевірити'));
      })
      .then(function(){ if (el('mlCheck')) busy(el('mlCheck'), false) });
  };
}

/** Подключение почтового домена из витрины каналов. */
function mlConnect(){
  var domain = el('mlDom').value.trim().toLowerCase();
  var local = el('mlLoc').value.trim().toLowerCase();
  el('mlcErr').textContent = '';
  if (!domain){ el('mlcErr').textContent = L('Впишіть піддомен'); return }
  busy(el('mlAdd'), true);
  api('/settings/channels/email', { method:'POST', body:{ domain: domain, localPart: local } })
    .then(function(r){
      toast(L('Домен заведено — додайте записи DNS'));
      return api('/channels').then(function(d){
        CHANNELS = d.channels || [];
        openChannel(r.channelId);
      });
    })
    .catch(function(e){
      var p = (e && e.payload) || {};
      el('mlcErr').textContent =
        p.error === 'bad_domain' ? L('Схоже на неправильний домен')
        : p.error === 'domain_taken' ? L('Цей домен уже підключила інша організація')
        : p.error === 'public_domain' ? L('Це домен чужої поштової служби — записи DNS там не ваші. Потрібен власний домен або його піддомен')
        : p.error === 'email_unavailable' ? L('Пошта не налаштована на сервері')
        : (p.detail || L('Не вдалося підключити'));
      busy(el('mlAdd'), false);
    });
}

/* ══════════════ Панель владельца платформы ══════════════ */

/**
 * Панель видна только владельцу сервиса — тому, чья почта стоит в
 * PLATFORM_OWNERS. Это не роль внутри организации: администратор
 * клиента здесь не имеет никаких прав, и сервер отвечает ему «нет
 * такой страницы», а не «нельзя».
 *
 * Список сознательно короткий: организация, тариф, оплата, сколько
 * сообщений прошло за месяц. Всё, что нужно, чтобы понять, кому писать
 * счёт и кто перестал пользоваться.
 */
var OWN = { summary:null, list:[], total:0, q:'', open:null };

function ownPill(state){
  if (state === 'partner') return L('<span class="pill ok">партнер</span>');
  if (state === 'paid') return L('<span class="pill ok">оплачено</span>');
  if (state === 'due') return L('<span class="pill warn">спливає</span>');
  return L('<span class="pill crit">не оплачено</span>');
}

function ownMoney(v){
  return v == null ? '—' : String(v);
}

/* ══════════════ Деньги платформы ══════════════ */

/**
 * Свод по деньгам.
 *
 * Отдельной страницей, а не строкой в списке организаций: деньги
 * смотрят не тогда, когда ищут клиента, а тогда, когда считают месяц.
 * Вопросы здесь другие — сколько выставлено, сколько пришло, сколько
 * висит долгом и кто вот-вот отвалится.
 */
var BILLREP = null;

function billMoneyMap(mrr){
  var keys = Object.keys(mrr || {});
  if (!keys.length) return '0';
  return keys.map(function(c){ return mrr[c] + ' ' + c }).join(' + ');
}

function billState(r){
  /* «Прострочено» в продукте уже занято нарушением обещания ответить.
     Для денег своё слово: иначе в отчёте о выручке появляется SLA. */
  return r.state === 'unpaid' ? L('не сплачено')
    : r.state === 'due' ? L('ось-ось')
    : L('оплачено');
}

function billSource(r){
  return r.source === 'paddle' ? L('картка')
    : r.source === 'invoice' ? L('рахунок')
    : L('—');
}

function tabBilling(){
  api('/admin/billing').then(function(d){
    BILLREP = d;
    var t = d.totals || {};

    /* Месяцы рисуем тем же графиком, что и отчёты: выставлено и
       оплачено рядом. Разрыв между столбиками — это и есть долг, и
       увидеть его глазом полезнее, чем прочитать число. */
    var months = (d.months || []).map(function(m){
      return { day: m.month + '-01', inv: m.invoicedUah, paid: m.paidUah };
    });

    pageBox().innerHTML = '<div class="pg">' +
      pageHead(L('Гроші'), L('Виставлено, отримано, борг і хто платить карткою.'),
        L('<button class="ghost mini" id="billCsv">Вивантажити в Excel</button>')) +

      '<div class="nums">' +
        num(t.paying == null ? '—' : t.paying, L('платять')) +
        num(t.overdue == null ? '—' : t.overdue, L('не сплатили')) +
        num(t.paddleActive == null ? '—' : t.paddleActive, L('карткою')) +
        num(t.partners == null ? '—' : t.partners, L('партнери')) +
      '</div>' +

      L('<div class="pg-sec"><h3>На місяць</h3><div class="card">') +
        '<div class="prow"><div class="pk">' + L('План на місяць') + '</div>' +
        '<div class="pv"><b>' + esc(billMoneyMap(t.mrr)) + '</b>' +
        L('<div class="hint" style="margin-top:2px">Сума місячних цін тих, у кого оплата не прострочена. ') +
        L('Валюти не зводимо: курс на сьогодні зробив би вчорашній звіт іншим.</div></div>') +
        '<span></span></div>' +
        '<div class="prow"><div class="pk">' + L('З них тарифи') + '</div>' +
        '<div class="pv">' + esc(billMoneyMap(t.mrrBase)) + '</div><span></span></div>' +
        '<div class="prow"><div class="pk">' + L('З них місця') + '</div>' +
        '<div class="pv">' + esc(billMoneyMap(t.mrrSeats)) +
        L('<div class="hint" style="margin-top:2px">Продано місць понад тариф: ') +
        esc(t.seatsExtra == null ? 0 : t.seatsExtra) + '</div></div><span></span></div>' +
        '<div class="prow"><div class="pk">' + L('Борг') + '</div>' +
        '<div class="pv"><b>' + esc(t.debtUah == null ? '—' : t.debtUah) + L(' грн</b>') +
        L('<div class="hint" style="margin-top:2px">Виставлено рахунками і не оплачено.</div></div>') +
        '<span></span></div>' +
        '<div class="prow"><div class="pk">' + L('Отримано') + '</div>' +
        '<div class="pv"><b>' + esc(t.paidUah == null ? '—' : t.paidUah) + L(' грн</b>') +
        L('<div class="hint" style="margin-top:2px">За весь час, за курсом кожного рахунку.</div></div>') +
        '<span></span></div>' +
      '</div></div>' +

      L('<div class="pg-sec"><h3>По місяцях</h3><div class="card">') +
        vizDays(months, 'inv', 'paid', L('виставлено'), L('оплачено')) +
      '</div></div>' +

      L('<div class="pg-sec"><h3>За тарифами</h3><div class="card">') +
        '<div class="mlrec">' + (d.byPlan || []).map(function(p){
          return '<div class="prow"><div class="pk">' + esc(p.plan) + '</div>' +
            '<div class="pv">' + esc(p.tenants) + L(' організацій · ') +
            esc(billMoneyMap(p.mrr)) + L(' на місяць</div>') +
            '<span></span></div>';
        }).join('') + '</div>' +
      '</div></div>' +

      L('<div class="pg-sec"><h3>Організації</h3><div class="card">') +
        '<div class="mlrec">' + (d.rows || []).map(function(r){
          return '<div class="prow"><div class="pk">' + esc(r.name || r.slug) + '</div>' +
            '<div class="pv">' + esc(r.plan) + ' · ' + esc(billSource(r)) +
            (r.monthTotal ? ' · ' + esc(r.monthTotal) + ' ' + esc(r.currency) : '') +
            (r.perSeat
              ? L('<div class="hint" style="margin-top:2px">Користувачів: ') + esc(r.seats) +
                ' × ' + esc(r.seatPrice) + ' = ' + esc(r.seatsMonth) + ' ' + esc(r.currency) +
                '</div>'
              : r.seatsExtra
              ? L('<div class="hint" style="margin-top:2px">Місць: ') + esc(r.seats) +
                L(', понад тариф ') + esc(r.seatsExtra) + ' × ' + esc(r.seatPrice) +
                ' = ' + esc(r.seatsMonth) + ' ' + esc(r.currency) + '</div>'
              : '') +
            L('<div class="hint" style="margin-top:2px">') + esc(billState(r)) +
            (r.paidUntil ? L(' до ') + esc(fmtDate(r.paidUntil)) : '') +
            (r.debtUah ? L(' · борг ') + esc(r.debtUah) + L(' грн') : '') +
            '</div></div>' +
            '<span class="pill' + (r.state === 'unpaid' ? ' crit' : r.state === 'due' ? ' warn' : ' ok') +
            '">' + esc(billState(r)) + '</span></div>';
        }).join('') + '</div>' +
      '</div></div>' +
    '</div>';

    wireTips();
    el('billCsv').onclick = billExport;
  }).catch(sErr);
}

/**
 * Выгрузка.
 *
 * Одна таблица со всеми полями, а не красивый отчёт: человек открывает
 * её в Excel, чтобы посчитать своё — то, чего мы не предусмотрели.
 * Красивое он сделает сам, а недостающую колонку не выдумает.
 */
function billExport(){
  if (!BILLREP) return;
  csvDump('rozmovio-groshi',
    [L('Організація'), L('Ідентифікатор'), L('Тариф'), L('Вид'), L('Місць'),
     L('Місць у тарифі'), L('Понад тариф'), L('Ціна місця'), L('Місця на місяць'),
     L('Чим платить'), L('Ціна тарифу'), L('Разом на місяць'), L('Валюта'),
     L('Стан'), L('Оплачено до'),
     L('Рахунків'), L('Отримано, грн'), L('Борг, грн'), L('Остання оплата'),
     L('Підписка Paddle'), L('Створено')],
    (BILLREP.rows || []).map(function(r){
      return [r.name, r.slug, r.plan, r.kind, r.seats,
        r.seatsFree, r.seatsExtra, r.seatPrice, r.seatsMonth,
        billSource(r), r.priceMonth, r.monthTotal, r.currency,
        billState(r), r.paidUntil || '', r.invoices, r.paidUah, r.debtUah,
        r.lastPaidAt ? String(r.lastPaidAt).slice(0, 10) : '',
        r.paddleStatus || '', String(r.createdAt).slice(0, 10)];
    }));
}

function tabOwner(){
  OWN.open = null;
  Promise.all([
    api('/admin/summary'),
    api('/admin/tenants?limit=50&q=' + encodeURIComponent(OWN.q)),
    api('/admin/settings').catch(function(){ return { settings:null } })
  ]).then(function(r){
    OWN.summary = r[0];
    OWN.list = r[1].tenants || [];
    OWN.total = r[1].total || 0;
    OWNSET = (r[2] && r[2].settings) || {};
    paintOwner();
  }).catch(sErr);
}

function paintOwner(){
  var s = OWN.summary || {}, st = OWNSET || {};
  pageBox().innerHTML = '<div class="pg">' +
    pageHead(L('Власник'), L('Організації, тарифи й оплати. Видно тільки вам.')) +
    '<div class="nums">' +
      num(s.tenants, L('організацій')) +
      num(s.fresh, L('нових цього місяця')) +
      num(s.active, L('писали цього місяця')) +
      num(s.paying, L('платять')) +
      num(s.mrr, L('на місяць')) +
      num(s.messages, L('повідомлень за місяць')) +
    '</div>' +

    L('<div class="pg-sec"><h3>Організації</h3>') +
    '<div class="row2" style="margin-bottom:10px">' +
      L('<input id="oq" placeholder="назва або адреса" value="') + esc(OWN.q) + '">' +
      L('<button class="ghost mini" id="ofind">Знайти</button></div>') +
    (OWN.list.length
      ? OWN.list.map(ownRow).join('')
      : L('<div class="empty">Нічого не знайшли</div>')) +
    (OWN.total > OWN.list.length
      ? L('<div class="hint">Показано ') + OWN.list.length + L(' з ') + OWN.total +
        L('. Звузьте пошук.</div>')
      : '') +
    '</div>' +

    /* Прайс. Тариф в трёх валютах: цена подставляется в карточке
       клиента сама, и одинаковые клиенты перестают стоить по-разному. */
    L('<div class="pg-sec"><h3>Ціни за тарифами</h3><div class="card">') +
      '<div class="mlrec">' + PLANS.map(function(pl){
        var row = (st.plan_prices || {})[pl] || {};
        /* Что именно за цена — подписано у самого поля. «6» в строке
           corporate означает шесть за человека, а не шесть за кабинет,
           и перепутать это стоит дороже всего остального на экране. */
        return '<div class="pricerow"><div class="t">' + esc(pl) +
          (PER_SEAT_PLANS.indexOf(pl) >= 0 ? L('<div class="s">за користувача</div>') : '') +
          '</div>' +
          INV_CUR.map(function(c){
            return '<input data-price="' + pl + '" data-cur="' + c + '" placeholder="' + c +
              '" value="' + esc(row[c] == null ? '' : row[c]) + '">';
          }).join('') + '</div>';
      }).join('') + '</div>' +
      L('<div class="hint">Порожньо — ціни в цій валюті немає, і підставлятися вона не буде. ') +
      L('Ціна тут — це щомісячна оплата; за рік беремо десять таких, тобто два місяці у подарунок. ') +
      L('У тарифі за користувача ціна множиться на кількість людей сама.</div>') +
      L('<div class="row2" style="margin-top:8px"><button class="ghost mini" id="pSave">Зберегти ціни</button>') +
      L('<button class="ghost mini" id="pPaddle">Завести тарифи в Paddle</button></div>') +
      '<span class="ok" id="pOk"></span>' +
      L('<div class="hint">Створює товар і дві ціни — місячну і річну — з тих цін, що вище. ') +
      L('Уже заведене не чіпає, тому натискати можна скільки завгодно.</div>') +
      '<div class="err" id="pPadErr"></div>' +
    '</div></div>' +

    /* Реквизиты. Лежат здесь, а не в карточке клиента: они одни на все
       счета, и повторять их у каждого клиента незачем. */
    L('<div class="pg-sec"><h3>Реквізити для рахунків</h3><div class="card">') +
      '<div class="row2">' +
        L('<input id="sName" placeholder="ФОП або ТОВ" value="') + esc(st.seller_name || '') + '">' +
        L('<input id="sTax" placeholder="ЄДРПОУ / ІПН" value="') + esc(st.seller_tax_id || '') + '">' +
      '</div>' +
      '<div class="row2" style="margin-top:8px">' +
        L('<input id="sIban" placeholder="IBAN" value="') + esc(st.seller_iban || '') + '">' +
        L('<input id="sBank" placeholder="банк" value="') + esc(st.seller_bank || '') + '">' +
      '</div>' +
      '<div class="row2" style="margin-top:8px">' +
        L('<input id="sMfo" placeholder="МФО банку" style="max-width:150px" value="') +
          esc(st.seller_bank_code || '') + '">' +
        L('<input id="sPhone" placeholder="телефон" value="') + esc(st.seller_phone || '') + '">' +
      '</div>' +
      '<div class="row2" style="margin-top:8px">' +
        L('<input id="sAddr" placeholder="адреса" value="') + esc(st.seller_address || '') + '">' +
        L('<input id="sSign" placeholder="хто підписує, напр. К. В. Сластін" value="') +
          esc(st.seller_signer || '') + '">' +
      '</div>' +
      '<div class="row2" style="margin-top:8px">' +
        L('<input id="sPref" placeholder="префікс номера" style="max-width:150px" value="') +
          esc(st.invoice_prefix || '') + '">' +
      '</div>' +
      L('<input id="sNote" placeholder="примітка в рахунку, напр. «Без ПДВ»" style="margin-top:8px" value="') +
        esc(st.seller_note || '') + '">' +
      L('<div class="row2" style="margin-top:8px"><button class="ghost mini" id="sSave">Зберегти</button></div>') +
      '<span class="ok" id="sOk"></span>' +
      L('<div class="hint">Це видно клієнту в друкованому рахунку. Номер виглядає як ') +
        esc((st.invoice_prefix || '') + new Date().getFullYear() + '-0001') + '.</div>' +
    '</div></div>' +
    '</div>';

  el('ofind').onclick = function(){ OWN.q = el('oq').value.trim(); tabOwner() };
  el('pSave').onclick = function(){
    var prices = {};
    Array.prototype.forEach.call(document.querySelectorAll('[data-price]'), function(x){
      var v = x.value.trim();
      if (!v) return;
      prices[x.dataset.price] = prices[x.dataset.price] || {};
      prices[x.dataset.price][x.dataset.cur] = v;
    });
    busy(el('pSave'), true);
    api('/admin/settings', { method:'PATCH', body:{ planPrices: prices } })
      .then(function(){
        el('pOk').textContent = L('збережено');
        OWNSET = Object.assign({}, OWNSET, { plan_prices: prices });
      })
      .catch(showErr).then(function(){ busy(el('pSave'), false) });
  };

  /* Товары в Paddle. Кнопка, а не действие при сохранении цен: завести
     товар — шаг необратимый, и делать его молча за человека нельзя. */
  el('pPaddle').onclick = function(){
    el('pPadErr').textContent = '';
    el('pOk').textContent = '';
    busy(el('pPaddle'), true);
    api('/owner/paddle/sync', { method:'POST' })
      .then(function(d){
        var done = (d.done || []).length;
        var bad = d.failed || [];
        el('pOk').textContent = done
          ? L('заведено цін: ') + done
          : (bad.length ? '' : L('усе вже заведено'));
        if (bad.length){
          el('pPadErr').textContent = bad.map(function(f){
            return f.plan + (f.period ? ' (' + f.period + ')' : '') + ': ' +
              (f.why === 'no_price' ? L('ціну не задано') : f.why);
          }).join('; ');
        }
      })
      .catch(function(e){
        el('pPadErr').textContent = billWhy(e);
      })
      .then(function(){ busy(el('pPaddle'), false) });
  };

  el('sSave').onclick = function(){
    busy(el('sSave'), true);
    api('/admin/settings', { method:'PATCH', body:{
      sellerName: el('sName').value, sellerTaxId: el('sTax').value,
      sellerIban: el('sIban').value, sellerBank: el('sBank').value,
      sellerBankCode: el('sMfo').value, sellerPhone: el('sPhone').value,
      sellerSigner: el('sSign').value,
      sellerAddress: el('sAddr').value, sellerNote: el('sNote').value,
      invoicePrefix: el('sPref').value
    }}).then(function(){
      el('sOk').textContent = L('збережено');
      // Прайс не трогаем: он в этом же объекте, и собрать OWNSET заново
      // из полей формы значило бы стереть его до следующей загрузки.
      OWNSET = Object.assign({}, OWNSET, {
        seller_name: el('sName').value, seller_tax_id: el('sTax').value,
        seller_iban: el('sIban').value, seller_bank: el('sBank').value,
        seller_bank_code: el('sMfo').value, seller_phone: el('sPhone').value,
        seller_signer: el('sSign').value,
        seller_address: el('sAddr').value, seller_note: el('sNote').value,
        invoice_prefix: el('sPref').value
      });
    }).catch(showErr).then(function(){ busy(el('sSave'), false) });
  };
  el('oq').onkeydown = function(e){ if (e.key === 'Enter') el('ofind').click() };
  Array.prototype.forEach.call(document.querySelectorAll('[data-org]'), function(b){
    b.onclick = function(){ ownOpen(b.dataset.org) };
  });
}

function ownRow(t){
  var last = t.lastAt ? L('останнє ') + fmtDate(t.lastAt) : L('без повідомлень');
  return '<div class="item" data-org="' + esc(t.id) + '" style="cursor:pointer">' +
    '<div><div class="t">' + esc(t.name) + ' ' + ownPill(t.pay) +
      (t.status === 'suspended' ? L('<span class="pill crit">призупинено</span>') : '') + '</div>' +
    '<div class="s">' + esc(t.plan) + ' · ' +
      L('людей: ') + t.users + ' · ' + L('каналів: ') + t.channels + ' · ' +
      L('повідомлень за місяць: ') + t.messagesMonth + ' · ' + esc(last) + '</div></div>' +
    '<div style="flex:none;text-align:right">' +
      '<div style="font-weight:700">' +
        (t.priceMonth == null ? '—' : esc(t.priceMonth) + ' ' + esc(t.currency)) + '</div>' +
      '<div class="s">' + (t.paidUntil ? L('до ') + esc(fmtDate(t.paidUntil)) : L('без оплати')) + '</div>' +
    '</div></div>';
}

var PLANS = ['trial','start','pro','custom'];

function ownOpen(id){
  api('/admin/tenants/' + id).then(function(d){
    OWN.open = d;
    paintOrg();
  }).catch(sErr);
}

function paintOrg(){
  var d = OWN.open, t = d.tenant, c = d.counts || {};
  var months = d.months || [];
  var top = Math.max.apply(null, [1].concat(months.map(function(m){
    return Number(m.msg_in) + Number(m.msg_out);
  })));

  pageBox().innerHTML = '<div class="pg">' +
    pageHead(t.name, esc(t.slug) + ' · ' + L('з ') + esc(fmtDate(t.createdAt)) + ' · ' +
      esc(t.source) + ' ' + ownPill(t.pay)) +
    L('<button class="ghost mini" id="oback">← До списку</button>') +

    '<div class="nums" style="margin-top:12px">' +
      num(c.users, L('людей')) +
      num(c.channels, L('каналів')) +
      num(c.conversations, L('діалогів')) +
      num(c.messagesMonth, L('повідомлень за місяць')) +
    '</div>' +

    L('<div class="pg-sec"><h3>Тариф</h3><div class="card">') +
      '<div class="row2">' +
        '<select id="oplan">' + PLANS.map(function(p){
          return '<option value="' + p + '"' + (t.plan === p ? ' selected' : '') + '>' + p + '</option>';
        }).join('') + '</select>' +
        /* Вид кабинета. Партнёрский не платит по определению, и «оплачено
           до» у него не спрашивают: это не оплаченный период. */
        '<select id="okind">' +
          L('<option value="client">клієнт</option>') +
          '<option value="partner"' + (t.kind === 'partner' ? ' selected' : '') + '>' +
            L('партнер') + '</option>' +
        '</select>' +
        '<select id="ostatus">' +
          L('<option value="active">працює</option>') +
          '<option value="suspended"' + (t.status === 'suspended' ? ' selected' : '') + '>' +
            L('призупинено') + '</option>' +
        '</select>' +
      '</div>' +
      '<div class="row2" style="margin-top:8px">' +
        L('<input id="oseats" type="number" min="1" placeholder="місць" value="') + esc(t.seatsLimit) + '">' +
        L('<input id="oprice" placeholder="ціна на місяць" value="') + esc(t.priceMonth == null ? '' : t.priceMonth) + '">' +
        '<select id="ocur" style="max-width:100px">' + INV_CUR.map(function(c){
          return '<option value="' + c + '"' + (t.currency === c ? ' selected' : '') + '>' + c + '</option>';
        }).join('') + '</select>' +
        '<input id="opaid" type="date" value="' + esc(t.paidUntil || '') + '"' +
          (t.kind === 'partner' ? ' disabled' : '') + '>' +
      '</div>' +
      /* Пробный период продлевают чаще всего на неделю-две, и считать
         дату в уме ради этого незачем. Кнопки двигают поле, а не
         сохраняют: решение остаётся за человеком. */
      (t.kind === 'partner'
        ? ''
        : L('<div class="row2" style="margin-top:6px"><button class="ghost mini" data-days="7">+7 днів</button>') +
          L('<button class="ghost mini" data-days="14">+14 днів</button>') +
          L('<button class="ghost mini" data-days="30">+30 днів</button>') +
          L('<button class="ghost mini" data-days="-1">Закрити доступ</button>') +
          '<div class="hint" id="oleft" style="align-self:center"></div></div>') +
      /* Места сверх тарифа. Отдельной строкой, потому что это отдельные
         деньги: пятнадцать операторов на тарифе с десятью — не тот же
         счёт, что десять. На тарифе по головам эта пара полей не нужна
         вовсе: там платят за каждого по цене из прайса, и поля гаснут
         сами — заполненными они означали бы вторую цену на то же. */
      '<div class="row2" style="margin-top:8px">' +
        L('<input id="ofree" type="number" min="0" placeholder="місць у тарифі" value="') +
          esc(t.seatsFree == null ? '' : t.seatsFree) + '">' +
        L('<input id="oseatp" placeholder="ціна за користувача" value="') +
          esc(t.seatPrice ? t.seatPrice : '') + '">' +
        '<div class="hint" id="oseatSum" style="align-self:center"></div>' +
      '</div>' +
      (t.kind === 'partner'
        ? L('<div class="hint">Партнерський кабінет: оплата не потрібна, у списку він завжди «партнер».</div>')
        : '') +
      /* Реквизиты клиента. Их вписывает и сам клиент у себя, но чаще
         они приезжают письмом в поддержку — и тогда вписывать их
         должно быть где-то здесь, а не «попросите клиента зайти». */
      L('<div class="lbl" style="margin-top:12px">Реквізити для рахунків</div>') +
      '<div class="row2" style="margin-top:6px">' +
        L('<input id="tqName" placeholder="повна назва" value="') + esc(t.legalName || '') + '">' +
        L('<input id="tqTax" placeholder="ЄДРПОУ / РНОКПП" value="') + esc(t.taxId || '') + '">' +
        L('<input id="tqVat" placeholder="ІПН" value="') + esc(t.vatId || '') + '">' +
      '</div>' +
      '<div class="row2" style="margin-top:8px">' +
        L('<input id="tqAddr" placeholder="юридична адреса" value="') + esc(t.legalAddress || '') + '">' +
        L('<input id="tqSign" placeholder="хто підписує" value="') + esc(t.signer || '') + '">' +
      '</div>' +
      '<div class="row2" style="margin-top:8px">' +
        L('<input id="tqIban" placeholder="IBAN" value="') + esc(t.iban || '') + '">' +
        L('<input id="tqBank" placeholder="банк" value="') + esc(t.bankName || '') + '">' +
        L('<input id="tqMfo" placeholder="МФО" style="max-width:120px" value="') +
          esc(t.bankCode || '') + '">' +
      '</div>' +
      '<label class="ochk"><input type="checkbox" id="tqVatp"' + (t.vatPayer ? ' checked' : '') +
        '> ' + L('платник ПДВ') + '</label>' +
      L('<textarea id="onote" rows="2" placeholder="Нотатка про клієнта" style="margin-top:8px">') +
        esc(t.note || '') + '</textarea>' +
      L('<div class="row2" style="margin-top:8px"><button class="ghost mini" id="osave">Зберегти</button>') +
      L('<button class="ghost mini" id="ologin">Увійти як клієнт</button></div>') +
      '<span class="ok" id="ook"></span><div class="err" id="oerr"></div>' +
    '</div></div>' +

    /* Счета. Стоят выше оплат: сначала выставляют, потом платят, и
       порядок на экране повторяет порядок в жизни. */
    L('<div class="pg-sec"><h3>Рахунки</h3><div class="card">') +
      '<div class="row2">' +
        L('<input id="iamt" placeholder="сума">') +
        '<select id="icur">' + INV_CUR.map(function(c){
          return '<option value="' + c + '">' + c + '</option>';
        }).join('') + '</select>' +
        '<input id="iday" type="date" value="' + esc(today()) + '">' +
        L('<button class="ghost mini" id="iadd">Виставити</button>') +
      '</div>' +
      '<div class="row2" style="margin-top:8px">' +
        L('<input id="ips" type="date" title="період з">') +
        L('<input id="ipe" type="date" title="період до">') +
        L('<input id="isub" placeholder="призначення платежу">') +
      '</div>' +
      '<div class="hint" id="irate"></div>' +
      '<div style="margin-top:10px">' +
        ((d.invoices || []).length
          ? d.invoices.map(invRow).join('')
          : L('<div class="dim" style="font-size:12.5px">Рахунків ще не було.</div>')) +
      '</div>' +
      '<div class="err" id="ierr"></div>' +
    '</div></div>' +

    L('<div class="pg-sec"><h3>Оплати</h3><div class="card">') +
      '<div class="row2">' +
        L('<input id="pamt" placeholder="сума">') +
        '<input id="pend" type="date">' +
        L('<input id="pmet" placeholder="спосіб">') +
        L('<button class="ghost mini" id="padd">Внести</button>') +
      '</div>' +
      L('<div class="hint">Дата — кінець оплаченого періоду. «Оплачено до» посунеться сама, ') +
      L('але тільки вперед.</div>') +
      '<div style="margin-top:10px">' +
        ((d.payments || []).length
          ? d.payments.map(function(p){
              return '<div class="item"><div><div class="t">' + esc(p.amount) + ' ' + esc(p.currency) +
                (p.period_end ? L(' — до ') + esc(fmtDate(p.period_end)) : '') + '</div>' +
                '<div class="s">' + esc(fmtDate(p.created_at)) +
                (p.method ? ' · ' + esc(p.method) : '') +
                (p.created_by ? ' · ' + esc(p.created_by) : '') + '</div></div>' +
                '<span class="x" data-pay="' + esc(p.id) + '" style="cursor:pointer">×</span></div>';
            }).join('')
          : L('<div class="dim" style="font-size:12.5px">Оплат ще не було.</div>')) +
      '</div>' +
    '</div></div>' +

    L('<div class="pg-sec"><h3>Повідомлення по місяцях</h3><div class="card">') +
      (months.length
        ? '<div class="kv2">' + months.map(function(m){
            var total = Number(m.msg_in) + Number(m.msg_out);
            return '<div class="k">' + esc(m.month) + '</div><div>' +
              '<span style="display:inline-block;height:8px;border-radius:4px;background:var(--accent);' +
              'width:' + Math.round(total / top * 160) + 'px;vertical-align:middle"></span> ' +
              esc(total) + L(' (вх. ') + esc(m.msg_in) + L(', вих. ') + esc(m.msg_out) + ')</div>';
          }).join('') + '</div>'
        : L('<div class="dim" style="font-size:12.5px">Повідомлень ще не було.</div>')) +
    '</div></div>' +

    L('<div class="pg-sec"><h3>Хто всередині</h3><div class="card">') +
      (d.users || []).map(function(u){
        return '<div class="item"><div><div class="t">' + esc(u.full_name || u.email) +
          (u.is_active ? '' : L('<span class="pill warn">відключений</span>')) + '</div>' +
          '<div class="s">' + esc(u.email) + ' · ' + esc(u.role) +
          (u.last_seen_at ? ' · ' + L('був ') + esc(fmtDate(u.last_seen_at)) : L(' · ще не заходив')) +
          '</div></div></div>';
      }).join('') +
      L('<h4 style="margin-top:12px">Канали</h4>') +
      ((d.channels || []).length
        ? '<div class="kv2">' + d.channels.map(function(ch){
            return '<div class="k">' + esc(CH[ch.type] || ch.type) + '</div><div>' +
              esc(ch.display_name || '') + ' · ' + esc(ch.status) + '</div>';
          }).join('') + '</div>'
        : L('<div class="dim" style="font-size:12.5px">Каналів немає.</div>')) +
    '</div></div>' +

    /* Журнал: сюда попадают входы под клиентом и правки тарифа. Он и
       есть плата за право войти в чужую переписку. */
    L('<div class="pg-sec"><h3>Журнал</h3><div class="card">') +
      ((d.audit || []).length
        ? d.audit.map(function(a){
            return '<div class="note">' + esc(a.action) +
              '<div class="who">' + esc(a.actor_email) + ' · ' + esc(fmtTime(a.created_at)) +
              ' · ' + esc(JSON.stringify(a.detail || {})) + '</div></div>';
          }).join('')
        : L('<div class="dim" style="font-size:12.5px">Записів немає.</div>')) +
    '</div></div>' +
    '</div>';

  el('oback').onclick = tabOwner;
  el('osave').onclick = ownSave;

  /* Итог считаем прямо под полями. Человек, который ставит цену места,
     должен видеть, во что она превращается, не открывая калькулятор.

     На тарифе по головам считать нечего вручную вовсе: цена человека
     берётся из прайса, умножается на число людей — и поля базы и
     включённых мест гаснут, чтобы оставшаяся в них цифра от прошлого
     тарифа не давала суммы, которой нет в счёте. */
  function seatSum(){
    var cur = el('ocur').value;
    var all = Number(el('oseats').value) || 0;
    var per = ownPerSeat();
    if (per) {
      var one = ownSeatPrice();
      el('oseatSum').textContent = one
        ? all + ' × ' + one + ' = ' + (Math.round(all * one * 100) / 100) + ' ' + cur +
          L(' / місяць')
        : L('ціни за користувача немає в прайсі');
      return;
    }
    var free = Number(el('ofree').value) || 0;
    var price = Number(String(el('oseatp').value).replace(',', '.')) || 0;
    var extra = Math.max(0, all - free);
    el('oseatSum').textContent = extra
      ? L('понад тариф: ') + extra + ' × ' + price + ' = ' +
        (Math.round(extra * price * 100) / 100) + ' ' + el('ocur').value
      : L('усі місця входять у тариф');
  }

  /* Поля, которых на этом тарифе нет: гасим, а не прячем. Исчезнувшее
     поле человек ищет, погасшее — понимает. */
  function seatMode(){
    var per = ownPerSeat();
    el('oprice').disabled = per;
    el('ofree').disabled = per;
    // Погасшее поле с цифрой читается как цифра, которая считается.
    // Она не считается — значит, её там быть не должно.
    if (per) { el('oprice').value = ''; el('ofree').value = '' }
    el('oprice').placeholder = per ? L('не застосовується') : L('ціна на місяць');
    el('ofree').placeholder = per ? L('не застосовується') : L('місць у тарифі');
    el('oseatp').placeholder = per ? L('своя ціна за користувача') : L('ціна місця понад тариф');
    seatSum();
  }

  ['oseats', 'ofree', 'oseatp', 'ocur'].forEach(function(id){
    if (el(id)) el(id).oninput = seatSum;
    if (el(id)) el(id).onchange = seatSum;
  });
  seatMode();
  /* Сколько осталось — словами, рядом с полем: дата сама по себе
     требует счёта в уме, а «минув 3 дні тому» не требует. */
  function daysLeft(){
    var box = el('oleft');
    if (!box) return;
    var v = el('opaid').value;
    if (!v){ box.textContent = L('строк не задано — доступ не обмежений'); return }
    var days = Math.round((new Date(v + 'T00:00:00Z') - new Date(today() + 'T00:00:00Z')) / 86400000);
    box.textContent = days > 0 ? L('залишилось днів: ') + days
      : days === 0 ? L('останній день')
      : L('минув днів тому: ') + (-days);
  }
  Array.prototype.forEach.call(document.querySelectorAll('[data-days]'), function(btn){
    btn.onclick = function(){
      var add = Number(btn.dataset.days);
      var base = add > 0 && el('opaid').value && el('opaid').value > today()
        ? el('opaid').value
        : today();
      var d = new Date(base + 'T00:00:00Z');
      d.setUTCDate(d.getUTCDate() + add);
      el('opaid').value = d.toISOString().slice(0, 10);
      daysLeft();
    };
  });
  if (el('opaid')) el('opaid').onchange = daysLeft;
  daysLeft();
  el('oplan').onchange = function(){ ownPrice(); seatMode() };
  el('ocur').onchange = function(){ ownPrice(); seatMode() };
  el('okind').onchange = function(){
    // Партнёру дата оплаты не нужна: он не платит.
    el('opaid').disabled = el('okind').value === 'partner';
  };
  // Счёт по умолчанию — на месячную цену организации в её валюте:
  // базу плюс места или цену людей, смотря какой тариф. Девять раз из
  // десяти выставляют именно её, а десятый правится одним полем.
  if (!el('iamt').value && ownMonth()) el('iamt').value = ownMonth();
  if (t.currency) el('icur').value = t.currency;

  el('iadd').onclick = invIssue;
  el('icur').onchange = invRate;
  el('iday').onchange = invRate;
  el('iamt').onblur = invRate;
  invRate();
  Array.prototype.forEach.call(document.querySelectorAll('[data-iprint]'), function(x){
    x.onclick = function(){
      var v = (OWN.open.invoices || []).filter(function(i){ return i.id === x.dataset.iprint })[0];
      if (v) invPrint(v);
    };
  });
  Array.prototype.forEach.call(document.querySelectorAll('[data-ipaid]'), function(x){
    x.onclick = function(){
      busy(x, true);
      api('/admin/tenants/' + OWN.open.tenant.id + '/invoices/' + x.dataset.ipaid + '/paid',
        { method:'POST' }).then(function(){ ownOpen(OWN.open.tenant.id) }).catch(showErr);
    };
  });
  Array.prototype.forEach.call(document.querySelectorAll('[data-ivoid]'), function(x){
    x.onclick = function(){
      busy(x, true);
      api('/admin/tenants/' + OWN.open.tenant.id + '/invoices/' + x.dataset.ivoid + '/void',
        { method:'POST' }).then(function(){ ownOpen(OWN.open.tenant.id) }).catch(showErr);
    };
  });
  el('ologin').onclick = ownLogin;
  el('padd').onclick = ownPay2;
  Array.prototype.forEach.call(document.querySelectorAll('[data-pay]'), function(x){
    x.onclick = function(){
      api('/admin/tenants/' + OWN.open.tenant.id + '/payments/' + x.dataset.pay, { method:'DELETE' })
        .then(function(){ ownOpen(OWN.open.tenant.id) }).catch(showErr);
    };
  });
}

/* ── Счета ────────────────────────────────────────────────────────── */

var INV_CUR = ['UAH','USD','EUR'];
var OWNSET = null;

function today(){
  var d = new Date();
  return d.getFullYear() + '-' + String(d.getMonth()+1).padStart(2,'0') + '-' + String(d.getDate()).padStart(2,'0');
}

function money2(v){
  var n = Number(v);
  return Number.isFinite(n) ? n.toFixed(2) : String(v == null ? '' : v);
}

/** Курс — четыре знака: две копейки здесь означают другую сумму в счёте. */
function rate4(v){
  var n = Number(v);
  return Number.isFinite(n) ? n.toFixed(4) : String(v == null ? '' : v);
}

/**
 * Строка счёта.
 *
 * Курс показан вместе с днём, за который он объявлен: на выходные курса
 * нет, и «курс НБУ на п’ятницю» — не придирка, а то, что человек будет
 * объяснять клиенту.
 */
function invRow(v){
  var paid = v.status === 'paid', dead = v.status === 'void';
  var cur = v.currency || 'UAH';
  return '<div class="item"' + (dead ? ' style="opacity:.55"' : '') + '>' +
    '<div><div class="t">' + esc(v.number) + ' · ' + esc(money2(v.amount)) + ' ' + esc(cur) +
      (paid ? L('<span class="pill ok">оплачено</span>')
        : dead ? L('<span class="pill crit">скасовано</span>')
        : L('<span class="pill warn">виставлено</span>')) + '</div>' +
    '<div class="s">' + esc(fmtDate(v.issued_on)) +
      (cur !== 'UAH'
        ? ' · ' + esc(money2(v.amount_uah)) + L(' грн за курсом ') + esc(rate4(v.rate)) +
          (v.rate_day ? L(' на ') + esc(fmtDate(v.rate_day)) : '') +
          (v.rate_source === 'manual' ? L(' (вписаний руками)') : '')
        : '') +
      (v.period_end ? L(' · період до ') + esc(fmtDate(v.period_end)) : '') +
      (v.subject ? ' · ' + esc(v.subject) : '') +
    '</div></div>' +
    '<div style="display:flex;gap:6px;flex:none">' +
      L('<button class="ghost mini" data-iprint="') + esc(v.id) + L('">Друк</button>') +
      (paid || dead ? '' :
        L('<button class="ghost mini" data-ipaid="') + esc(v.id) + L('">Оплачено</button>') +
        L('<button class="ghost mini" data-ivoid="') + esc(v.id) + L('">Скасувати</button>')) +
    '</div></div>';
}

/** Курс подставляется до выставления: сумма в гривнах не должна быть сюрпризом. */
function invRate(){
  var cur = el('icur').value, day = el('iday').value || today();
  var box = el('irate');
  if (!box) return;
  if (cur === 'UAH'){ box.textContent = L('Гривня — без перерахунку.'); return }
  box.textContent = L('Питаємо курс НБУ...');
  api('/admin/rate?code=' + encodeURIComponent(cur) + '&day=' + encodeURIComponent(day))
    .then(function(r){
      var amt = Number(String(el('iamt').value).replace(',', '.')) || 0;
      box.textContent = L('Курс НБУ ') + rate4(r.rate) + L(' на ') + fmtDate(r.day) +
        (amt ? ' · ' + money2(amt * r.rate) + L(' грн') : '');
    })
    .catch(function(){
      box.textContent = L('Курс НБУ не отримали — сума піде за курсом 1, впишіть його руками пізніше');
    });
}

function invIssue(){
  var t = OWN.open.tenant;
  el('ierr').textContent = '';
  busy(el('iadd'), true);
  api('/admin/tenants/' + t.id + '/invoices', { method:'POST', body:{
    amount: el('iamt').value,
    currency: el('icur').value,
    issuedOn: el('iday').value || today(),
    periodStart: el('ips').value || null,
    periodEnd: el('ipe').value || null,
    subject: el('isub').value
  }}).then(function(){ ownOpen(t.id) })
    .catch(function(e){
      var p = (e && e.payload) || {};
      el('ierr').textContent =
        p.error === 'bad_amount' ? L('Впишіть суму')
        : p.error === 'no_rate' ? L('НБУ не дав курсу на цей день — спробуйте іншу дату')
        : L('Не вдалося виставити рахунок');
      busy(el('iadd'), false);
    });
}

/**
 * Печатная форма счёта.
 *
 * Собирается в браузере и открывается отдельным окном: серверная
 * страница потребовала бы токена в адресе, а адрес с токеном уходит в
 * историю браузера и в чужие руки. Печать в PDF — средствами самого
 * браузера, ничего своего изобретать не нужно.
 */
/*
 * Счёт на оплату в том виде, в каком его принимает чужая бухгалтерия.
 *
 * Сверху — образец заполнения платёжного поручения: его вырезают и
 * несут в банк те, кто платит бумагой, а остальные списывают оттуда
 * реквизиты. Дальше сам счёт: кто продавец, кто покупатель, что именно
 * куплено, сумма цифрами и прописью, подписи сторон.
 *
 * Пропись обязательна: это защита от дописанной цифры и первое, что
 * сверяет бухгалтер. Счёт без неё возвращают.
 *
 * Одна разметка на кабинет и на панель владельца: два счёта за одну
 * услугу не должны выглядеть по-разному оттого, что их печатали из
 * разных мест.
 */
function invoiceHtml(v, seller, buyer, due){
  var s = seller || {}, b = buyer || {};
  var cur = v.currency || 'UAH';
  var uah = cur !== 'UAH';
  // Платят в гривне: валюта тарифа — это то, в чём считали, а платёжка
  // всегда в гривне, по курсу дня выставления.
  var total = uah ? Number(v.amount_uah) : Number(v.amount);
  var words = v.words || '';
  // Отметка о НДС в назначении платежа и под суммой — про продавца:
  // платит покупатель, но налог начисляет тот, кто выставил счёт. Мы
  // не плательщики НДС, и в счёте это должно стоять прямо.
  var vatSum = L('без ПДВ');
  // А вот эта строка — про покупателя: её ищет его же бухгалтерия.
  var vatBuyer = b.vat_payer ? L('Включений до реєстру платників ПДВ') : L('Не платник ПДВ');

  function line(label, value){
    return value ? '<div><span class="k">' + esc(label) + '</span> ' + esc(value) + '</div>' : '';
  }

  var sellerBlock =
    line(L('Адреса: '), s.seller_address) +
    line('IBAN: ', s.seller_iban) +
    line(L('Банк: '), s.seller_bank) +
    line(L('МФО: '), s.seller_bank_code) +
    line(L('Код: '), s.seller_tax_id) +
    line(L('Телефон: '), s.seller_phone);

  var buyerBlock =
    line(L('Код ЄДРПОУ / РНОКПП: '), b.tax_id) +
    line(L('ІПН: '), b.vat_id) +
    line(L('Адреса: '), b.legal_address) +
    line('IBAN: ', b.iban) +
    line(L('Банк: '), b.bank_name) +
    line(L('МФО: '), b.bank_code);

  return '<!DOCTYPE html><html lang="uk"><head><meta charset="utf-8"><title>' +
    esc(L('Рахунок ') + v.number) + '</title><style>' +
    'body{font:13px/1.45 "Times New Roman",Georgia,serif;color:#000;margin:28px;max-width:760px}' +
    '.pay{border:1px solid #000;padding:10px 12px;margin-bottom:26px}' +
    '.pay h2{font-size:12px;text-align:center;margin:0 0 10px;font-weight:700}' +
    '.pay .r{display:flex;gap:10px;margin:4px 0}.pay .r b{min-width:150px}' +
    'h1{font-size:16px;margin:0 0 14px;text-decoration:underline}' +
    '.side{display:flex;gap:10px;margin-bottom:8px}' +
    '.side .t{min-width:96px;color:#000}.side .n{font-weight:700}' +
    '.side .k{display:inline-block;min-width:0}' +
    'table{width:100%;border-collapse:collapse;margin:16px 0 10px}' +
    'th,td{border:1px solid #000;padding:5px 7px;font-size:12.5px}' +
    'th{background:#faf7e8;text-align:center;font-weight:700}' +
    'td.n{text-align:right}td.c{text-align:center}' +
    '.tot{text-align:right;font-weight:700}' +
    '.words{margin:10px 0 18px}' +
    '.sign{display:flex;border:1px solid #000;margin-top:10px}' +
    '.sign>div{flex:1;padding:10px 12px;font-size:12.5px}' +
    '.sign>div:first-child{border-right:1px solid #000}' +
    '.sign .h{font-weight:700;margin-bottom:6px}' +
    '.sign .l{margin-top:26px;border-top:1px solid #000;width:200px;text-align:center;font-size:11px}' +
    '.note{margin-top:18px;font-size:11.5px;color:#333}' +
    '@media print{body{margin:10mm}}</style></head><body>' +

    '<div class="pay"><h2>' + L('Зразок заповнення платіжного доручення') + '</h2>' +
    '<div class="r"><b>' + L('Одержувач') + '</b><span>' + esc(s.seller_name || '—') + '</span></div>' +
    '<div class="r"><b>' + L('Код') + '</b><span>' + esc(s.seller_tax_id || '—') + '</span></div>' +
    '<div class="r"><b>' + L('Рахунок') + '</b><span>' + esc(s.seller_iban || '—') + '</span></div>' +
    '<div class="r"><b>' + L('Банк одержувача') + '</b><span>' + esc(s.seller_bank || '—') +
      (s.seller_bank_code ? L(', МФО ') + esc(s.seller_bank_code) : '') + '</span></div>' +
    '<div class="r" style="margin-top:10px"><span>' + L('Оплата згідно рахунку № ') +
      esc(v.number) + L(' від ') + esc(fmtDate(v.issued_on)) + ' ' + esc(vatSum) +
      '</span></div></div>' +

    '<h1>' + L('Рахунок на оплату № ') + esc(v.number) + L(' від ') + esc(fmtDate(v.issued_on)) + '</h1>' +

    '<div class="side"><div class="t">' + L('Постачальник:') + '</div><div>' +
      '<div class="n">' + esc(s.seller_name || '—') + '</div>' + sellerBlock + '</div></div>' +

    '<div class="side"><div class="t">' + L('Покупець:') + '</div><div>' +
      '<div class="n">' + esc(b.legal_name || b.name || '—') + '</div>' + buyerBlock +
      '<div>' + esc(vatBuyer) + '</div></div></div>' +

    '<table><tr><th style="width:36px">№</th><th>' + L('Найменування послуги') + '</th>' +
    '<th style="width:60px">' + L('Кіл-сть') + '</th><th style="width:52px">' + L('Од.') + '</th>' +
    '<th style="width:96px">' + L('Ціна, грн') + '</th><th style="width:110px">' +
    L('Вартість, грн') + '</th></tr>' +
    '<tr><td class="c">1</td><td>' + esc(v.subject || L('Послуги Rozmovio')) +
      (v.period_start || v.period_end
        ? '<br><span style="font-size:11.5px">' + L('період ') + esc(fmtDate(v.period_start)) +
          ' — ' + esc(fmtDate(v.period_end)) + '</span>'
        : '') +
      '</td><td class="c">1,00</td><td class="c">' + L('посл.') + '</td>' +
      '<td class="n">' + esc(money2(total)) + '</td><td class="n">' + esc(money2(total)) + '</td></tr>' +
    '<tr><td colspan="5" class="tot">' + L('Всього до сплати:') + '</td>' +
      '<td class="n"><b>' + esc(money2(total)) + '</b></td></tr></table>' +

    '<div class="words">' + L('Всього найменувань 1, на суму ') + esc(money2(total)) +
      L(' грн (') + esc(words) + '), ' + esc(vatSum) + '.' +
      (uah
        ? '<div style="font-size:11.5px;margin-top:4px">' + L('Тариф ') + esc(money2(v.amount)) +
          ' ' + esc(cur) + L(' за курсом НБУ ') + esc(rate4(v.rate)) + L(' на ') +
          esc(fmtDate(v.rate_day || v.issued_on)) + '</div>'
        : '') +
    '</div>' +

    '<div class="sign"><div><div class="h">' + L('Виконавець') + '</div>' +
      '<div>' + esc(s.seller_name || '—') + '</div>' + sellerBlock +
      '<div class="l">' + esc(s.seller_signer || '') + L('<br>(підпис)</div></div>') +
    '<div><div class="h">' + L('Замовник') + '</div>' +
      '<div>' + esc(b.legal_name || b.name || '—') + '</div>' + buyerBlock +
      '<div class="l">' + esc(b.signer || '') + L('<br>(підпис)</div></div></div>') +

    '<div class="note">' + L('Рахунок дійсний до ') +
      esc(fmtDate(v.due_on || v.issued_on)) + L(' Якщо протягом ') + esc(due || 3) +
      L(' днів кошти не надійдуть, ми попросимо квитанцію про оплату; без неї доступ до кабінету призупиняється до підтвердження платежу.') +
      (s.seller_note ? '<br>' + esc(s.seller_note) : '') +
    '</div></body></html>';
}

/* Печать: окно открывается ради неё одной, поэтому сразу и печатаем. */
function invoicePrint(html, onBlocked){
  var w = window.open('', '_blank');
  if (!w){ if (onBlocked) onBlocked(); return }
  w.document.write(html);
  w.document.close();
  w.focus();
  setTimeout(function(){ try { w.print() } catch(e){} }, 250);
}

function invPrint(v){
  var t = OWN.open.tenant;
  // Карточка организации отдаёт реквизиты в своём написании — приводим
  // к тому, в каком их ждёт бланк. Второго бланка ради этого заводить
  // не станем: счёт один, откуда бы его ни печатали.
  var buyer = {
    name: t.name,
    legal_name: t.legalName,
    tax_id: t.taxId,
    vat_id: t.vatId,
    legal_address: t.legalAddress,
    bank_name: t.bankName,
    iban: t.iban,
    bank_code: t.bankCode,
    vat_payer: t.vatPayer,
    signer: t.signer
  };
  invoicePrint(invoiceHtml(v, OWNSET || {}, buyer, 3), function(){
    el('ierr').textContent = L('Браузер заблокував вікно друку');
  });
}

/**
 * Цена по прайсу.
 *
 * Тариф и валюта выбраны — цену незачем вспоминать и вписывать руками:
 * так у трёх клиентов на одном тарифе оказываются три разные цены,
 * про которые через месяц никто не помнит, откуда они взялись.
 *
 * Своя цена при этом остаётся возможной: поле обычное, и вписанное в
 * него не затирается, пока человек сам не сменит тариф или валюту.
 */
function ownPrice(){
  var prices = (OWNSET && OWNSET.plan_prices) || {};
  var byCur = prices[el('oplan').value] || {};
  var v = byCur[el('ocur').value];
  /* На тарифе по головам цена из прайса — цена одного человека, а не
     кабинета: подставить её в «ціна на місяць» значило бы приписать
     сверху ещё одного оператора. Там базы нет вовсе. */
  if (ownPerSeat()) el('oprice').value = '';
  else if (v != null) el('oprice').value = v;
  // Валюта счёта идёт за валютой тарифа: счёт выставляют в той же.
  if (el('icur')) { el('icur').value = el('ocur').value; invRate() }
  if (el('iamt')) el('iamt').value = ownMonth() || el('iamt').value;
}

/** Тариф считается за каждого пользователя. То же правило, что в ядре. */
var PER_SEAT_PLANS = ['custom'];

function ownPerSeat(){
  return PER_SEAT_PLANS.indexOf(el('oplan').value) >= 0;
}

/* Цена за человека: своя, если владелец договорился отдельно, иначе из
   прайса. Ровно то же правило, что на сервере. */
function ownSeatPrice(){
  var own = Number(String(el('oseatp').value).replace(',', '.')) || 0;
  if (own > 0) return own;
  var byCur = ((OWNSET && OWNSET.plan_prices) || {})[el('oplan').value] || {};
  return Number(String(byCur[el('ocur').value] || '').replace(',', '.')) || 0;
}

/**
 * Сколько организация платит в месяц — по тем же правилам, что на сервере.
 *
 * Нужно для счёта: сумма в нём должна совпадать с той, что видит
 * клиент, иначе спор начинается с вопроса «а откуда цифра».
 */
function ownMonth(){
  var seats = Number(el('oseats').value) || 0;
  if (ownPerSeat()) return Math.round(seats * ownSeatPrice() * 100) / 100;
  var base = Number(String(el('oprice').value).replace(',', '.')) || 0;
  var free = Number(el('ofree').value) || 0;
  var seat = Number(String(el('oseatp').value).replace(',', '.')) || 0;
  return Math.round((base + Math.max(0, seats - free) * seat) * 100) / 100;
}

function ownSave(){
  var t = OWN.open.tenant;
  el('oerr').textContent = '';
  busy(el('osave'), true);
  api('/admin/tenants/' + t.id, { method:'PATCH', body:{
    plan: el('oplan').value,
    kind: el('okind').value,
    status: el('ostatus').value,
    seatsLimit: Number(el('oseats').value) || 1,
    /* На тарифе по головам включённых мест нет и базы нет: пишем нули,
       а не оставляем цифры от прошлого тарифа. Оставленные, они не
       видны на экране, но попадают в свод по деньгам. */
    seatsFree: ownPerSeat() ? 0 : Number(el('ofree').value) || 0,
    seatPrice: el('oseatp').value,
    priceMonth: ownPerSeat() ? 0 : el('oprice').value,
    legalName: el('tqName').value,
    taxId: el('tqTax').value,
    vatId: el('tqVat').value,
    legalAddress: el('tqAddr').value,
    bankName: el('tqBank').value,
    iban: el('tqIban').value,
    bankCode: el('tqMfo').value,
    vatPayer: el('tqVatp').checked,
    signer: el('tqSign').value,
    currency: el('ocur').value,
    paidUntil: el('opaid').value || null,
    note: el('onote').value
  }}).then(function(){
    el('ook').textContent = L('збережено');
    ownOpen(t.id);
  }).catch(function(e){
    el('oerr').textContent = ((e && e.payload) || {}).error || L('Не вдалося зберегти');
  }).then(function(){ busy(el('osave'), false) });
}

function ownPay2(){
  var t = OWN.open.tenant;
  el('oerr').textContent = '';
  busy(el('padd'), true);
  api('/admin/tenants/' + t.id + '/payments', { method:'POST', body:{
    amount: el('pamt').value,
    currency: el('ocur') ? el('ocur').value : 'UAH',
    periodEnd: el('pend').value || null,
    method: el('pmet').value
  }}).then(function(){ ownOpen(t.id) })
    .catch(function(e){
      el('oerr').textContent = ((e && e.payload) || {}).error === 'bad_amount'
        ? L('Впишіть суму') : L('Не вдалося внести оплату');
    })
    .then(function(){ busy(el('padd'), false) });
}

/**
 * Вход под клиентом.
 *
 * Свой токен сохраняем рядом, а не выбрасываем: выход обратно должен
 * быть одним нажатием, иначе владелец каждый раз входит заново.
 * Токен клиента живёт час и помечен отметкой входа — в организации
 * остаётся запись, кто именно приходил.
 */
function ownLogin(){
  var t = OWN.open.tenant;
  // Подтверждение в самой кнопке, а не отдельным окном: вход в чужую
  // переписку не должен случаться с одного промаха мышью, но и
  // выпрыгивающее окно ради этого заводить незачем.
  var b = el('ologin');
  if (b.dataset.sure !== '1'){
    b.dataset.sure = '1';
    b.textContent = L('Точно увійти?');
    setTimeout(function(){
      if (el('ologin') && el('ologin').dataset.sure === '1'){
        el('ologin').dataset.sure = '';
        el('ologin').textContent = L('Увійти як клієнт');
      }
    }, 4000);
    return;
  }
  busy(el('ologin'), true);
  api('/admin/tenants/' + t.id + '/login', { method:'POST' })
    .then(function(r){
      try { localStorage.setItem('omnidesk_owner_token', TOKEN) } catch(e){}
      TOKEN = r.token;
      tokenWrite(r.token);
      location.reload();
    })
    .catch(function(e){
      el('oerr').textContent = ((e && e.payload) || {}).error === 'no_users'
        ? L('В організації немає жодного активного користувача')
        : L('Не вдалося увійти');
      busy(el('ologin'), false);
    });
}

/** Полоса «вы под клиентом»: без неё легко забыть, от чьего имени пишешь. */
function ownBar(){
  var by = ME && ME.platform && ME.platform.impersonatedBy;
  var box = el('impbar');
  if (!box) return;
  if (!by){ box.style.display = 'none'; return }
  box.style.display = 'flex';
  box.innerHTML = L('<span>Ви працюєте як «') + esc((ME.tenant && ME.tenant.name) || '') +
    L('» — це видно в журналі організації</span>') +
    L('<button class="ghost mini" id="impout">Повернутись</button>');
  el('impout').onclick = function(){
    var mine = '';
    try { mine = localStorage.getItem('omnidesk_owner_token') || '' } catch(e){}
    try { localStorage.removeItem('omnidesk_owner_token') } catch(e){}
    if (mine){ TOKEN = mine; tokenWrite(mine); location.reload() }
    else logout();
  };
}

var VIEWS = {
  calls: tabCalls,
  owner: tabOwner,
  billing: tabBilling,
  channels: tabChannels,
  bots: renderBots,
  replies: tabReplies,
  statuses: tabStatuses,
  reports: tabReports,
  users: tabUsers,
  profile: tabProfile,
  integrations: pageIntegrations,
  notify: tabNotify,
  audit: tabAudit
};

/**
 * Где человек стоит.
 *
 * Запоминается, потому что обновление страницы — это не «начать
 * сначала». Человек правил сценарий, нажал F5 и оказался в чатах: всё,
 * что он делал, надо искать заново. Раздел один на вкладку и живёт в
 * браузере: это взгляд одного человека, а не настройка компании.
 */
function rememberView(view){
  try { localStorage.setItem('rz.view', view) } catch (e) {}
}

/** Вернуться туда, где были. Роль к этому моменту уже известна. */
function restoreView(){
  var v = '';
  try { v = localStorage.getItem('rz.view') || '' } catch (e) {}
  if (!v || v === 'chats' || !VIEWS[v]) return;
  // Закрытый для этой роли раздел applyRole вернёт в чаты сам.
  setView(v);
}

function setView(view){
  el('app').dataset.view = view;
  // Раздел выбран — меню своё дело сделало. Оставить его открытым
  // значило бы закрыть половину того, ради чего его открывали.
  railClose();
  rememberView(view);
  if (view === 'chats') { backToList(); }
  Array.prototype.forEach.call(document.querySelectorAll('#rail [data-view]'), function(b){
    /* Страницы настроек прячутся за одной кнопкой рейла — и она горит
       на любой из них, иначе человек на «Команді» видит рейл, где не
       выбрано ничего, и не понимает, где он. */
    b.classList.toggle('on', b.dataset.view === view ||
      (b.dataset.view === 'profile' && isSetView(view)));
  });
  if (view !== 'chats') {
    S.view = view;
    S.channelId = null;
    pageBox().innerHTML = L('<div class="pg"><div class="empty">Завантажую...</div></div>');
    (VIEWS[view] || function(){})();
  }
}

/**
 * Показать интерфейс по роли.
 *
 * Сервер и так откажет оператору в настройках — проверка стоит на
 * каждом запросе. Но кнопка, которая отвечает «вам нельзя», хуже, чем
 * её отсутствие: человек не должен упираться в запертые двери, чтобы
 * понять, где его работа.
 */
function applyRole(){
  var admin = ROLE === 'owner' || ROLE === 'admin';
  Array.prototype.forEach.call(document.querySelectorAll('[data-admin]'), function(b){
    b.style.display = admin ? '' : 'none';
  });
  // Панель владельца платформы. Признак приходит с сервера и роли в
  // организации не касается: администратор клиента её не увидит.
  var plat = ME && ME.platform;
  Array.prototype.forEach.call(document.querySelectorAll('[data-owner]'), function(b){
    b.style.display = plat && plat.owner ? '' : 'none';
  });
  ownBar();
  paintUser();
  if (!(plat && plat.owner) && el('app').dataset.view === 'owner') setView('chats');
  // Если оператор стоял в закрытом для него разделе — возвращаем в чаты.
  if (!admin && el('app').dataset.view !== 'chats' && el('app').dataset.view !== 'profile'){
    setView('chats');
  }
}

function isAdmin(){ return ROLE === 'owner' || ROLE === 'admin' }

/**
 * Аватар в рейле.
 *
 * Инициалы, а не фото: фотографии сотрудника у нас нет и спрашивать её
 * незачем. Подсказка называет человека и организацию — по ней видно,
 * в чьём кабинете ты сидишь, и это единственное место, где это видно
 * всегда. У владельца платформы кабинетов много, и перепутать их,
 * работая за клиента, стоит дороже всего.
 */
function paintUser(){
  var b = el('ravBtn');
  if (!b) return;
  var u = (ME && ME.user) || {};
  var name = u.full_name || u.email || '';
  b.textContent = name ? initials(name) : '··';
  var org = (ME && ME.tenant && ME.tenant.name) || '';
  b.title = (name || L('Налаштування')) + (org ? ' · ' + org : '');
}

/* ── Поддержка ─────────────────────────────────────────────────────
 *
 * Написать нам можно из кабинета, и это не форма, а переписка: на
 * вопрос «а как подключить второй номер» нужен ответ, а не квитанция
 * о приёме обращения.
 *
 * Работает окно на нашем же чате для сайтов — том, который мы продаём.
 * Никакой второй реализации переписки в продукте нет, и собственная
 * поддержка сидит в той же скриньке, что и поддержка любого клиента.
 * Если однажды окно сломается, мы узнаем об этом первыми, потому что
 * это тот же самый код.
 */
var SUP = null;       // { ready, key, visitorId, name }
var SUP_MSGS = [];    // пришедшее с сервера
var SUP_PEND = [];    // отправленное, но ещё не вернувшееся из скриньки
var SUP_AT = null;    // метка последнего показанного сообщения
var SUP_T = null;     // опрос: пока окно открыто — часто, иначе редко

function supSeen(v){
  try { if (v === undefined) return localStorage.getItem('rz.sup') || ''; localStorage.setItem('rz.sup', v || '') }
  catch(e){ return '' }
}

function supOn(){ return el('sup') && el('sup').classList.contains('on') }

/* Окно собирается при первом нажатии: до него это разметка, которой
   никто не видел, и место в каждой загрузке страницы. */
function supBox(){
  if (el('sup')) return el('sup');
  var d = document.createElement('div');
  d.id = 'sup';
  d.innerHTML =
    '<div class="sh"><div class="grow"><b>' + L('Підтримка') + '</b>' +
      '<span class="s">' + L('Зазвичай відповідаємо протягом години') + '</span></div>' +
      '<button class="ghost mini x" id="supX">' + L('Закрити') + '</button></div>' +
    '<div class="sb" id="supList"></div>' +
    '<div class="sf"><textarea id="supT" rows="1" placeholder="' + L('Що сталося?') + '"></textarea>' +
      '<button class="mini" id="supGo">' + L('Надіслати') + '</button></div>';
  document.body.appendChild(d);
  el('supX').onclick = supClose;
  /* Escape закрывает — привычка любого окна поверх страницы. */
  document.addEventListener('keydown', function(e){
    if (e.key === 'Escape' && supOn()) supClose();
  });
  el('supGo').onclick = supSend;
  el('supT').oninput = function(){
    this.style.height = 'auto';
    this.style.height = Math.min(this.scrollHeight, 120) + 'px';
  };
  /* Enter отправляет, Shift+Enter переносит строку — как в самой
     скриньке и как во всех мессенджерах, из которых сюда приходят. */
  el('supT').onkeydown = function(e){
    if (e.key === 'Enter' && !e.shiftKey){ e.preventDefault(); supSend() }
  };
  return d;
}

function supOpen(){
  supBox().classList.add('on');
  if (el('supBtn')) el('supBtn').classList.add('off');
  supPaint();
  if (!SUP) api('/support')
    .then(function(d){ SUP = d || { ready:false }; supPaint(); supTick() })
    .catch(function(){ SUP = { ready:false }; supPaint() });
  else supTick();
  if (SUP_MSGS.length) supSeen(SUP_MSGS[SUP_MSGS.length - 1].cursor || '');
  supBell();
  setTimeout(function(){ if (el('supT')) el('supT').focus() }, 60);
}

function supClose(){
  if (el('sup')) el('sup').classList.remove('on');
  if (el('supBtn') && TOKEN) el('supBtn').classList.remove('off');
  if (SUP_MSGS.length) supSeen(SUP_MSGS[SUP_MSGS.length - 1].cursor || '');
  supBell();
  supTick();
}

function supToggle(){ if (supOn()) supClose(); else supOpen() }

/* Опрос. Пока окно открыто — каждые четыре секунды: человек ждёт
   ответа и смотрит в него. Закрытое окно спрашивает раз в полминуты,
   и только чтобы поставить точку на кнопке. */
function supTick(){
  if (SUP_T) clearTimeout(SUP_T);
  if (!SUP || !SUP.ready) return;
  supFetch();
  SUP_T = setTimeout(supTick, supOn() ? 4000 : 30000);
}

function supFetch(){
  if (!SUP || !SUP.ready) return Promise.resolve();
  var u = '/chat/' + encodeURIComponent(SUP.key) + '/messages?visitorId=' +
    encodeURIComponent(SUP.visitorId) + (SUP_AT ? '&after=' + encodeURIComponent(SUP_AT) : '');
  return fetch(u).then(function(r){ return r.json() }).then(function(d){
    var list = (d && d.messages) || [];
    if (!list.length) return;
    SUP_MSGS = SUP_MSGS.concat(list);
    SUP_AT = list[list.length - 1].cursor || SUP_AT;
    /* Своё сообщение вернулось из скриньки — убираем его копию,
       нарисованную сразу после отправки, иначе оно стоит дважды. */
    SUP_PEND = SUP_PEND.filter(function(p){
      return !list.some(function(m){ return m.mine && m.text === p.text });
    });
    if (supOn()) supSeen(SUP_MSGS[SUP_MSGS.length - 1].cursor || '');
    supPaint();
    supBell();
  }).catch(function(){});
}

/* Точка на кнопке: пришёл ответ, которого человек не видел. */
function supBell(){
  var b = el('supBtn');
  if (!b) return;
  var last = SUP_MSGS.length ? SUP_MSGS[SUP_MSGS.length - 1] : null;
  var fresh = Boolean(last && !last.mine && (last.cursor || '') !== supSeen());
  var dot = b.querySelector('.cnt');
  if (fresh && !dot){
    b.insertAdjacentHTML('beforeend', '<span class="cnt">1</span>');
  } else if (!fresh && dot){
    dot.remove();
  }
}

function supPaint(){
  var box = el('supList');
  if (!box) return;
  if (SUP && SUP.ready === false){
    box.innerHTML = '<div class="empty"><div class="ttl">' + L('Чат поки недоступний') + '</div>' +
      L('Напишіть нам на support@rozmovio.com — відповімо так само швидко.') + '</div>';
    if (el('supGo')) el('supGo').disabled = true;
    if (el('supT')) el('supT').disabled = true;
    return;
  }
  var all = SUP_MSGS.concat(SUP_PEND);
  if (!all.length){
    box.innerHTML = '<div class="empty"><div class="ttl">' + L('Питання, побажання, поломка') + '</div>' +
      L('Напишіть — тут відповідають люди, які цей сервіс і зробили.') + '</div>';
    return;
  }
  /* Прокрутку держим у низа, только если человек и так стоял внизу:
     иначе новый ответ выдёргивал бы его из середины переписки,
     которую он в этот момент перечитывает. */
  var down = box.scrollTop + box.clientHeight >= box.scrollHeight - 40;
  box.innerHTML = all.map(function(m){
    return '<div class="sm ' + (m.mine ? 'mine' : 'them') + '">' + esc(m.text) +
      '<span class="t">' + (m.at ? esc(fmtTime(m.at)) : L('надсилаю...')) + '</span></div>';
  }).join('');
  if (down) box.scrollTop = box.scrollHeight;
}

function supSend(){
  var ta = el('supT');
  if (!ta || !SUP || !SUP.ready) return;
  var text = ta.value.trim();
  if (!text) return;
  var btn = el('supGo');
  busy(btn, true);
  /* Сообщение показываем сразу, не дожидаясь, пока оно пройдёт
     скриньку: между нажатием и появлением проходит секунда-другая, и
     пустое окно в этот момент читается как «не отправилось». */
  SUP_PEND.push({ mine:true, text:text, at:null });
  ta.value = '';
  ta.style.height = 'auto';
  supPaint();
  fetch('/chat/' + encodeURIComponent(SUP.key) + '/messages', {
    method:'POST', headers:{ 'content-type':'application/json' },
    body: JSON.stringify({ visitorId: SUP.visitorId, text: text, name: SUP.name, page: 'app' })
  }).then(function(r){
    busy(btn, false);
    if (!r.ok) throw new Error(String(r.status));
    setTimeout(supFetch, 900);
  }).catch(function(){
    busy(btn, false);
    SUP_PEND = SUP_PEND.filter(function(p){ return p.text !== text });
    ta.value = text;
    supPaint();
    toast(L('Не вдалося надіслати. Спробуйте ще раз'));
  });
}

/** Переход уже задан ссылкой — память раздела в этот раз не спрашиваем. */
var NAVED = false;

function start(){
  applyLang();
  wireTips();
  el('cardVeil').onclick = function(){ cardDrawer(false) };
  el('cardX').onclick = function(){ cardDrawer(false) };
  el('gate').style.display = 'none';
  el('app').style.display = 'grid';
  el('supBtn').classList.remove('off');
  fitHeight();
  paintIcons();
  paintBell();
  paintThemeBtn();
  if (!waitTimer) waitTimer = setInterval(tickWaits, 1000);

  // Справочники грузим один раз при входе: без них список нельзя
  // отфильтровать по каналу, а кнопку «взять себе» — показать.
  api('/me').then(function(d){
    ME = d;
    ROLE = (d && d.user && d.user.role) || 'agent';
    applyRole();
    /* Про закрытый доступ узнаём здесь, а не из первого отказа на
       рабочей ручке: /me отвечает всегда, и стена встаёт сразу при
       входе, а не после того, как человек обновит страницу. */
    if (d && d.access && d.access.blocked)
      payWall({ why: d.access.blocked, paidUntil: d.access.paidUntil });
    // Возвращаемся в свой раздел после того, как роль известна: иначе
    // оператор успел бы увидеть чужую страницу и мигание.
    if (!NAVED) restoreView();
  }).catch(function(){});
  /* Поддержку спрашиваем сразу, но тихо: ответ нужен не для окна, а
     для точки на кнопке — человек должен увидеть, что ему ответили,
     не открывая переписку. */
  api('/support').then(function(d){ SUP = d || { ready:false }; supTick() }).catch(function(){});
  api('/channels').then(function(d){ CHANNELS = d.channels || []; fillChannelFilter() }).catch(function(){});
  loadTags();
  loadStatuses();
  api('/teammates').then(function(d){ MATES = d.users || []; paintFilters() }).catch(function(){});
  api('/quick-replies').then(function(d){
    QR = d.quickReplies || [];
    QRF = d.folders || [];
  }).catch(function(){});
  api('/settings/ai').then(function(d){
    AI.ready = Boolean(d && d.connected && d.mode !== 'off');
    if (AI.ready && current) renderComposer(true);
  }).catch(function(){});
  smsLoad();
  callRecLoad();
  sttLoad();
  npLoad();

  refresh();
  /*
   * Хвост ссылки важнее памяти: по нему пришли из оповещения или
   * вернулись от чужого сервиса, и это осознанный переход, а не
   * «где я был вчера».
   */
  NAVED = readMetaHash() || NAVED;
  readPipedriveHash();
  NAVED = readNotifyHash() || NAVED;
  // Три секунды — компромисс: живо ощущается и не создаёт заметной
  // нагрузки. Позже сюда встанут вебсокеты, и опрос уйдёт.
  timer = setInterval(refresh, 3000);
  /* Звонки спрашиваем чаще и отдельно: три секунды для списка чатов
     незаметны, а для звонящего телефона — это лишний гудок. Запрос
     уходит только когда хотя бы на одном номере звонки включены. */
  setInterval(pollCalls, 2000);
  setTimeout(pollCalls, 1200);
  api('/calls/caps').then(function(d){ CALL.tg = Boolean(d && d.telegram); callNav(); if (current) renderHead() })
    .catch(function(){});
  // Были ли звонки раньше: от этого зависит, показывать ли раздел.
  api('/calls/history?limit=1').then(function(d){ CALLS.has = Boolean(d && d.calls && d.calls.length); callNav() })
    .catch(function(){});
}

/**
 * Перерисовать интерфейс целиком.
 *
 * Нужна после смены языка: каркас переводится по месту, а всё
 * остальное собрано строками и меняется только при новой сборке.
 */
function redrawAll(){
  applyLang();
  fillChannelFilter();
  renderList();
  renderCounts();
  if (current){ renderHead(); lastThread = null; loadThread(); renderComposer(true) }
  var view = el('app').dataset.view;
  if (VIEWS[view]) VIEWS[view]();
}

function logout(){
  clearInterval(timer);
  /* Переписка с поддержкой — личная. На общем компьютере следующий
     вошедший не должен увидеть чужие вопросы. */
  if (SUP_T) clearTimeout(SUP_T);
  SUP = null; SUP_MSGS = []; SUP_PEND = []; SUP_AT = null; SUP_T = null;
  if (el('sup')) el('sup').remove();
  el('supBtn').classList.add('off');
  api('/auth/session', { method:'DELETE' }).catch(function(){});
  TOKEN = ''; current = null; convs = [];
  tokenWrite('');
  el('app').style.display = 'none';
  el('gate').style.display = 'flex';
  gateStep('stepEmail');
}

/* ── Обработчики ─────────────────────────────────────────────────── */

Array.prototype.forEach.call(document.querySelectorAll('#rail [data-view]'), function(b){
  // Переход по рейлу — это «покажи раздел», а не «верни, где я был»:
  // открытая CRM сбрасывается, иначе «Інтеграції» ведут не на список.
  b.onclick = function(){ CRM_OPEN = null; setView(b.dataset.view) };
});
el('logo').onclick = function(){ setView('chats') };

/*
 * Выдвижной рейл на телефоне.
 *
 * Класс висит на кабинете, а не на самом рейле: затемнение лежит
 * рядом с ним и обязано появляться тем же движением. Разбери их — и
 * закрытие пришлось бы делать в двух местах, а промах между ними
 * оставлял бы экран затемнённым без меню.
 *
 * На широком экране класс ничего не значит: там рейл — обычная
 * колонка сетки, и правила выезда стоят внутри медиазапроса.
 */
function railOpen(){ el('app').classList.add('rail-open') }
function railClose(){ el('app').classList.remove('rail-open') }
function railToggle(){ el('app').classList.toggle('rail-open') }

el('burgList').onclick = railToggle;
el('railVeil').onclick = railClose;

/*
 * Открыть меню движением от левого края.
 *
 * Привычка телефона: разделы в любом приложении выезжают пальцем от
 * края, а не только по кнопке. Кнопка остаётся — движением и кнопкой
 * пользуются разные люди.
 *
 * Начало засчитывается только в двадцати четырёх точках от края.
 * Шире — и движение отбирало бы горизонтальную прокрутку у строки
 * действий в шапке и у срезов списка, которые там же ездят вбок.
 * Закрывается обратным движением по уже открытому меню.
 *
 * Жест читается один раз, на конце: следить за пальцем всю дорогу
 * значило бы считать на каждом кадре прокрутки ленты.
 */
(function(){
  var EDGE = 24;      // откуда движение считается «от края»
  var FAR = 56;       // сколько надо пройти, чтобы это был жест
  var SLOPE = 1.2;    // вбок должно быть заметно больше, чем вверх-вниз
  var x0 = 0, y0 = 0, live = false;

  document.addEventListener('touchstart', function(e){
    if (window.innerWidth > 820 || e.touches.length !== 1) { live = false; return }
    var t = e.touches[0];
    x0 = t.clientX; y0 = t.clientY;
    var open = el('app').classList.contains('rail-open');
    // Открытое меню закрывают откуда угодно по нему; закрытое
    // открывают только от самого края.
    live = open || x0 <= EDGE;
  }, { passive: true });

  document.addEventListener('touchend', function(e){
    if (!live) return;
    live = false;
    var t = e.changedTouches && e.changedTouches[0];
    if (!t) return;
    var dx = t.clientX - x0, dy = Math.abs(t.clientY - y0);
    if (Math.abs(dx) < FAR || Math.abs(dx) < dy * SLOPE) return;
    if (dx > 0 && x0 <= EDGE) railOpen();
    else if (dx < 0) railClose();
  }, { passive: true });
})();

/* Список «Ще» в шапке переписки. Закрытие живёт здесь, а не рядом с
   самой шапкой: шапка перерисовывается при каждом обновлении, а
   слушатель документа должен остаться один на всё время. */
function moreClose(){ var h = el('thead'); if (h) h.classList.remove('more-on') }
document.addEventListener('click', function(e){
  if (e.target && e.target.closest && e.target.closest('#thead')) return;
  moreClose();
});
document.addEventListener('keydown', function(e){
  if (e.key !== 'Escape') return;
  railClose();
  moreClose();
});
el('supBtn').onclick = supToggle;

/* Переключатель страниц настроек. Слушаем раздел целиком, а не кнопки:
   страницы перерисовываются, и привязка к кнопкам терялась бы вместе
   с ними. */
el('page').addEventListener('click', function(e){
  var b = e.target && e.target.closest ? e.target.closest('[data-set]') : null;
  if (b) setView(b.dataset.set);
  // Кнопка разделов рисуется вместе с заголовком страницы и живёт
  // ровно до следующей перерисовки — поэтому слушаем раздел, а не её.
  if (e.target && e.target.closest && e.target.closest('[data-burg]')) railToggle();
});

/*
 * Срез диалогов.
 *
 * Это не пятый фильтр, а один переключатель поверх двух полей: статуса
 * и ответственного. «Мої» и «Вільні» и раньше были в фильтре
 * ответственных — но именно эти два среза человек переключает весь
 * день, а остальных людей выбирает раз в неделю, и лежать они должны
 * не рядом.
 *
 * Выбранный срез не хранится отдельно, а выводится из фильтров: иначе
 * выбор человека в фильтре ответственных оставлял бы подсвеченным
 * «Мої», показывая чужие диалоги.
 */
function segNow(){
  if (F.status === 'closed') return 'closed';
  if (F.status !== 'open') return '';
  if (!F.assignee.length) return 'open';
  if (F.assignee.length === 1 && F.assignee[0] === 'me') return 'mine';
  if (F.assignee.length === 1 && F.assignee[0] === 'none') return 'free';
  return '';
}

function paintSeg(){
  var now = segNow();
  var box = document.querySelector('.seg');
  if (!box) return;
  // Пока ищут, ни один срез не выбран: поиск идёт по всем диалогам.
  box.classList.toggle('q', !!F.q);
  Array.prototype.forEach.call(box.querySelectorAll('[data-seg]'), function(b){
    var on = b.dataset.seg === now;
    b.classList.toggle('on', on);
    b.setAttribute('aria-selected', on ? 'true' : 'false');
  });
}

Array.prototype.forEach.call(document.querySelectorAll('[data-seg]'), function(b){
  b.onclick = function(){
    var k = b.dataset.seg;
    F.status = k === 'closed' ? 'closed' : 'open';
    F.assignee = k === 'mine' ? ['me'] : k === 'free' ? ['none'] : [];
    paintSeg();
    paintFilters();
    lastList = null;
    refresh();
  };
});

/* Панель фильтров. Раскрыта, пока в ней что-то выбрано: свёрнутый
   фильтр со значением — это срез, о котором человек не знает. */
function paintFilterBox(){
  var box = el('filters'), set = F.channelId.length + F.tag.length + F.statusId.length + (F.unread ? 1 : 0);
  // Ответственный входит в срез: «Мої» не должно раскрывать панель.
  if (!segNow()) set += F.assignee.length;
  var open = box.classList.contains('on');
  box.classList.toggle('on', open || set > 0);
  el('fToggle').classList.toggle('on', set > 0);
}

el('newConv').onclick = startOpen;

el('fToggle').onclick = function(){
  el('filters').classList.toggle('on');
  paintFilterBox();
};

/* ⌘K — в поиск с любого места кабинета. Подпись на клавише своя для
   Mac и для всех остальных: ⌘ на Windows не нажимается. */
var MAC = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent || '');
el('kQ').textContent = MAC ? '\u2318K' : 'Ctrl K';

document.addEventListener('keydown', function(e){
  if ((e.metaKey || e.ctrlKey) && !e.altKey && (e.key === 'k' || e.key === 'K')) {
    e.preventDefault();
    // Поиск живёт в чатах: из отчётов нажатие сперва возвращает туда,
    // иначе курсор встаёт в поле, которого на экране нет.
    if (el('app').dataset.view !== 'chats') setView('chats');
    var q = el('fQ');
    q.focus();
    q.select();
  }
});

/* Escape очищает поиск и возвращает список: выйти из выдачи нечем,
   если поле пустеет только пробелами. */
el('fQ').addEventListener('keydown', function(e){
  if (e.key !== 'Escape') return;
  if (el('fQ').value) { el('fQ').value = ''; el('fQ').dispatchEvent(new Event('input')) }
  else el('fQ').blur();
});

paintSeg();
paintFilters();
paintFilterBox();

// Поиск с задержкой: без неё каждый набранный символ уходил бы
// отдельным запросом к базе.
var qTimer = null;
el('fQ').oninput = function(){
  var v = this.value;
  clearTimeout(qTimer);
  qTimer = setTimeout(function(){ F.q = v; paintSeg(); lastList = null; refresh() }, 350);
};

el('cardBtn').onclick = function(){ el('app').classList.toggle('no-card') };
el('qToggle').onclick = function(){
  QUEUE = !QUEUE;
  try { localStorage.setItem('rz.queue', QUEUE ? '1' : '0') } catch(e){}
  paintQueue();
  toast(L(QUEUE ? 'Черга: спершу ті, хто чекає найдовше' : 'Стрічка: спершу найсвіжіші'));
  lastList = null;
  refresh();
};
paintQueue();
el('out').onclick = logout;
el('themeTitle').onclick = function(){ themeCycle(); paintThemeBtn() };

/* ── Колокольчик: звук и уведомления ─────────────────────────────
   Одна кнопка на два переключателя. Первое нажатие включает звук,
   второе — запрашивает разрешение на уведомления, третье выключает всё.
   Разрешение спрашивается по нажатию, а не при загрузке: браузеры
   отклоняют запрос без действия человека, а сам вопрос при входе
   выглядит навязчиво. */
el('bell').onclick = function(){
  if (!PREFS.sound && !PREFS.push){
    PREFS.sound = true;
    // Заодно будим звук: разрешение на воспроизведение даётся
    // браузером только внутри обработчика нажатия.
    beep();
    savePrefs();
    return;
  }
  if (PREFS.sound && !PREFS.push){
    if ('Notification' in window && Notification.permission !== 'denied'){
      Notification.requestPermission().then(function(p){
        PREFS.push = p === 'granted';
        savePrefs();
        if (!PREFS.push) alertLine(L('Браузер не дозволив сповіщення'));
      });
      return;
    }
  }
  PREFS.sound = false; PREFS.push = false; savePrefs();
};

/* ── Вход ────────────────────────────────────────────────────────── */

var pendingEmail = '';

function gateStep(name){
  ['stepEmail','stepSignup','stepPass','stepCode','stepWs','stepToken'].forEach(function(id){
    el(id).style.display = id === name ? 'block' : 'none';
  });
}

function enterWith(token){
  TOKEN = token;
  tokenWrite(TOKEN);
  start();
  sessionKeep();
}

/**
 * Попросить сервер запомнить вход в cookie. Без неё новая вкладка
 * видела форму входа у уже вошедшего человека: localStorage мог быть
 * пуст, а вход сделан в соседней вкладке или внутри рамки Zoho.
 */
function sessionKeep(){
  api('/auth/session', { method:'POST' }).catch(function(){});
}

el('ask').onclick = function(){
  var email = el('email').value.trim();
  el('gateErr').textContent = '';
  if (!email || email.indexOf('@') < 1){
    el('gateErr').textContent = L('Введіть пошту');
    return;
  }
  busy(el('ask'), true);
  api('/auth/request', { method:'POST', body:{ email: email } })
    .then(function(){
      pendingEmail = email;
      el('sentTo').textContent = email;
      gateStep('stepCode');
      el('code').focus();
    })
    .catch(function(e){
      var p = e.payload || {};
      el('gateErr').textContent =
        p.error === 'too_many_requests' ? p.detail
        : p.error === 'mail_failed' ? p.detail
        : L('Не вдалося надіслати код');
    })
    .then(function(){ busy(el('ask'), false) });
};

el('toSignup').onclick = function(){
  el('suEmail').value = el('email').value.trim();
  gateStep('stepSignup');
  el('suCompany').focus();
};
el('suBack').onclick = function(){ gateStep('stepEmail') };

/**
 * Регистрация.
 *
 * Отправляет тот же код на почту, но с названием компании: тенант
 * создаётся на сервере только после ввода кода. До этого момента в базе
 * не появляется ничего — иначе перебором адресов её засорили бы пустыми
 * организациями.
 */
el('suGo').onclick = function(){
  var company = el('suCompany').value.trim();
  var email = el('suEmail').value.trim();
  el('suErr').textContent = '';
  if (company.length < 2){ el('suErr').textContent = L('Напишіть назву компанії'); return }
  if (!email || email.indexOf('@') < 1){ el('suErr').textContent = L('Введіть робочу пошту'); return }

  busy(el('suGo'), true);
  api('/auth/request', { method:'POST', body:{ email: email, company: company } })
    .then(function(){
      pendingEmail = email;
      el('sentTo').textContent = email;
      gateStep('stepCode');
      el('code').focus();
    })
    .catch(function(e){
      var p = e.payload || {};
      el('suErr').textContent = p.detail || L('Не вдалося надіслати код');
    })
    .then(function(){ busy(el('suGo'), false) });
};

function submitCode(tenantId){
  var code = el('code').value.trim();
  el('codeErr').textContent = '';
  if (code.length !== 6){ el('codeErr').textContent = L('Код із шести цифр'); return }

  busy(el('verify'), true);
  var body = { email: pendingEmail, code: code };
  if (tenantId) body.tenantId = tenantId;

  api('/auth/verify', { method:'POST', body: body })
    .then(function(r){
      // 300 приходит, когда почта заведена в нескольких организациях:
      // выбрать за человека нельзя, он попадёт не туда и не поймёт почему.
      if (r.needsWorkspace){
        showWorkspaces(r.needsWorkspace, function(id){ gateStep('stepCode'); submitCode(id) });
        return;
      }
      if (r.token) {
        enterWith(r.token);
        // Первый вход в только что созданную компанию: сразу ведём туда,
        // где всё начинается, иначе человек видит пустой список чатов
        // и не понимает, что делать дальше.
        if (r.created) {
          setView('channels');
          toast(L('Компанію створено. Підключіть перший канал — це десять хвилин.'));
        }
      }
    })
    .catch(function(e){
      var p = e.payload || {};
      el('codeErr').textContent =
        p.error === 'wrong_code'
          ? L('Невірний код') + (p.attemptsLeft > 0 ? L(', залишилось спроб: ') + p.attemptsLeft : '')
        : p.error === 'code_expired' ? L('Код застарів, запросіть новий')
        : p.error === 'too_many_attempts' ? L('Занадто багато спроб, запросіть новий код')
        : p.error === 'no_code' ? L('Код не запитували')
        : L('Не вдалося увійти');
    })
    .then(function(){ busy(el('verify'), false) });
}

el('verify').onclick = function(){ submitCode(null) };
/**
 * Выбор организации, когда почта заведена в нескольких.
 *
 * Выбрать за человека нельзя: он попадёт не туда и не поймёт почему.
 * Одна и та же кнопка нужна и коду, и паролю — отсюда общий вид.
 */
function showWorkspaces(list, pick){
  el('wsList').innerHTML = list.map(function(w){
    return '<button class="ghost" style="width:100%;margin-top:8px" data-ws="' +
      w.tenantId + '">' + esc(w.name) + '</button>';
  }).join('');
  gateStep('stepWs');
  Array.prototype.forEach.call(el('wsList').children, function(b){
    b.onclick = function(){ pick(b.dataset.ws) };
  });
}

/**
 * Вход паролем.
 *
 * Ответ на неверную пару один и тот же, что бы ни было не так: иначе
 * форма отвечает на вопрос, работает ли у нас такой человек.
 */
el('toPass').onclick = function(){
  gateStep('stepPass');
  el('pEmail').value = el('email').value;
  (el('pEmail').value ? el('pPass') : el('pEmail')).focus();
};
el('pBack').onclick = function(){ gateStep('stepEmail'); el('email').focus() };

function passLogin(tenantId){
  el('pErr').textContent = '';
  busy(el('pGo'), true);
  api('/auth/password', { method:'POST', body:{
    email: el('pEmail').value.trim(), password: el('pPass').value, tenantId: tenantId || undefined
  }}).then(function(d){
    if (d && d.needsWorkspace){
      busy(el('pGo'), false);
      showWorkspaces(d.needsWorkspace, passLogin);
      return;
    }
    enterWith(d.token);
  }).catch(function(e){
    var p = e.payload || {};
    el('pErr').textContent = p.error === 'too_many_attempts'
      ? L('Забагато спроб. Спробуйте за 15 хвилин або увійдіть кодом.')
      : L('Пошта або пароль не підходять');
    busy(el('pGo'), false);
  });
}

el('pGo').onclick = function(){ passLogin('') };
el('pPass').onkeydown = function(e){ if (e.key === 'Enter') passLogin('') };

el('again').onclick = function(){ gateStep('stepEmail'); el('email').focus() };
el('toToken').onclick = function(){ gateStep('stepToken') };
el('toEmail').onclick = function(){ gateStep('stepEmail') };

el('email').onkeydown = function(e){ if (e.key === 'Enter') el('ask').click() };
el('code').onkeydown = function(e){ if (e.key === 'Enter') el('verify').click() };
// Вставили код из письма целиком — входим сразу, без лишнего нажатия.
el('code').oninput = function(){
  if (this.value.replace(/[^0-9]/g, '').length === 6) el('verify').click();
};

el('enter').onclick = function(){
  var t = el('tok').value.trim();
  if (!t) return;
  el('tokErr').textContent = '';
  TOKEN = t;
  api('/conversations').then(function(){
    enterWith(t);
  }).catch(function(){
    TOKEN = '';
    el('tokErr').textContent = L('Токен не підійшов. Перевірте, що скопіювали цілком.');
  });
};
el('tok').onkeydown = function(e){ if (e.key === 'Enter') el('enter').click() };

/**
 * Запуск. Токен в хранилище страницы — быстрый путь. Если его нет,
 * спрашиваем сеанс у сервера: вход мог случиться в другой вкладке, а
 * хранилище у неё своё (или его почистили). Форму входа показываем
 * только когда и сеанса нет.
 */
applyLang();

if (TOKEN) {
  start();
  sessionKeep();
} else {
  api('/auth/session').then(function(d){
    if (!d || !d.token) return;
    TOKEN = d.token;
    tokenWrite(TOKEN);
    start();
  }).catch(function(){});
}
})();
</script>
</body>
</html>`;
