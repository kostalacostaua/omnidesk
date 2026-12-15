import { describe, expect, it } from 'vitest';
import { I18N_JS } from '../src/i18n.js';
import { INBOX_HTML } from '../src/ui.js';

/**
 * Выбор страниц после входа через Facebook.
 *
 * Комментарии предлагаются только тому входу, которому Meta их выдала.
 * Проверяется сам экран: галочка, нарисованная без условия, заводит
 * канал, который выглядит подключённым и молчит.
 */

const script = (/<script>([\s\S]*)<\/script>/.exec(INBOX_HTML) ?? [])[1] ?? '';
const at = script.indexOf('function showMetaPick(');
const body = script.slice(at, script.indexOf('function errLabel(', at));

describe('экран выбора страниц', () => {
  it('найден', () => {
    expect(at).toBeGreaterThan(0);
    expect(body.length).toBeGreaterThan(500);
  });

  it('читает с сервера, какие комментарии доступны', () => {
    expect(body).toContain('var cm = d.comments || {}');
  });

  it('галочки комментариев стоят под условием', () => {
    const fb = body.indexOf('data-k="messengerComments"');
    const ig = body.indexOf('data-k="instagramComments"');
    expect(fb).toBeGreaterThan(0);
    expect(ig).toBeGreaterThan(fb);
    expect(body.lastIndexOf('(cm.page', fb)).toBeGreaterThan(0);
    expect(body.slice(fb, ig)).toContain('(cm.instagram && p.instagram');
  });

  it('тому, кому комментарии не выданы, сказано почему', () => {
    const k = '<div class="hint" style="margin-top:8px">Коментарі поки недоступні: Meta ще не видала Rozmovio дозвіл на них.</div>';
    expect(body).toContain("L('" + k + "')");
    expect(I18N_JS.split("'" + k + "':").length - 1).toBe(2);
  });
});
