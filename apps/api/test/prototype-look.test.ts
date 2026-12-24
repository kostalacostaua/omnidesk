import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { I18N_JS } from '../src/i18n.js';
import { INBOX_HTML } from '../src/ui.js';

/**
 * Кабинет приведён к утверждённому прототипу.
 *
 * Здесь не проверяется «красиво ли» — это смотрят глазами. Проверяется
 * устройство, на котором облик держится и которое легко сломать
 * соседней правкой: что откуда берёт цвет, где стоит время сообщения,
 * чем переключается заметка.
 */

const script = (/<script>([\s\S]*)<\/script>/.exec(INBOX_HTML) ?? [])[1] ?? '';
const css = (/<style>([\s\S]*?)<\/style>/.exec(INBOX_HTML) ?? [])[1] ?? '';
const inbox = readFileSync(new URL('../src/inbox.ts', import.meta.url), 'utf8');
const settings = readFileSync(new URL('../src/settings.ts', import.meta.url), 'utf8');

describe('аватар клиента', () => {
  it('один на список, шапку и карточку, цвет берёт у сети', () => {
    expect(script).toContain('function chAvatar(type, contactId, name, size){');
    expect(script.split('chAvatar(').length - 1).toBeGreaterThanOrEqual(4);
    expect(css).toContain('background-color:var(--c,#6A6D66)');
    expect(css).toContain('[data-ch^="telegram"],.chico[class*="telegram"]{--c:#2EA8FF}');
  });

  it('в буквы не идут кавычки и знаки', () => {
    expect(script).toContain("var junk = '«»“”„\"()[]{}.,!?#@*_+/|:;<>-';");
  });
});

describe('список', () => {
  it('сервер говорит, кто сказал последним', () => {
    expect(inbox).toContain('AS last_direction');
  });

  it('ответили и ждём клиента — плашка вместо времени, время в подсказке', () => {
    expect(script).toContain("var answered = !c.waiting_since && c.status !== 'resolved' && c.last_direction === 'out'");
    expect(script).toContain('<span class="tm ok" title="');
  });
});

describe('переписка', () => {
  it('время сообщения стоит под пузырём', () => {
    expect(script).toContain("'<div class=\"' + cls + '\">' + body + '</div>' +");
    expect(css).toContain('.mwrap>.meta{');
  });

  it('заметка включается переключателем, а не кнопкой-перевёртышем', () => {
    // Перевёртыш по второму нажатию возвращал режим ответа, и текст,
    // набранный как заметка, уходил клиенту.
    // С появлением SMS режимов стало три, правило то же: кнопка режима
    // его только включает, а выключает только «Відповідь».
    expect(script).toContain("if (!noteMode){ noteMode = true; smsMode = false; renderComposer(true) }");
    expect(script).toContain("if (noteMode || smsMode){ noteMode = false; smsMode = false; renderComposer(true) }");
  });

  it('режим SMS тоже включается, а не переворачивается', () => {
    // Второе нажатие на «SMS» не должно вернуть режим ответа: текст,
    // набранный как SMS, ушёл бы в мессенджер, и наоборот.
    const at = script.indexOf("if (el('smsBtn')) el('smsBtn').onclick = function(){");
    expect(at).toBeGreaterThan(0);
    const body = script.slice(at, at + 420);
    expect(body).toContain('if (smsMode) return;');
    expect(body).toContain('smsMode = true; noteMode = false; renderComposer(true);');
  });
});

describe('разделы', () => {
  it('плитка канала показывает, когда в нём последний раз что-то было', () => {
    expect(settings).toContain('AS last_activity_at');
    expect(script).toContain("L('активність ') + agoText(c.last_activity_at)");
  });

  it('обзор отчёта собран плитками, период стоит в шапке отдельно от фильтров', () => {
    expect(script).toContain('return rpBento(d, t) +');
    expect(script).toContain("'<div class=\"rprow\"><div class=\"tabs rptabs\">'");
  });

  it('сценарий выключается переключателем на плитке', () => {
    expect(script).toContain('class="sw" role="switch" data-sctog="');
  });

  it('новые подписи переведены', () => {
    for (const k of ['Чернетка ШІ', 'Відповідь', 'Нотатка', 'відповіли', 'активність ', 'Звернення по днях', 'Чекають просто зараз']) {
      expect(I18N_JS.split("'" + k + "':").length - 1, k).toBe(2);
    }
  });
});
