/**
 * Дизайн-система Rozmovio.
 *
 * Один источник правды на весь продукт: и рабочее место оператора
 * (ui.ts), и промо-страница (landing.ts), и любая новая страница берут
 * оформление отсюда. Смысл простой: когда цвет кнопки задан в двух
 * местах, через месяц он в двух местах разный.
 *
 * Строение файла повторяет то, как оформление применяют:
 *
 *   TOKENS  — величины: цвет, отступ, радиус, тень, скорость, шрифт.
 *             Ничего не рисуют, только называют. Светлая и тёмная тема.
 *   BASE    — сброс и оформление обычных тегов: body, кнопка, поле.
 *             Работает без классов — разметка остаётся читаемой.
 *   KIT     — готовые блоки: карточки, статусы, таблицы, вкладки,
 *             пустые состояния, окна, уведомления.
 *
 * ⚠️ ВНУТРИ ЭТИХ СТРОК НЕЛЬЗЯ ИСПОЛЬЗОВАТЬ ОБРАТНЫЕ СЛЭШИ — они
 * попадают в шаблонную строку ui.ts и там съедаются компилятором.
 * За этим следит scripts/check-ui.mjs.
 *
 * Тема переключается атрибутом на корне документа:
 *
 *   нет атрибута или data-theme="auto" — как в системе
 *   data-theme="light"                 — светлая всегда
 *   data-theme="dark"                  — тёмная всегда
 *
 * Поэтому тёмный набор значений подставляется дважды: под системное
 * предпочтение (но только если человек не выбрал светлую руками)
 * и под явный выбор. Дублирование намеренное и собрано из одной
 * константы DARK, чтобы не разъехалось.
 */

/** Набор значений тёмной темы. Подставляется в два селектора. */
const DARK = `color-scheme:dark;
    --bg:#0B0C0A;--bg2:#0B0C0A;--solid:#191B17;--panel:#151613;
    --sheet:#191B17;--panel2:#20221D;--panel3:#1A1C18;
    --line:#262822;--line2:#34372F;--hover:#20221D;
    --t1:#F3F4EF;--t2:#A8ABA3;--t3:#80837B;
    --accent:#F3F4EF;--accent-h:#FFFFFF;--on-accent:#0E0F0C;--link:#6FE09A;
    --accent-soft:rgba(24,201,100,.16);--selected:#20221D;
    --ai:#A891FF;--ai-soft:rgba(124,92,255,.2);--attention:#FF7A45;
    --brand1:#18C964;--brand2:#B8F03C;--ink:#F3F4EF;--navy:#0B0C0A;
    --grad:linear-gradient(95deg,var(--brand1),var(--brand2));--on-grad:#06240F;
    --hero:color-mix(in srgb,var(--brand1) 13%,#171915);--on-hero:#F3F4EF;--on-hero2:#A8ABA3;
    --hero-edge:inset 0 0 0 1px color-mix(in srgb,var(--brand1) 30%,transparent);
    --mine:color-mix(in srgb,var(--brand1) 26%,#1B1D19);--on-mine:#F3F4EF;
    --ring:rgba(111,224,154,.45);
    --shadow:0 0 0 1px rgba(255,255,255,.05);
    --lift:0 0 0 1px rgba(255,255,255,.06);
    --lift2:0 30px 80px -20px rgba(0,0,0,.8),0 0 0 1px rgba(255,255,255,.08);
    --viz1:#3ECF8E;--viz2:#FF8A5C;--viz3:#A891FF;
    --heat0:rgba(255,255,255,.05);--heat1:#12261A;--heat2:#17402A;
    --heat3:#1C5C3A;--heat4:#1F8A50;--heat5:#18C964;
    --good:#4FD08A;--good-dot:#3ECF8E;--good-bg:rgba(62,207,142,.14);
    --warn:#F0B45A;--warn-dot:#F0A24A;--warn-bg:rgba(240,162,74,.14);
    --crit:#FF8A82;--crit-bg:rgba(255,138,130,.14);
    --note-bg:rgba(240,200,90,.1);--note-line:rgba(240,200,90,.28);
    --rail:#0B0C0A;--railT:#A2A59D;--railOn:#F3F4EF;--railOnBg:#20221D;
    --glass:#151613;--glass-line:#262822;
    --glow:rgba(0,0,0,.5);
    --edge:transparent;--edge2:transparent;
    --sheen:none;--sheen-soft:none;--mesh:none;--blur:none;`;

/**
 * Величины. Шкала отступов — шаг 4 пикселя: этого достаточно,
 * чтобы всё выстраивалось по одной сетке, и мало, чтобы спорить
 * о «на два пикселя ниже».
 */
export const TOKENS_CSS = `
  :root{color-scheme:light;
    /* Шрифт. Onest, а не системный: системный на каждой платформе
       свой, и продукт выглядит то как Mac, то как Windows, но нигде —
       собой. Моноширинный отдельно: номера, ключи и горячие клавиши
       должны стоять в колонку, а не плыть. */
    --font:"Onest",-apple-system,BlinkMacSystemFont,ui-sans-serif,
      "Segoe UI",Roboto,sans-serif;
    /* Заголовочный шрифт отдельный. Unbounded широкий и характерный:
       им набраны названия разделов и крупные числа — то, что читают
       первым. Текст им не набирают: в строке он занимает на треть
       больше места и устаёт глаз. */
    --font-display:"Unbounded","Onest",-apple-system,BlinkMacSystemFont,ui-sans-serif,
      "Segoe UI",sans-serif;
    --mono:"JetBrains Mono",ui-monospace,SFMono-Regular,Menlo,monospace;
    /* Три поверхности. Холст чуть теплее белого, на нём белые панели,
       внутри панелей серые заливки. Серый с каплей зелёного, а не
       чистый: рядом с лаймовым акцентом нейтральный серый выглядит
       грязным. */
    --bg:#F5F6F3;--bg2:#F5F6F3;--solid:#FFFFFF;--panel:#FFFFFF;
    --sheet:#FFFFFF;--panel2:#EDEEEA;--panel3:#F5F6F3;
    --line:#E6E7E2;--line2:#D8DAD3;--hover:#EDEEEA;
    --t1:#0E0F0C;--t2:#565951;--t3:#73766E;
    /* Главное действие чёрное. Цвет на кнопке ничего не сообщал, а
       занимал единственный цвет, который должен что-то значить. */
    --accent:#121310;--accent-h:#2B2D28;--on-accent:#FFFFFF;--link:#0B7A3B;
    --accent-soft:#E6F7EB;--selected:#EDEEEA;
    /* Цвета со смыслом. Лаймовый градиент — «готово» и «включено».
       Оранжевый — клиент ждёт. Фиолетовый — только ШИ. Больше нигде:
       иначе они перестают что-либо означать. */
    --ai:#6B48F2;--ai-soft:#EFEBFF;--attention:#FF7A45;
    --brand1:#18C964;--brand2:#B8F03C;--ink:#0E0F0C;--navy:#121310;
    --grad:linear-gradient(95deg,var(--brand1),var(--brand2));--on-grad:#06240F;
    /* Большая контрастная плитка и свои сообщения. В светлой теме они
       чёрные. В тёмной белая плита на пол-экрана слепила бы, поэтому
       там это глубокий оттенок акцента с тонким контуром. */
    --hero:#121310;--on-hero:#FFFFFF;--on-hero2:#9C9F98;--hero-edge:0 0 0 0 transparent;
    --mine:#121310;--on-mine:#FFFFFF;
    --ring:rgba(24,201,100,.42);
    --shadow:0 1px 2px rgba(14,15,12,.06);
    --lift:0 1px 2px rgba(14,15,12,.05),0 12px 28px -14px rgba(14,15,12,.16);
    --lift2:0 30px 80px -20px rgba(14,15,12,.35);
    --viz1:#18A957;--viz2:#FF7A45;--viz3:#7C5CFF;
    --heat0:#EDEEEA;--heat1:#DDF3E3;--heat2:#B9E9C7;
    --heat3:#86DBA2;--heat4:#4BCB7C;--heat5:#18C964;
    --good:#13794A;--good-dot:#1DBF5F;--good-bg:#E4F7EA;
    --warn:#A64B00;--warn-dot:#F08A24;--warn-bg:#FFF1E0;
    --crit:#C0271F;--crit-bg:#FDECEC;
    --note-bg:#FFF8DD;--note-line:#F3E4A8;
    /* Панель разделов светлая, как холст: тёмная колонка слева была
       самым тяжёлым пятном на экране и спорила с перепиской. */
    --rail:#F5F6F3;--railT:#6A6D66;--railOn:#0E0F0C;--railOnBg:#FFFFFF;
    --glass:#FFFFFF;--glass-line:#E6E7E2;
    --glow:rgba(14,15,12,.28);
    --edge:transparent;--edge2:transparent;
    --sheen:none;--sheen-soft:none;--mesh:none;--blur:none;
    --s1:4px;--s2:8px;--s3:12px;--s4:16px;--s5:24px;--s6:32px;--s7:48px;--s8:64px;
    /* Радиусы вложенные: радиус внутреннего элемента равен радиусу
       внешнего минус расстояние между ними. Шаг в четыре точки как раз
       и есть типичный отступ, поэтому шкала идёт через четыре. Без
       этого углы «плавают»: внутренний квадратнее внешнего. */
    /* Радиусы стали меньше и перестали расти к краям: крупное
       скругление — это про мягкость, а не про работу. */
    --r1:12px;--r2:14px;--r3:16px;--r4:20px;--r5:26px;--rf:999px;
    --fast:.06s;--quick:.13s;--calm:.24s;--slow:.42s;
    --ease:cubic-bezier(.32,.72,0,1);
    /* Пружина: то, что меняет состояние, чуть проскакивает и
       возвращается. Запасная кривая — для браузеров без linear(). */
    --spring:cubic-bezier(.34,1.5,.5,1);}
  @supports (transition-timing-function:linear(0,1)){:root{
    --spring:linear(0,.009,.035 2.1%,.141,.281 6.7%,.723 12.9%,.938 16.7%,1.017,1.077,1.121,1.149 24.3%,1.159,1.163,1.161,1.154 29.9%,1.129 32.8%,1.051 39.6%,1.017 43.1%,.991,.977 51%,.974 53.8%,.975 57.1%,.997 69.8%,1.003 76.9%,1.004 83.8%,1)}}
  @media(prefers-color-scheme:dark){:root:not([data-theme="light"]){${DARK}}}
  :root[data-theme="dark"]{${DARK}}
`;

/**
 * Обычные теги. Всё, что должно выглядеть правильно без единого класса:
 * так разметка остаётся читаемой, а новая страница получает оформление
 * бесплатно.
 */
export const BASE_CSS = `
  *{box-sizing:border-box}
  /* Трекинг отрицательный только на заголовках: у Onest широкая
     посадка, и в крупном кегле строка без поджатия рассыпается. В
     тексте он нулевой — там поджимать нечего.
     Числа моноширинные везде: столбец сумм, который «пляшет», не
     столбец. */
  body{margin:0;background:var(--bg);color:var(--t1);
    font:13.5px/1.55 var(--font);-webkit-font-smoothing:antialiased;
    -moz-osx-font-smoothing:grayscale;
    font-variant-numeric:tabular-nums;
    text-rendering:optimizeLegibility}
  /* Подложки больше нет. Цветные пятна и зерно были фоном под
     стеклом: без стекла это просто шум под текстом, который сам же
     его и мешает читать. */
  a{color:var(--link);text-decoration:none}
  a:hover{text-decoration:underline}
  code,kbd,pre{font-family:var(--mono)}
  .tnum{font-variant-numeric:tabular-nums}
  .muted{color:var(--t3)}
  .dim{color:var(--t3)}
  .err{color:var(--crit);font-size:12px;margin-top:6px}
  .ok{color:var(--good);font-size:12px;margin-top:6px}

  textarea,input,select{width:100%;background:var(--glass);color:var(--t1);
    border:1px solid var(--glass-line);border-radius:var(--r1);padding:10px 13px;
    font:inherit;font-size:13.5px;resize:none;
    -webkit-backdrop-filter:var(--blur);backdrop-filter:var(--blur);
    box-shadow:var(--sheen);
    transition:border-color var(--quick) ease,box-shadow var(--quick) ease,
      background-color var(--quick) ease}
  textarea:hover,input:hover,select:hover{border-color:var(--line2);background:var(--solid)}
  /* Кольцо вместо жирной обводки: контур толщиной в два пикселя
     визуально увеличивает поле и дёргает соседние элементы. */
  textarea:focus,input:focus,select:focus{outline:none;border-color:var(--link);
    box-shadow:0 0 0 3px var(--ring)}
  input::placeholder,textarea::placeholder{color:var(--t3)}

  /* Полосы прокрутки.

     Windows рисует их со стрелками по краям, и в поле ответа это
     выглядит как счётчик у числового поля: человек видит две
     стрелочки и не понимает, что это вообще. Поэтому полоса везде
     тонкая, без кнопок и без подложки.

     Правила идут дважды: сначала старый набор для тех сборок, где
     свойства scrollbar-* ещё не работают, потом сами свойства. Где
     работают оба — берётся второй, он и убирает стрелки. */
  ::-webkit-scrollbar{width:9px;height:9px}
  ::-webkit-scrollbar-track{background:transparent}
  ::-webkit-scrollbar-button{display:none;width:0;height:0}
  ::-webkit-scrollbar-corner{background:transparent}
  ::-webkit-scrollbar-thumb{background:var(--line2);border-radius:9px;
    border:2px solid transparent;background-clip:content-box}
  ::-webkit-scrollbar-thumb:hover{background:var(--t3);background-clip:content-box}
  *{scrollbar-width:thin;scrollbar-color:var(--line2) transparent}

  /* Кнопка должна отвечать на прикосновение. Без наведения, нажатия
     и признака ожидания интерфейс воспринимается как картинка: человек
     жмёт и не понимает, случилось что-то или нет.

     Длительности маленькие намеренно. 130 мс на цвет читается как
     отклик; всё, что дольше 200 мс, ощущается как задержка. Нажатие
     ещё короче — 60 мс, оно должно совпадать с движением пальца.

     Ни одна кнопка не переносится: подпись в две строки ломает высоту
     строки и читается как поломка вёрстки. */
  button{background:var(--accent);color:var(--on-accent);border:1px solid transparent;
    border-radius:var(--rf);padding:9px 16px;font:inherit;font-size:13px;font-weight:600;
    letter-spacing:-.008em;
    cursor:pointer;white-space:nowrap;position:relative;
    /* Ни блика, ни свечения: чёрная кнопка на светлом и так самое
       тёмное пятно на экране, подсвечивать её нечем и незачем. */
    box-shadow:none;
    transition:background-color var(--quick) ease,border-color var(--quick) ease,
      color var(--quick) ease,box-shadow var(--quick) ease,transform .45s var(--spring),
      opacity var(--quick) ease}
  button:hover{background:var(--accent-h);border-color:var(--accent-h)}
  /* Смещение на пиксель вниз — самый дешёвый способ передать нажатие:
     кнопка буквально уходит под палец. */
  button:active{transform:scale(.96);box-shadow:none}
  button:focus-visible{outline:2px solid var(--link);outline-offset:2px}
  button:disabled{opacity:.5;cursor:default;transform:none;box-shadow:none}
  button:disabled:hover{background:var(--accent);border-color:var(--accent)}

  /* Второстепенная кнопка — то же стекло, что и поверхность под ней:
     она не спорит с основной, но и не выглядит выключенной. */
  button.ghost{background:var(--glass);color:var(--t1);border-color:var(--glass-line);
    font-weight:600;
    -webkit-backdrop-filter:var(--blur);backdrop-filter:var(--blur);
    box-shadow:var(--sheen)}
  button.ghost:hover{background:var(--solid);color:var(--t1);border-color:var(--line2)}
  button.ghost:disabled:hover{background:var(--glass);border-color:var(--line2)}
  button.quiet{background:transparent;color:var(--t2);border-color:transparent;box-shadow:none}
  button.quiet:hover{background:var(--hover);color:var(--t1);border-color:transparent}
  button.danger{background:var(--crit);border-color:var(--crit);color:#fff}
  button.danger:hover{filter:brightness(1.08)}
  /* Главная кнопка — один синий, а не переливание из синего в
     фиолетовый. Градиент на кнопке действия ничего не значит: он не
     говорит ни про состояние, ни про важность, — он просто нарядный,
     и от этого страница выглядит шаблоном, а не продуктом. Фиолетовый
     в этом кабинете занят: он означает ШИ. */
  button.grad{background:var(--accent);border-color:transparent;color:var(--on-accent);
    box-shadow:none}
  button.grad:hover{background:var(--accent-h);filter:none}
  button.big{padding:14px 26px;font-size:14.5px}
  .mini{padding:7px 13px;font-size:12px}

  /* Ожидание. Кнопка не просто гаснет — она показывает, что запрос идёт.
     Подпись прячется, а не заменяется словом «Подождите»: так не прыгает
     ширина и не дёргается вся строка кнопок. */
  button.busy{color:transparent;pointer-events:none}
  button.busy::after{content:"";position:absolute;inset:0;margin:auto;width:14px;height:14px;
    border:2px solid currentColor;border-top-color:transparent;border-radius:50%;
    color:var(--on-accent);animation:spin .6s linear infinite}
  button.ghost.busy::after,button.quiet.busy::after{color:var(--t2)}
  @keyframes spin{to{transform:rotate(360deg)}}
  @media(prefers-reduced-motion:reduce){
    button,.conv,.tab,.rbtn,.icob,.tile,.card{transition:none}
    button.busy::after{animation-duration:1.8s}
  }
`;

/**
 * Готовые блоки. Их задача — чтобы новая страница собиралась из
 * существующего, а не из свежего CSS: каждый новый слой оформления
 * это ещё один способ разъехаться с остальным продуктом.
 */
export const KIT_CSS = `
  /* Стекло. Полупрозрачная подложка с размытием — основной приём
     оформления. Размытие дорогое, поэтому только на панелях, которые
     не перерисовываются каждый кадр. */
  .glass{background:var(--glass);border:1px solid var(--glass-line);
    backdrop-filter:var(--blur);-webkit-backdrop-filter:var(--blur)}

  /* Заголовки. Размеры не «на глаз», а шкала: каждая следующая
     ступень примерно в 1.25 раза больше предыдущей. */
  /* Размеры меньше, чем были у Onest: Unbounded на треть шире, и
     тот же кегль давал заголовок в шесть строк вместо трёх. */
  .h1{font-family:var(--font-display);font-size:clamp(30px,4.3vw,56px);line-height:1.06;
    letter-spacing:-.04em;font-weight:600;margin:0;text-wrap:balance}
  .h2{font-family:var(--font-display);font-size:clamp(22px,2.6vw,34px);line-height:1.12;
    letter-spacing:-.035em;font-weight:600;margin:0;text-wrap:balance}
  .h3{font-size:17px;line-height:1.3;letter-spacing:-.021em;font-weight:600;margin:0}
  .h4{font-size:14px;line-height:1.35;letter-spacing:-.014em;font-weight:600;margin:0}
  .lead{font-size:clamp(14px,1.5vw,17px);line-height:1.6;color:var(--t2);margin:0}
  /* Выделенная часть заголовка — просто синяя. Текст градиентом
     читается хуже обычного и на половине экранов выглядит грязным
     пятном, а обещает он ровно столько же, сколько цвет. */
  .grad-text{background:none;color:var(--accent)}

  /* Карточка — единица содержимого. Всё остальное складывается из неё. */
  /* Карточка — единица содержимого и главная стеклянная поверхность:
     полупрозрачный слой, размытие под ним, блик по верхней кромке.
     Где размытия нет (старый браузер), внизу файла лежит запасной
     непрозрачный вид — иначе текст читался бы поверх пятен. */
  .card{background:var(--glass);border:1px solid var(--glass-line);border-radius:var(--r4);
    padding:var(--s5);
    -webkit-backdrop-filter:var(--blur);backdrop-filter:var(--blur);
    box-shadow:var(--sheen),var(--lift)}
  .card.pad5{padding:var(--s5)}
  .card.flat{background:transparent;border-color:var(--line)}

  /* Плитка — карточка, на которую нажимают. Отличается только тем,
     что отвечает на наведение: поднимается и подсвечивает рамку. */
  .tile{background:var(--glass);border:1px solid var(--glass-line);border-radius:var(--r4);
    padding:var(--s5);text-align:left;cursor:pointer;color:inherit;
    -webkit-backdrop-filter:var(--blur);backdrop-filter:var(--blur);
    box-shadow:var(--sheen),var(--lift);
    font-weight:400;white-space:normal;
    transition:transform var(--quick) var(--ease),box-shadow var(--quick) ease,
      border-color var(--quick) ease,background-color var(--quick) ease}
  .tile:hover{border-color:var(--line2);transform:translateY(-2px);
    box-shadow:var(--sheen),var(--lift)}
  .tile:active{transform:translateY(0)}

  /* Статус. Цвет здесь несёт смысл, поэтому набор закрыт: четыре
     состояния и ничего больше. Иначе через месяц статусов девять
     и человек перестаёт их различать.
     
     Ни точки, ни подложки у спокойных состояний. Точка перед словом
     «працює» не добавляет к слову ничего — она была украшением, по
     которому чужой интерфейс узнают с первого взгляда. Подложка
     осталась там, где состояние требует действия: беда и предупреждение
     должны цеплять глаз, «всё хорошо» — нет. */
  .pill{display:inline-flex;align-items:center;gap:5px;font-size:11px;font-weight:600;
    padding:3px 0;color:var(--t3);white-space:nowrap}
  .pill.good{color:var(--good)}
  .pill.warn{background:var(--warn-bg);color:var(--warn);padding:3px 9px;
    border-radius:var(--rf)}
  .pill.crit{background:var(--crit-bg);color:var(--crit);padding:3px 9px;
    border-radius:var(--rf)}
  .chip{font-size:10px;padding:2px 6px;border-radius:var(--r1);background:var(--panel2);
    color:var(--t2);font-weight:600}
  .badge{background:var(--crit);color:#fff;border-radius:var(--rf);padding:1px 6px;
    font-size:10px;font-weight:700;font-variant-numeric:tabular-nums}

  /* Таблица. Тонкие линии только между строками: сетка из рамок
     превращает данные в шахматную доску и мешает их читать. */
  .tbl{width:100%;border-collapse:collapse;font-size:12.5px}
  .tbl th{text-align:left;font-size:11.5px;
    color:var(--t3);font-weight:700;padding:0 10px 8px;border-bottom:1px solid var(--line)}
  .tbl td{padding:10px;border-bottom:1px solid var(--line);vertical-align:middle}
  .tbl tr:last-child td{border-bottom:0}
  .tbl tbody tr{transition:background-color var(--quick) ease}
  .tbl tbody tr:hover{background:var(--hover)}

  /* Вкладки. Подчёркивание, а не кнопки: выбранный раздел должен быть
     заметен, но не соревноваться с главным действием на странице. */
  .tabs{display:flex;gap:var(--s4)}
  .tab{background:transparent;border:0;color:var(--t3);font-weight:600;font-size:12.5px;
    padding:0 0 9px;border-bottom:2px solid transparent;margin-bottom:-1px;border-radius:0;
    box-shadow:none;transition:color var(--quick) ease,border-color var(--quick) ease}
  .tab:hover{background:transparent;border-color:var(--line2);color:var(--t2)}
  .tab:active{transform:none}
  .tab.on{color:var(--t1);border-color:var(--accent)}
  .tab .n{color:var(--t3);font-weight:600;margin-left:5px;font-size:11px;
    font-variant-numeric:tabular-nums}

  /* Переключатель из двух-трёх положений: тема, язык, режим списка. */
  .seg{display:inline-flex;background:var(--panel2);border:1px solid var(--line);
    border-radius:var(--r1);padding:2px;gap:2px}
  .seg button{background:transparent;border:0;color:var(--t2);box-shadow:none;
    padding:4px 9px;font-size:11.5px;border-radius:4px}
  .seg button:hover{background:var(--hover);color:var(--t1)}
  .seg button.on{background:var(--solid);color:var(--t1);box-shadow:var(--shadow)}

  /* Предупреждение внутри карточки. Не «мелкий шрифт под договором»:
     это то, что человек обязан прочитать до действия, а не после. */
  .warnbox{background:var(--warn-bg);border-left:3px solid var(--warn);color:var(--t2);
    border-radius:0 var(--r1) var(--r1) 0;padding:9px 12px;font-size:12.5px;line-height:1.5;
    margin:10px 0}

  /* Пустое состояние. Оно всегда отвечает на два вопроса: почему тут
     ничего нет и что сделать, чтобы появилось. */
  .empty{padding:26px 20px;color:var(--t3);font-size:12.5px;text-align:center;line-height:1.6}
  .empty .ttl{color:var(--t2);font-weight:600;font-size:13px;margin-bottom:4px}

  /* Окно поверх страницы. Подложка не чёрная, а размытая: под ней
     остаётся видно, откуда человек пришёл. */
  .veil{position:fixed;inset:0;background:rgba(11,16,34,.52);backdrop-filter:blur(8px);
    -webkit-backdrop-filter:blur(8px);display:flex;align-items:center;justify-content:center;
    padding:var(--s4);z-index:90;animation:fade var(--calm) ease}
  .sheet{background:var(--sheet);border:1px solid var(--glass-line);border-radius:var(--r5);
    -webkit-backdrop-filter:var(--blur);backdrop-filter:var(--blur);
    box-shadow:var(--sheen),var(--lift2);max-width:520px;width:100%;max-height:86vh;
    overflow-y:auto;padding:var(--s5);animation:pop var(--calm) var(--ease)}
  @keyframes fade{from{opacity:0}to{opacity:1}}
  @keyframes pop{from{opacity:0;transform:translateY(12px) scale(.98)}to{opacity:1;transform:none}}
  @media(prefers-reduced-motion:reduce){.veil,.sheet{animation:none}}

  /* Всплывающее уведомление. Внизу по центру: там его видно и оно
     не перекрывает то, с чем человек работает. */
  .toast{position:fixed;left:50%;bottom:22px;transform:translate(-50%,12px);opacity:0;
    pointer-events:none;background:var(--accent);color:var(--on-accent);padding:10px 14px;
    border-radius:var(--rf);font-size:12.5px;font-weight:600;
    max-width:min(520px,calc(100% - 32px));box-shadow:0 10px 30px rgba(0,0,0,.2);z-index:95;
    transition:opacity .18s ease,transform .18s ease}
  .toast.on{opacity:1;transform:translate(-50%,0)}

  /* Заготовка на время загрузки. Лучше серой полосы ничего не
     придумали: она занимает то же место, что и будущий текст,
     и страница не прыгает. */
  .skel{background:linear-gradient(90deg,var(--panel2),var(--hover),var(--panel2));
    background-size:200% 100%;border-radius:var(--r1);animation:slide 1.4s ease infinite}
  @keyframes slide{to{background-position:-200% 0}}
  @media(prefers-reduced-motion:reduce){.skel{animation:none}}

  /* Аватар. Квадрат со скруглением, а не круг: в плотном списке
     круги съедают полезную ширину и хуже держат строку. */
  .av{width:34px;height:34px;border-radius:var(--r1);flex:none;display:flex;
    align-items:center;justify-content:center;font-weight:600;font-size:12px;color:#fff;
    overflow:hidden;background-size:cover;background-position:center}

  /* Мелочи раскладки. Их ровно столько, чтобы не писать в каждой
     странице свой flex. */
  .row{display:flex;gap:var(--s2);align-items:center}
  .row.wrap{flex-wrap:wrap}
  .col{display:flex;flex-direction:column;gap:var(--s2)}
  .grow{flex:1;min-width:0}
  .sep{height:1px;background:var(--line);border:0;margin:var(--s4) 0}
`;

/** Всё оформление подряд: токены, теги, блоки. */
/**
 * Запасной вид там, где размытия нет.
 *
 * Стекло держится на backdrop-filter. Если браузер его не умеет,
 * полупрозрачная поверхность превращается в мутное пятно поверх
 * цветной подложки — текст на таком читать нельзя. Поэтому без
 * размытия поверхности становятся обычными непрозрачными.
 */
export const GLASS_FALLBACK_CSS = `
  @supports not ((backdrop-filter:blur(2px)) or (-webkit-backdrop-filter:blur(2px))){
    .card,.tile,.sheet,button.ghost,textarea,input,select,#rail,.emobox,.tplbox{
      background:var(--solid)}
    body::before{opacity:.3}
    body::after{opacity:.25}
  }
  @media(prefers-reduced-transparency:reduce){
    .card,.tile,.sheet,button.ghost,textarea,input,select,#rail{background:var(--solid)}
    body::before{opacity:.2}
    body::after{opacity:0}
  }
`;

export const BRAND_CSS = TOKENS_CSS + BASE_CSS + KIT_CSS + GLASS_FALLBACK_CSS;

/**
 * Переключатель темы.
 *
 * Выбор хранится в localStorage, а не на сервере: это предпочтение
 * устройства, а не человека — на рабочем мониторе светлая, на ноутбуке
 * вечером тёмная. Функция вызывается до отрисовки, иначе страница
 * мигнёт светлой темой перед тем, как станет тёмной.
 *
 * По умолчанию светлая, а не системная. Системная выглядит вежливо,
 * но означает, что половина людей видит продукт впервые тёмным,
 * а оформление разрабатывалось и проверялось на светлом. Тёмная и
 * системная остаются в переключателе — третьим и вторым нажатием.
 */
export const THEME_JS = `
function themeGet(){try{return localStorage.getItem('rz.theme')||'light'}catch(e){return 'light'}}
function themeSet(v){try{localStorage.setItem('rz.theme',v)}catch(e){}themeApply(v);paintTheme()}
function themeApply(v){document.documentElement.setAttribute('data-theme',v||'auto')}
function themeCycle(){var v=themeGet();themeSet(v==='light'?'dark':v==='dark'?'auto':'light')}
function paintTheme(){
  var v=themeGet();
  var nodes=document.querySelectorAll('[data-theme-btn]');
  for(var i=0;i<nodes.length;i++){
    var n=nodes[i];
    n.classList.toggle('on',n.getAttribute('data-theme-btn')===v);
  }
  var t=document.getElementById('themeTitle');
  if(t)t.setAttribute('title',v==='auto'?'Тема: как в системе':v==='light'?'Тема: светлая':'Тема: тёмная');
}
themeApply(themeGet());
`;

/**
 * Смайлы для поля ответа.
 *
 * Один набор на рабочее место и на виджет в карточке Zoho: разные
 * наборы в двух местах одного продукта — это не выбор, а недосмотр.
 *
 * Не весь Unicode, а то, чем реально пользуются в переписке с клиентом:
 * лица и жесты, рабочие символы, товары. Полный список — девять экранов,
 * по которым никто не листает, и лишние сотни килобайт на странице.
 *
 * Частые собираются сами и живут на устройстве, как и выбор темы.
 */
export const EMOJI_JS = `
var EMO = {
  'Лица':['🙂','😊','😉','😁','😄','😅','🤗','🤝','👋','🙏','👍','👌','💪','🔥','✨','❤️','💛','🎉','😍','🥰','😂','🤔','😐','😔','😢','😮','🙈','😎'],
  'Работа':['✅','❌','⚠️','❗','❓','📌','📎','📄','📝','🗓','⏰','⏳','💬','📞','📧','🔗','🔒','⚙️','📦','🚚','🏷','💳','💰','🧾','📊','📈','🎁','🛒'],
  'Товар':['👕','👗','👟','👜','🎒','⌚','💍','📱','💻','🎧','📷','🪑','🛏','🍽','☕','🌿','🌸','🎂','🧸','🖼','🧴','🧼','🧹','🔧','🔨','🧰','🪞','🕯']
};

function emoRecent(){
  try { return JSON.parse(localStorage.getItem('rz.emo') || '[]') } catch(e){ return [] }
}
function emoUse(ch){
  var list = emoRecent().filter(function(x){ return x !== ch });
  list.unshift(ch);
  try { localStorage.setItem('rz.emo', JSON.stringify(list.slice(0, 8))) } catch(e){}
}

/** Разметка панели: часто используемые первым рядом, дальше наборы. */
function emoPanel(){
  var recent = emoRecent();
  var row = function(list){
    return list.map(function(c){
      return '<button type="button" data-e="' + c + '">' + c + '</button>';
    }).join('');
  };
  var html = recent.length
    ? '<div class="grp"><div class="gt">Часто</div><div class="gr">' + row(recent) + '</div></div>'
    : '';
  return html + Object.keys(EMO).map(function(name){
    return '<div class="grp"><div class="gt">' + name + '</div><div class="gr">' + row(EMO[name]) + '</div></div>';
  }).join('');
}

/** Вставка в позицию курсора, а не в конец: смайл ставят по месту. */
function emoInsert(ta, ch){
  if (!ta) return;
  var a = ta.selectionStart == null ? ta.value.length : ta.selectionStart;
  var b = ta.selectionEnd == null ? a : ta.selectionEnd;
  ta.value = ta.value.slice(0, a) + ch + ta.value.slice(b);
  ta.focus();
  ta.setSelectionRange(a + ch.length, a + ch.length);
  ta.style.height = 'auto';
  ta.style.height = Math.min(ta.scrollHeight, 150) + 'px';
  emoUse(ch);
}
`;

/** Оформление панели смайлов: тоже одно на оба места. */
export const EMOJI_CSS = `
  /* Высота панели считается и от окна тоже: внутри карточки Zoho
     рамка бывает ниже самой панели, и та вылезала за верхний край
     вместе с началом переписки. Теперь прокручивается внутри. */
  .emobox{border:1px solid var(--line);border-radius:7px;margin-bottom:8px;background:var(--panel);
    max-height:min(212px,40vh);overflow-y:auto;overscroll-behavior:contain;padding:4px 8px 8px}
  .emobox .gt{font-size:11px;color:var(--t3);
    font-weight:700;margin:8px 0 4px}
  .emobox .gr{display:grid;grid-template-columns:repeat(auto-fill,minmax(30px,1fr));gap:2px}
  .emobox button{background:transparent;border:0;box-shadow:none;font-size:19px;line-height:1;
    padding:4px;border-radius:6px;color:inherit;
    transition:transform .08s ease,background-color .12s ease}
  .emobox button:hover{background:var(--hover);transform:scale(1.15)}
  .emobox button:active{transform:scale(.94)}
`;
