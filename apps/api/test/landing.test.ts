import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { LANDING_HTML, landingPage, leadSpam, widgetTag } from '../src/landing.js';

/**
 * На промо-странице стоит наш собственный чат. Ключ сайта приходит из
 * окружения, то есть его значение — это то, что кто-то однажды впишет
 * руками. Поэтому проверяется не «работает ли», а что попадает в
 * разметку публичной страницы при опечатке.
 */

describe('виджет на промо-странице', () => {
  it('настоящий ключ даёт строку подключения', () => {
    const tag = widgetTag('wc0f68b51ae39d409ab6a3d1');
    expect(tag).toContain('src="/chat.js"');
    expect(tag).toContain('data-key="wc0f68b51ae39d409ab6a3d1"');
    expect(tag).toContain('async');
  });

  it('пустая переменная означает страницу без чата, а не сломанный тег', () => {
    expect(widgetTag('')).toBe('');
    expect(widgetTag('   ')).toBe('');
  });

  it('мусор в переменной не превращается в разметку', () => {
    expect(widgetTag('wc1" onload="alert(1)')).toBe('');
    expect(widgetTag('<script>alert(1)</script>')).toBe('');
    expect(widgetTag('ключ-українською')).toBe('');
  });

  it('чужой формат ключа не принимается: это не наш канал', () => {
    expect(widgetTag('abc123')).toBe('');
    expect(widgetTag('wc12')).toBe('');
  });
});

describe('сама страница', () => {
  it('закрывает body: иначе вставлять виджет некуда', () => {
    expect(LANDING_HTML).toContain('</body>');
  });

  it('готовая страница содержит виджет, и он внутри body', () => {
    const page = landingPage('wc0f68b51ae39d409ab6a3d1');
    expect(page).toContain('data-key="wc0f68b51ae39d409ab6a3d1"');
    expect(page.indexOf('chat.js')).toBeLessThan(page.indexOf('</body>'));
  });

  it('без ключа чата нет, но страница цела', () => {
    const page = landingPage('');
    expect(page).not.toContain('chat.js');
    expect(page).toContain('</body>');
  });

  /**
   * Именно так виджет и потерялся в первый раз: страницу отдают два
   * маршрута, вставку приписали к одному, а корень на домене сайта
   * продолжал отдавать исходную разметку. Проверяется не поведение, а
   * то, что второго пути в обход сборки больше нет.
   */
  it('никто не отдаёт разметку в обход сборки', () => {
    const main = readFileSync(new URL('../src/main.ts', import.meta.url), 'utf8');
    expect(main).toContain('landingPage(');
    expect(main.includes('send(LANDING_HTML)')).toBe(false);
  });
});

/**
 * Поисковик Google умеет выполнить скрипт, а сборщики ответов ИИ —
 * GPTBot, ClaudeBot, PerplexityBot — нет: они берут ровно то, что
 * пришло в HTML. Поэтому проверяется не «есть ли перевод», а что
 * текст уже стоит в разметке до всякого скрипта.
 */
describe('страница без скриптов', () => {
  const empty = (html: string) => html.match(/data-t="[^"]+"><\//g) ?? [];

  it('исходная разметка пуста — там только места под текст', () => {
    expect(empty(LANDING_HTML).length).toBeGreaterThan(50);
  });

  it('готовая страница отдаёт текст сразу', () => {
    for (const lang of ['uk', 'en']) {
      const page = landingPage('', lang);
      expect(empty(page), lang).toEqual([]);
      // Заголовок — первое, что читает и человек, и сборщик.
      expect(/<h1 class="h1">(?:(?!<\/h1>)[\s\S])*\w/.test(page), lang).toBe(true);
    }
  });

  it('заголовок один, и он свой у каждого языка', () => {
    const uk = landingPage('', 'uk');
    const en = landingPage('', 'en');
    expect(uk.match(/<title>/g)).toHaveLength(1);
    expect(en.match(/<title>/g)).toHaveLength(1);
    expect(uk).toContain('<title>Rozmovio — усі месенджери бізнесу в одному вікні</title>');
    expect(en).toContain('<title>Rozmovio — all business messengers in one window</title>');
  });

  // Неизвестный язык — это опечатка в маршруте, а не повод отдать
  // пустую страницу: отдаём украинскую.
  it('незнакомый язык падает на украинский', () => {
    expect(landingPage('', 'de')).toBe(landingPage('', 'uk'));
  });
});

describe('адреса страницы для поиска', () => {
  it('у каждого языка свой canonical, и оба указаны друг на друга', () => {
    const uk = landingPage('', 'uk', 'https://www.rozmovio.com');
    const en = landingPage('', 'en', 'https://www.rozmovio.com');
    expect(uk).toContain('<link rel="canonical" href="https://www.rozmovio.com/">');
    expect(en).toContain('<link rel="canonical" href="https://www.rozmovio.com/en">');
    for (const page of [uk, en]) {
      expect(page).toContain('hreflang="uk" href="https://www.rozmovio.com/"');
      expect(page).toContain('hreflang="en" href="https://www.rozmovio.com/en"');
      expect(page).toContain('hreflang="x-default"');
    }
  });

  /*
   * Признак data-srv — единственное, что отличает осознанно открытый
   * /en от украинской страницы у человека с английской системой. Без
   * него скрипт переключил бы язык обратно и canonical разошёлся бы с
   * тем, что видно на экране.
   */
  it('английская страница помечена как выбранная сервером', () => {
    expect(landingPage('', 'en')).toContain('<html lang="en" data-srv="en">');
    expect(landingPage('', 'uk')).toContain('<html lang="uk">');
    expect(landingPage('', 'uk')).not.toContain('data-srv="');
  });

  it('картинка для карточки ссылки лежит на том же домене', () => {
    const page = landingPage('', 'uk', 'https://www.rozmovio.com');
    expect(page).toContain('<meta property="og:image" content="https://www.rozmovio.com/og.png">');
    expect(page).toContain('twitter:card" content="summary_large_image"');
  });

  /*
   * Тот, кто рисует карточку ссылки, читает не весь документ, а
   * первые несколько десятков килобайт. Стили на этой странице
   * занимают около 38 КБ, и один раз og:image, поставленный после
   * них, до Telegram не доехал: в HTML всё было, а ссылка приходила
   * голой. Восемь килобайт — с запасом ниже самого скупого предела,
   * какой встречается.
   */
  it('теги для карточки стоят до стилей, в первых 8 КБ', () => {
    for (const lang of ['uk', 'en']) {
      const page = landingPage('', lang, 'https://www.rozmovio.com');
      const at = (s: string) => Buffer.byteLength(page.slice(0, page.indexOf(s)));
      expect(page.indexOf('<style')).toBeGreaterThan(page.indexOf('og:image'));
      for (const tag of ['<title>', 'og:image', 'canonical', 'ld+json']) {
        expect(at(tag), `${lang}: ${tag}`).toBeLessThan(8192);
      }
    }
  });

  // Голова встаёт после этой строки. Изменись она в разметке —
  // замена молча не сработала бы, и теги уехали бы в конец.
  it('место для вставки в разметке есть ровно одно', () => {
    const at = LANDING_HTML.indexOf('<meta name="viewport"');
    expect(at).toBeGreaterThan(0);
    expect(LANDING_HTML.indexOf('<meta name="viewport"', at + 1)).toBe(-1);
  });
});

describe('факты о продукте для поисковика', () => {
  const read = (page: string) => {
    const m = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/.exec(page);
    return JSON.parse((m?.[1] ?? '[]').replace(/\\u003c/g, '<')) as Record<string, unknown>[];
  };

  it('разбирается как JSON и описывает компанию и продукт', () => {
    const data = read(landingPage('', 'uk'));
    expect(data.map((d) => d['@type'])).toEqual(['Organization', 'SoftwareApplication']);
  });

  /*
   * Цена в разметке и цена на карточке — одно и то же число. Разойдись
   * они, поисковик показал бы в выдаче цифру, которой на странице нет,
   * и это разночтение замечает не разработчик, а клиент.
   */
  it('цена совпадает с той, что стоит на странице', () => {
    const page = landingPage('', 'uk');
    const app = read(page).find((d) => d['@type'] === 'SoftwareApplication');
    const offer = app?.['offers'] as Record<string, string>;
    expect(offer.price).toBe('50');
    expect(offer.priceCurrency).toBe('USD');
    expect(page).toContain('<b class="amt">50 $</b>');
  });

  it('угловая скобка внутри данных не закрывает скрипт', () => {
    const raw = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/.exec(landingPage('', 'uk'))?.[1] ?? '';
    expect(raw.length).toBeGreaterThan(100);
    expect(raw.includes('<')).toBe(false);
  });
});

/*
 * Страница собрана из прототипа, где всё было нарисовано: кнопки без
 * адреса, каналы без оговорок. В продукте за каждым из этих мест стоит
 * что-то настоящее, и проверяется именно стык.
 */
describe('промо по прототипу', () => {
  const uk = landingPage('', 'uk');
  const en = landingPage('', 'en');

  it('заявка уходит на сервер, а не остаётся анимацией кнопки', () => {
    expect(uk).toContain('id="leadForm"');
    expect(uk).toContain('id="lMail"');
    expect(/fetch\(\s*["']\/leads["']/.test(uk)).toBe(true);
  });

  // Кабинет живёт на своём домене; мусор в адресе не попадает в ссылку.
  it('вход в кабинет ведёт в кабинет', () => {
    expect(/<a[^>]+href="\/app"/.test(uk)).toBe(true);
    const own = landingPage('', 'uk', 'https://www.rozmovio.com', 'https://app.rozmovio.com');
    expect(own).toContain('href="https://app.rozmovio.com/app"');
    expect(own).not.toContain('href="/app"');
    const junk = landingPage('', 'uk', 'https://www.rozmovio.com', 'javascript:alert(1)//"><script>');
    expect(junk).toContain('href="/app"');
    expect(junk).not.toContain('alert(1)');
  });

  // Meta одобрила WhatsApp и не одобрила комментарии: страница не
  // обещает того, чего клиент не сможет подключить.
  it('каналы названы так, как они сейчас подключаются', () => {
    expect(uk).toContain('WhatsApp Business');
    expect(uk).not.toContain('Direct і коментарі');
    expect(en).not.toContain('Direct and comments');
  });

  it('в английской версии не остаётся украинского текста на местах под перевод', () => {
    const filled = en.match(/data-t="[^"]+">[^<]*[А-Яа-яІіЇїЄєҐґ]/g) ?? [];
    expect(filled).toEqual([]);
  });

  it('обе темы заданы, и выбор темы читается до первой отрисовки', () => {
    expect(uk).toContain('data-theme-boot');
    expect(uk).toContain('[data-theme="dark"]');
  });
});


describe('заявки от роботов', () => {
  it('скрытое поле заполняет только робот', () => {
    expect(leadSpam({ email: 'olena@firma.ua', website: 'http://x' })).toBe('trap');
    expect(leadSpam({ email: 'olena@firma.ua', website: '  ' })).toBeNull();
    expect(leadSpam({ email: 'olena@firma.ua' })).toBeNull();
  });

  it('почтовая служба, с которой шли пустышки, помечается, остальные — нет', () => {
    expect(leadSpam({ email: 'Woeuwrricbhq@Mail.RU' })).toBe('domain');
    expect(leadSpam({ email: 'x@bk.ru' })).toBe('domain');
    expect(leadSpam({ email: 'x@gmail.com' })).toBeNull();
    expect(leadSpam({ email: 'x@ukr.net' })).toBeNull();
    // Домен сравнивается целиком, а не по окончанию.
    expect(leadSpam({ email: 'x@notmail.ru' })).toBeNull();
    expect(leadSpam({ email: 'mail.ru@firma.ua' })).toBeNull();
  });

  it('поле-ловушка есть в форме, скрыто и уходит вместе с заявкой', () => {
    for (const page of [landingPage('', 'uk'), landingPage('', 'en')]) {
      expect(page).toContain('id="lSite" name="website"');
      expect(page).toContain('tabindex="-1"');
      expect(page).toContain('website: $("lSite").value');
    }
  });
});
