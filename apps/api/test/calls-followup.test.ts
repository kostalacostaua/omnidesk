import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';

/**
 * Правила, появившиеся после первых живых звонков. Каждое — ответ на
 * то, что на живом сервере оказалось не так, как на стенде.
 */
const read = (p: string) => readFileSync(new URL(p, import.meta.url), 'utf8');
const API = read('../src/calls.ts');
const UI = read('../src/ui.ts');
const INBOX = read('../src/inbox.ts');
const MAIN = read('../src/main.ts');
const NOTIFY = read('../../workers/src/notify.ts');
const MOD = read('../../sessions/src/tg-calls.ts');
const I18N = read('../src/i18n.ts');

describe('звонок — это ответ клиенту', () => {
  const answered = "o.kind = 'call' AND o.content->>'result' = 'answered'";

  // Клиент написал, с ним поговорили по телефону — он больше не «чекає».
  it('очередь не держит того, с кем уже поговорили', () => {
    const rule = INBOX.slice(INBOX.indexOf('const UNANSWERED'), INBOX.indexOf('export function registerInbox'));
    expect(rule).toContain(answered);
    expect(rule).toContain("o.kind = 'message' AND o.direction = 'out'");
  });

  it('то же правило у напоминаний о ждущих и у замера скорости ответа', () => {
    expect(NOTIFY).toContain(answered);
    expect(MAIN).toContain(answered);
    // Состоявшийся входящий звонок — не «сообщение клиента без ответа».
    expect(NOTIFY).toContain("NOT (i.kind = 'call' AND i.content->>'result' = 'answered')");
    expect(MAIN).toContain("NOT (m.kind = 'call' AND m.content->>'result' = 'answered')");
  });
});

describe('журнал звонков', () => {
  const hist = API.slice(API.indexOf("'/calls/history'"), API.indexOf("'/calls/:id/stats'"));

  it('показывает только звонки видимых человеку каналов', () => {
    expect(hist).toContain("channelScope('m.channel_id', '$1')");
    expect(hist).toContain("m.kind = 'call'");
    expect(hist).toContain('requireAuth(req)');
  });

  it('листается назад и не отдаёт больше сотни за раз', () => {
    expect(hist).toContain('m.sent_at < $2');
    expect(hist).toContain('Math.min(100');
    expect(hist).toContain('ORDER BY m.sent_at DESC');
  });

  it('пропущенный — это входящий, на который не ответили', () => {
    expect(hist).toContain("m.direction::text = 'in'");
    expect(hist).toContain("IS DISTINCT FROM 'answered'");
  });

  it('раздел в кабинете есть, а пункт меню скрыт, пока звонить нечем', () => {
    expect(UI).toContain('calls: tabCalls');
    expect(UI).toMatch(/data-view="calls"[^>]*id="railCalls"[^>]*style="display:none"/);
    expect(UI).toContain('var on = callChannelOn() || CALLS.has');
    // Строка журнала ведёт в диалог.
    expect(UI).toContain("setView('chats'); openConv(tr.dataset.conv)");
  });

  it('новые подписи переведены на оба языка', () => {
    for (const key of ['Журнал дзвінків недоступний', 'Дзвінків ще не було', 'Звук перепідключається…', 'Рівень мікрофона']) {
      expect(I18N.split("'" + key + "':").length - 1, key).toBe(2);
    }
  });
});

describe('звук звонка Telegram в браузере', () => {
  const open = UI.slice(UI.indexOf('function callAudioOpen'), UI.indexOf('function callMeter()'));

  // Причина немых звонков: кадры уходили раньше, чем сервер проверил приветствие.
  it('микрофон идёт в сокет только после ответа сервера', () => {
    expect(open).toContain('ws.rzReady = false');
    expect(open).toContain("if (typeof e.data === 'string'){ ws.rzReady = true");
    expect(open).toContain('ws.readyState === 1 && ws.rzReady');
  });

  it('оборвавшийся сокет поднимается сам, но не после отбоя', () => {
    expect(open).toContain('if (CALL.ws !== ws) return;');
    expect(open).toContain('st.wsTry < 6');
  });

  it('запись начинается с разговором и снимается до того, как закроется звук', () => {
    const live = UI.slice(UI.indexOf('function callLive'), UI.indexOf('function callClock'));
    expect(live).toContain('callRecStart();');
    const drop = UI.slice(UI.indexOf('function callDrop'), UI.indexOf('function callMute'));
    expect(drop.indexOf('callRecStop()')).toBeGreaterThan(-1);
    expect(drop.indexOf('callRecStop()')).toBeLessThan(drop.indexOf('callFree('));
    // Без включённой настройки записи нет вовсе.
    const rec = UI.slice(UI.indexOf('function callRecStart'), UI.indexOf('function callRecRemote'));
    expect(rec).toContain('if (!CALLREC.record ||');
    // Голос собеседника подключается у обоих каналов.
    const remote = UI.slice(UI.indexOf('function callRecRemote'), UI.indexOf('function callRecStop'));
    expect(remote).toContain('CALL.playNode.connect(r.dest)');
    expect(remote).toContain('createMediaStreamSource(a.srcObject).connect(r.dest)');
  });

  it('звуковой контекст заводится в самом нажатии', () => {
    const start = UI.slice(UI.indexOf('function callStart'), UI.indexOf('function callDial'));
    // У Telegram через контекст идёт разговор, у WhatsApp он нужен записи.
    expect(start).toContain("if (c.channel_type === 'telegram_user' || CALLREC.record) callCtx();");
    expect(start.indexOf('callCtx()')).toBeLessThan(start.indexOf("api('/conversations/'"));
    const acc = UI.slice(UI.indexOf('function callAccept'), UI.indexOf('function callReject'));
    expect(acc.indexOf('callCtx()')).toBeLessThan(acc.indexOf('callMedia()'));
  });

  it('съёмник шлёт тишину, когда микрофон не отдаёт звук, а не замолкает', () => {
    expect(UI).toContain('var n=c?c.length:128;');
  });
});

describe('замер звука', () => {
  const stats = API.slice(API.indexOf('const statValue'), API.indexOf('// ───────────────────────── входящий: принять'));

  it('принимается только по своему звонку и только числами и короткими строками', () => {
    expect(stats).toContain('state.tenantId !== auth.tenantId');
    expect(stats).toContain('bodyLimit: 8 * 1024');
    expect(stats).toContain('v.slice(0, 80)');
  });

  it('кабинет шлёт его в начале разговора и в конце', () => {
    expect(UI).toContain('if (!st.sent && st.ticks >= 12){ st.sent = 1; callReport(false) }');
    const drop = UI.slice(UI.indexOf('function callDrop'), UI.indexOf('function callMute'));
    expect(drop.indexOf('callReport(true)')).toBeLessThan(drop.indexOf('callFree('));
  });

  it('«микрофон молчит» — это ни звука с начала разговора, а не пауза', () => {
    expect(UI).toContain('st.ticks >= 8 && (st.muted || st.micMax < 0.0005)');
  });

  it('обе службы пишут в лог, сколько звука прошло', () => {
    expect(API).toContain("'Сокет звука звонка закрыт'");
    expect(MOD).toContain('spkFrames: c.spkFrames, micFrames: c.micFrames');
  });

  it('остановка сервера не ждёт конца разговора', () => {
    expect(API).toContain("app.addHook('preClose'");
    expect(API).toContain('client.terminate()');
  });
});
