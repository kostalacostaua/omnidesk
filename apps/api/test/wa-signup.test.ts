import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { I18N_JS } from '../src/i18n.js';
import { INBOX_HTML } from '../src/ui.js';

/**
 * WhatsApp через вход в Facebook (Embedded Signup).
 *
 * Сам вход проверить без Meta нельзя. Здесь закреплено то, что решает,
 * безопасен ли он и не сломает ли соседнее: от кого страница принимает
 * сообщение, что уходит на сервер, что сервер хранит и чем кончает.
 */

const script = (/<script>([\s\S]*)<\/script>/.exec(INBOX_HTML) ?? [])[1] ?? '';
const settings = readFileSync(new URL('../src/settings.ts', import.meta.url), 'utf8');

/* Функция вырезана из страницы и исполнена как есть: проверяется тот
   код, который уйдёт в браузер, а не его пересказ. */
const src = (/function fromFacebook\(origin\)\{[\s\S]*?\n\}/.exec(script) ?? [''])[0];
const fromFacebook = new Function(src + '; return fromFacebook;')() as (o: unknown) => boolean;

describe('от кого принимаем сообщение окна', () => {
  it('от Facebook и его поддоменов', () => {
    expect(fromFacebook('https://www.facebook.com')).toBe(true);
    expect(fromFacebook('https://facebook.com')).toBe(true);
    expect(fromFacebook('https://web.facebook.com')).toBe(true);
  });

  it('не от похожих адресов', () => {
    // Проверка «строка кончается на facebook.com» пропустила бы первые два.
    expect(fromFacebook('https://notfacebook.com')).toBe(false);
    expect(fromFacebook('https://evil-facebook.com')).toBe(false);
    expect(fromFacebook('https://facebook.com.evil.io')).toBe(false);
    expect(fromFacebook('http://www.facebook.com')).toBe(false);
    expect(fromFacebook('')).toBe(false);
    expect(fromFacebook(null)).toBe(false);
  });
});

describe('страница', () => {
  it('вход показан, только когда сервер его умеет; ручной путь остаётся', () => {
    expect(script).toContain('function canWaSignup(){ return !!(ME && ME.can && ME.can.waSignup) }');
    expect(script).toContain('<details class="wamanual"><summary>');
    expect(script).toContain('id="waTok"');
  });

  it('чужой скрипт грузится только на плитке входа, а не всему кабинету', () => {
    expect(INBOX_HTML.split('connect.facebook.net').length - 1).toBe(1);
    expect(script).toContain("if (el('waFb')) wireWaSignup();");
  });

  it('окно открывается версией, которая не трогает номер в приложении на телефоне', () => {
    expect(script).toContain("extras: { setup: {}, version: 'v4' }");
    expect(script).toContain("response_type: 'code', override_default_response_type: true");
  });

  it('подписи переведены', () => {
    for (const k of ['Увійти через Facebook', 'Підключити вручну маркером', 'В акаунті кілька номерів. Який підключити?']) {
      expect(I18N_JS.split("'" + k + "':").length - 1, k).toBe(2);
    }
  });
});

describe('сервер', () => {
  it('без конфигурации входа ручки отвечают отказом, а кабинет о входе не знает', () => {
    expect(settings).toContain('waSignup: Boolean(deps.meta?.waConfigId)');
    expect(settings.split("reply.code(503).send({ error: 'wa_signup_unavailable' })").length - 1).toBe(3);
  });

  it('код меняет на маркер без redirect_uri и секрет приложения наружу не отдаёт', () => {
    const at = settings.indexOf("'/settings/channels/whatsapp/signup', async (req, reply) => {");
    const get = settings.slice(at, at + 700);
    expect(get).toContain('return { appId: m.appId, configId: m.waConfigId, graphVersion: GRAPH_VERSION }');
    expect(get).not.toContain('appSecret');
    expect(settings).toMatch(/client_id: m\.appId,\s+client_secret: m\.appSecret,\s+code,\s+\}\);/);
  });

  it('маркер, ждущий выбора номера, лежит зашифрованным и недолго', () => {
    expect(settings).toContain("await m.redis.set(waPickKey(id), blob, 'EX', 15 * 60);");
    expect(settings).toContain('if (!kept.ids.includes(phoneNumberId)) {');
  });

  it('уже работающий номер не регистрирует заново, PIN сохраняет', () => {
    expect(settings).toContain("if (String(now.status ?? '').toUpperCase() === 'CONNECTED') return {};");
    expect(settings).toContain("pageId: phoneNumberId, pageToken: token, ...(pin ? { pin } : {}),");
  });

  it('оба пути сходятся в одной функции подключения', () => {
    expect(settings.split('connectWaNumber(').length - 1).toBe(3);
  });
});
