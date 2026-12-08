import { describe, expect, it } from 'vitest';
import { zohoRecordUrl } from '../../../packages/core/src/zoho-links.js';
import { I18N_JS } from '../src/i18n.js';
import { INBOX_HTML } from '../src/ui.js';
import { ZOHO_FRAME_ANCESTORS } from '../src/widget.js';

/**
 * Кабинет веб-вкладкой в Zoho CRM.
 *
 * Вкладка — это наша страница в чужой рамке. Ломается она тихо и
 * всегда у клиента, а не у нас: браузер просто показывает пустое место.
 * Поэтому проверяется то, что это пустое место даёт: кому разрешено
 * показывать страницу и куда она пытается уйти из рамки.
 */

const script = (/<script>([\s\S]*)<\/script>/.exec(INBOX_HTML) ?? [])[1] ?? '';

/** Домены API, которые мы умеем превращать в адрес интерфейса Zoho. */
const API_DOMAINS = [
  'https://www.zohoapis.com',
  'https://www.zohoapis.eu',
  'https://www.zohoapis.in',
  'https://www.zohoapis.com.au',
  'https://www.zohoapis.jp',
  'https://www.zohoapis.com.cn',
  'https://www.zohoapis.ca',
  'https://www.zohoapis.sa',
];

/** Подходит ли адрес под запись вида https://*.zoho.eu. */
function allowed(host: string): boolean {
  return ZOHO_FRAME_ANCESTORS.split(' ')
    .filter((p) => p.startsWith('https://*.'))
    .some((p) => host.endsWith(p.slice('https://*'.length)));
}

describe('кому можно показывать кабинет в рамке', () => {
  it('каждый дата-центр Zoho, с которым мы работаем, есть в списке', () => {
    for (const api of API_DOMAINS) {
      const url = zohoRecordUrl(api, 'Contacts', '1');
      expect(url, api).not.toBeNull();
      expect(allowed(new URL(url as string).host), api).toBe(true);
    }
  });

  it('чужой домен под список не подходит', () => {
    expect(allowed('crm.zoho.eu.example.com')).toBe(false);
    expect(allowed('zoho.example.com')).toBe(false);
    expect(ZOHO_FRAME_ANCESTORS.split(' ')).not.toContain('*');
  });
});

describe('кабинет внутри рамки', () => {
  it('инструкция называет адрес, которому рамка разрешена', () => {
    expect(script).toContain("location.origin + '/app/zoho'");
    expect(script).toContain('id="wturl"');
    expect(script).toContain("el('wtcopy')");
  });

  it('на страницы входа и оплаты уходит только через leave', () => {
    // Прямой переход внутри рамки — серый прямоугольник вместо кабинета.
    expect(script).not.toMatch(/location\.href\s*=\s*r\.url/);
    expect(script).not.toMatch(/location\.href\s*=\s*d\.payUrl/);
    expect((script.match(/leave\(/g) ?? []).length).toBeGreaterThanOrEqual(5);
  });

  it('копирование не молчит, когда буфер обмена закрыт', () => {
    const at = script.indexOf('function copyText(');
    const body = script.slice(at, script.indexOf('function copyTextOld('));
    expect(at).toBeGreaterThan(0);
    expect(body).toContain('.catch(function(){ copyTextOld(text) })');
  });
});

describe('подписи вкладки переведены', () => {
  it('на английский и польский', () => {
    const keys = [
      '<li>Tab Name — <b>Rozmovio</b>, джерело (Source) — <b>Links</b>.</li>',
      '<li>У поле адреси вставте: <code id="wturl">',
      'Продовжуйте в новій вкладці, що відкрилась.',
    ];
    for (const k of keys) {
      // Ключ встречается дважды: по разу в каждом словаре.
      expect(I18N_JS.split("'" + k + "':").length - 1, k).toBe(2);
      expect(script, k).toContain("L('" + k + "')");
    }
  });
});
