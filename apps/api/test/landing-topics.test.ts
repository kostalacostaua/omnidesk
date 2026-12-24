import { describe, expect, it } from 'vitest';
import { landingPage } from '../src/landing.js';
import { TOPICS, TOPIC_SLUGS, topicPage, topicPath, type TopicLang } from '../src/landing-topics.js';

const ORIGIN = 'https://www.rozmovio.com';
const LANGS: TopicLang[] = ['uk', 'en'];

describe('страницы под запросы', () => {
  for (const slug of TOPIC_SLUGS) {
    for (const lang of LANGS) {
      const page = topicPage(slug, lang, '', ORIGIN, 'https://app.rozmovio.com');
      const t = TOPICS[slug]!.t[lang];
      const where = `${slug} ${lang}`;

      it(`${where}: один заголовок, свой адрес и пара языков`, () => {
        expect(page.match(/<title>/g)).toHaveLength(1);
        expect(page).toContain(`<link rel="canonical" href="${ORIGIN}${topicPath(slug, lang)}">`);
        expect(page).toContain(`hreflang="uk" href="${ORIGIN}/${slug}"`);
        expect(page).toContain(`hreflang="en" href="${ORIGIN}/en/${slug}"`);
        expect(page.match(/<h1\b/g)).toHaveLength(1);
        expect(page).toContain(`<html lang="${lang}"`);
      });

      it(`${where}: описание помещается в сниппет`, () => {
        expect(t.desc.length).toBeLessThanOrEqual(200);
        expect(t.title.length).toBeLessThanOrEqual(80);
      });

      it(`${where}: середина своя, главной в ней не осталось`, () => {
        expect(page).not.toContain('id="deskEl"');
        expect(page).not.toContain('data-t="top.10"');
        expect(page).not.toContain('id="price"');
        for (const [h] of [...t.what.tiles, ...t.how.steps, ...t.faq.items]) {
          expect(page.split('&quot;').join('"')).toContain(h.replace(/&/g, '&amp;'));
        }
      });

      it(`${where}: форма заявки на месте, а скрипт главной — нет`, () => {
        expect(page).toContain('id="leadForm"');
        expect(page).toContain('id="thT"');
        expect(page).not.toContain('deskEl');
        expect(page).not.toContain('paintSum');
        // Скрипт должен разбираться: ошибка разбора унесла бы форму.
        const m = /<script>\n(\(function\(\)\{[\s\S]*?\}\)\(\);)\n<\/script>/.exec(page);
        expect(m).not.toBeNull();
        expect(() => new Function(m![1] as string)).not.toThrow();
      });

      it(`${where}: вопросы и ответы машиночитаемы и совпадают с текстом`, () => {
        const m = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/.exec(page);
        const data = JSON.parse(m![1] as string) as { '@type': string; mainEntity: { name: string }[] };
        expect(data['@type']).toBe('FAQPage');
        expect(data.mainEntity.map((q) => q.name)).toEqual(t.faq.items.map(([q]) => q));
      });

      it(`${where}: навигация ведёт на главную, а вход — в кабинет`, () => {
        const home = lang === 'en' ? '/en' : '/';
        expect(page).toContain(`href="${home}#channels"`);
        expect(page).toContain(`href="${home}#price"`);
        expect(page).not.toContain('href="#channels"');
        expect(page).toContain('href="https://app.rozmovio.com/app"');
        expect(page).toContain(`href="${topicPath(TOPICS[slug]!.other, lang)}"`);
      });
    }
  }

  it('главная ссылается на обе страницы на своём языке', () => {
    const uk = landingPage('', 'uk', ORIGIN);
    const en = landingPage('', 'en', ORIGIN);
    for (const slug of TOPIC_SLUGS) {
      expect(uk).toContain(`href="/${slug}"`);
      expect(en).toContain(`href="/en/${slug}"`);
    }
  });

  it('неизвестной темы нет', () => {
    expect(() => topicPage('nope', 'uk')).toThrow();
  });
});
