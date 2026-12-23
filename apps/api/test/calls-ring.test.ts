import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

/**
 * Звонок на телефоне и на весь экран, форма клиента во время разговора,
 * промо без «закрытого теста».
 */
const read = (p: string) => readFileSync(new URL(p, import.meta.url), 'utf8');
const UI = read('../src/ui.ts');
const API = read('../src/calls.ts');
const SW_SRC = read('../src/notify.ts');
const WORKER = read('../../workers/src/notify.ts');
const WMAIN = read('../../workers/src/main.ts');
const TG = read('../../sessions/src/tg-calls.ts');
const LANDING = read('../src/landing.ts');

/** Сценарий службы выполняется по-настоящему, с подставным браузером. */
function runPush(data: Record<string, unknown>) {
  const code = SW_SRC.slice(SW_SRC.indexOf('const SERVICE_WORKER = `') + 'const SERVICE_WORKER = `'.length);
  const script = code.slice(0, code.indexOf('`;'));
  const shown: Array<{ title: string; opts: Record<string, unknown> }> = [];
  const closed: string[] = [];
  const handlers: Record<string, (e: unknown) => void> = {};
  const self = {
    addEventListener: (name: string, fn: (e: unknown) => void) => { handlers[name] = fn; },
    registration: {
      scope: 'https://app.example/',
      showNotification: async (title: string, opts: Record<string, unknown>) => { shown.push({ title, opts }); },
      getNotifications: async (q: { tag: string }) =>
        shown.filter((n) => n.opts['tag'] === q.tag).map((n) => ({ close: () => closed.push(String(n.opts['tag'])) })),
    },
    clients: { matchAll: async () => [], openWindow: async () => null },
  };
  vm.runInNewContext(script, { self, setTimeout: (fn: () => void) => { fn(); return 0; }, Promise, Date });
  let done: Promise<unknown> = Promise.resolve();
  handlers['push']!({ data: { json: () => data }, waitUntil: (p: Promise<unknown>) => { done = p; } });
  return done.then(() => ({ shown, closed }));
}

describe('пуш о звонке', () => {
  it('вызов держится на экране и вибрирует как вызов', async () => {
    const { shown } = await runPush({ title: 'Роман · whatsapp', body: 'Вхідний дзвінок', link: '/#chat=1', call: 'ring', callId: 'c1' });
    expect(shown).toHaveLength(1);
    expect(shown[0]!.opts['requireInteraction']).toBe(true);
    expect(shown[0]!.opts['tag']).toBe('call-c1');
    expect((shown[0]!.opts['vibrate'] as number[]).length).toBeGreaterThan(5);
  });

  it('«пропущен» встаёт на место «звонит» и не звенит второй раз', async () => {
    const { shown, closed } = await runPush({ title: 'Роман', body: 'Пропущений дзвінок', call: 'missed', callId: 'c1' });
    expect(shown[0]!.opts['tag']).toBe('call-c1');
    expect(shown[0]!.opts['renotify']).toBe(false);
    expect(shown[0]!.opts['requireInteraction']).toBeUndefined();
    expect(closed).toHaveLength(0);
  });

  // Браузер требует что-то показать на каждый пуш: показываем тихо и закрываем.
  it('принятый в кабинете звонок убирает карточку вызова', async () => {
    const { shown, closed } = await runPush({ title: 'Роман', body: 'Дзвінок прийнято', call: 'end', callId: 'c1' });
    expect(shown[0]!.opts['silent']).toBe(true);
    // Беззвучная карточка с вибрацией — ошибка в браузере.
    expect('vibrate' in shown[0]!.opts).toBe(false);
    expect(closed).toEqual(['call-c1']);
  });

  it('обычное сообщение показывается как раньше', async () => {
    const { shown } = await runPush({ title: 'Клієнт', body: 'Привіт', link: '/#chat=9' });
    expect(shown[0]!.opts['tag']).toBe('/#chat=9');
    expect(shown[0]!.opts['renotify']).toBe(true);
    expect(shown[0]!.opts['requireInteraction']).toBeUndefined();
  });

  it('вызов уходит срочным и живёт секунды, а не час', () => {
    expect(WORKER).toContain("TTL: call.kind === 'ring' ? 45 : 3600");
    expect(WORKER).toContain("call.kind === 'ring' ? 'high' : 'normal'");
    // «Звонок принят» — только пушем: в Telegram и на почту о нём не пишем.
    expect(WORKER).toContain("if (callKind === 'end' && target.kind !== 'push') continue;");
  });

  it('о звонке сообщают все три места, где он рождается и кончается', () => {
    expect(WMAIN).toContain("call: 'ring',");
    expect(WMAIN).toContain("call: missed ? 'missed' : 'end',");
    expect(TG).toContain("call: 'ring', callId: c.id,");
    expect(TG).toContain("call: missed ? 'missed' : 'end', callId: c.id,");
    expect(API.split('dismiss(').length - 1).toBe(4);
  });
});

describe('входящий на весь экран', () => {
  const paint = UI.slice(UI.indexOf('function paintCalls'), UI.indexOf('function callSheetSync'));

  it('занимает экран только когда своего разговора нет, и его можно свернуть', () => {
    expect(paint).toContain('var full = !CALL.id && !CALL.min[c.id] && !fullShown;');
    expect(paint).toContain('data-cmin=');
    expect(paint).toContain('CALL.min[b.dataset.cmin] = 1');
  });

  it('принять и отклонить — те же действия, что у карточки в углу', () => {
    const full = paint.slice(paint.indexOf('class="callfull"'), paint.indexOf('return;', paint.indexOf('class="callfull"')));
    expect(full).toContain('data-cyes=');
    expect(full).toContain('data-cno=');
  });
});

describe('форма клиента во время разговора', () => {
  const sheet = UI.slice(UI.indexOf('function callSheetSync'), UI.indexOf('/* Вкладку закрыли посреди разговора') > 0
    ? UI.indexOf('window.addEventListener(\'pagehide\'') : UI.length);

  it('живёт в своём узле: перерисовка карточек набранное не стирает', () => {
    expect(UI).toContain('<div id="callCards"></div><div id="callSheet"></div>');
    expect(UI).toContain("el('callCards').innerHTML = html;");
  });

  it('ответ сервера не затирает то, что человек уже набрал', () => {
    expect(sheet).toContain("['nm', 'ph', 'em'].forEach(function(f){ if (!sh.t[f]) sh[f] = sh.o[f] });");
  });

  it('пустое поле — «не знаю», а не «сотри»', () => {
    expect(sheet).toContain("if (v && v !== (sh.o[f[0]] || '')){ body[f[1]] = v; changed = true }");
  });

  it('несохранённое сохраняется само, когда разговор закончен', () => {
    const drop = UI.slice(UI.indexOf('function callDrop'), UI.indexOf('function callMute'));
    expect(drop).toContain('if (sheet) callSheetSave(sheet, true)');
  });
});

describe('промо', () => {
  it('закрытого теста больше нет: каналы Meta помечены как работающие', () => {
    expect(LANDING).not.toMatch(/закрит(ий|ому) тест/);
    expect(LANDING).not.toContain('closed beta');
    expect(LANDING).not.toContain('"channels.3"');
    expect(LANDING).not.toContain('data-t="channels.18"');
    expect(UI).not.toContain('function metaBeta');
  });

  it('про звонки рассказано на обоих языках и без пустых подписей', () => {
    for (let i = 1; i <= 15; i += 1) {
      expect(LANDING.split(`"calls.${i}": "`).length - 1, `calls.${i}`).toBe(2);
    }
    expect(LANDING).toContain('<section class="sec wrap" id="calls">');
    // Записи разговоров нет — и промо её не обещает.
    expect(LANDING.slice(LANDING.indexOf('"calls.1"'), LANDING.indexOf('"trust.1"'))).not.toMatch(/запис розм|запис дзвінк/i);
  });
});
