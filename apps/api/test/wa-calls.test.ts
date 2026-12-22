import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';

/**
 * Звонки WhatsApp Business: что охраняет ручки и кабинет.
 *
 * Сам звонок проверяется вживую — двумя браузерами и подставной Meta;
 * тестом этого не повторить. Здесь — то, что должно остаться верным
 * при любой правке: чужой звонок не отдать, чужой токен не увести,
 * микрофон не включить без нажатия.
 */
const API = readFileSync(new URL('../src/calls.ts', import.meta.url), 'utf8');
const MAIN = readFileSync(new URL('../src/main.ts', import.meta.url), 'utf8');
const UI = readFileSync(new URL('../src/ui.ts', import.meta.url), 'utf8');
const WORKER = readFileSync(new URL('../../workers/src/main.ts', import.meta.url), 'utf8');
const LOG = readFileSync(new URL('../../../packages/core/src/call-log.ts', import.meta.url), 'utf8');

const route = (marker: string): string => {
  const from = API.indexOf(marker);
  expect(from, marker).toBeGreaterThan(0);
  const next = API.indexOf('\n  app.', from + marker.length);
  return API.slice(from, next > 0 ? next : API.length);
};

describe('чужое не отдаём', () => {
  it('звонок принадлежит компании — проверяется до любого действия', () => {
    const own = API.slice(API.indexOf('async function ownCall'), API.indexOf('// ───', API.indexOf('async function ownCall')));
    expect(own).toContain('state.tenantId !== auth.tenantId');
    expect(own).toContain('waChannel(auth, state.channelId)');
  });

  it('принять, отклонить и положить трубку идут через эту проверку', () => {
    for (const p of ["'/calls/:id/accept'", "'/calls/:id/reject'", "'/calls/:id/hangup'"]) {
      expect(route(p), p).toContain('ownCall(auth, req.params.id)');
    }
  });

  it('канал и диалог берутся только из видимых человеку', () => {
    const ch = API.slice(API.indexOf('async function waChannel'), API.indexOf('async function waConversation'));
    const cv = API.slice(API.indexOf('async function waConversation'), API.indexOf('async function userName'));
    expect(ch).toContain("channelScope('c.id', '$2')");
    expect(cv).toContain("channelScope('c.channel_id', '$2')");
  });

  it('список звонков отсеивает каналы, которых человек не видит', () => {
    const list = route("app.get('/calls'");
    expect(list).toContain('channelScope');
    expect(list).toContain('seen.has(c.channelId)');
  });

  // Описание соединения — не секрет, но и не общее достояние: ответ
  // Meta нужен только тому, кто набрал.
  it('ответ Meta на исходящий получает только набравший', () => {
    expect(route("app.get('/calls'")).toContain("mine && c.direction === 'out'");
  });

  it('включать и выключать звонки может владелец или администратор', () => {
    const post = API.slice(API.lastIndexOf("'/settings/channels/:id/calling'"));
    expect(post).toContain("role IN ('owner','admin')");
    expect(post).toContain("reply.code(403)");
  });
});

describe('что уходит в Meta', () => {
  it('SDP от браузера проверяется до запроса', () => {
    expect(route("'/calls/:id/accept'")).toContain('looksLikeSdp(sdp)');
    expect(route("'/conversations/:id/call'")).toContain('looksLikeSdp(sdp)');
  });

  it('двое не принимают один звонок: замок ставится до запроса и снимается при отказе', () => {
    const r = route("'/calls/:id/accept'");
    expect(r.indexOf("'NX'")).toBeGreaterThan(0);
    expect(r.indexOf("'NX'")).toBeLessThan(r.indexOf("'pre_accept'"));
    expect(r.indexOf("'pre_accept'")).toBeLessThan(r.indexOf("'accept', sdp"));
    expect(r).toContain('redis.del(waCallLockKey');
  });

  it('отказ «нет разрешения» — состояние, а не сбой', () => {
    const r = route("'/conversations/:id/call'");
    expect(r).toContain('138006');
    expect(r).toContain("'no_permission'");
  });

  /* Адрес Graph API подменяется для проверки на стенде. Подмена не
     должна уметь увести токены клиентов на чужой хост, что бы ни
     вписали в переменную. */
  it('адрес Meta подменяется только на адрес этой же машины', () => {
    const at = MAIN.indexOf('CALLS_GRAPH_ROOT');
    const rule = MAIN.slice(at, MAIN.indexOf('registerCalls(app', at));
    expect(rule).toContain('127[.]0[.]0[.]1|localhost');
    expect(rule).toMatch(/\^http:/);
    expect(rule).toContain('$/');
  });

  // Токен читается в одном месте и дальше ходит только параметром
  // запроса в Meta: ни в ответ кабинету, ни в лог он попасть не может.
  it('токен канала уходит только в Meta', () => {
    const lines = API.split('\n').filter((l) => /channel[.]token\b/.test(l));
    expect(lines.length).toBeGreaterThan(5);
    for (const l of lines) expect(l, l.trim()).toContain('access_token: ');
    expect(API.match(/pageToken/g)).toHaveLength(3);
  });
});

describe('воркер', () => {
  it('звонки разбираются в ветке WhatsApp и не роняют пачку', () => {
    const at = WORKER.indexOf('for (const ev of extractWaCalls(payload))');
    expect(at).toBeGreaterThan(0);
    expect(WORKER.slice(at, at + 400)).toContain('catch (err)');
  });

  it('отметка в ленте пишется один раз, сколько бы раз Meta ни повторила вебхук', () => {
    expect(WORKER.slice(WORKER.indexOf('async function handleWaCall'))).toContain('writeCallLog(db, {');
    expect(LOG).toContain("'note', 'call'");
    expect(LOG).toContain('ON CONFLICT (tenant_id, channel_id, external_id)');
    expect(LOG).toContain('DO NOTHING');
    // Счётчик непрочитанного двигается только если отметка действительно вставлена.
    expect(LOG.indexOf('if (!rowCount) return false;')).toBeGreaterThan(LOG.indexOf('DO NOTHING'));
    expect(LOG.indexOf('unread_count = unread_count')).toBeGreaterThan(LOG.indexOf('if (!rowCount) return false;'));
  });

  // Открывает ли звонок окно переписки, Meta не говорит: не обещаем.
  it('звонок не открывает окно ответа', () => {
    const fn = LOG.slice(LOG.indexOf('export async function ensureCallConversation'), LOG.indexOf('export interface CallLogEntry'));
    expect(fn).not.toContain('computeResponseWindow');
    expect(fn).toContain('SET last_message_at');
    expect(fn).not.toMatch(/DO UPDATE[\s\S]*window_expires_at\s*=/);
  });
});

describe('кабинет', () => {
  it('микрофон включается только по нажатию', () => {
    const calls = UI.match(/callMedia\(\)/g) ?? [];
    // Определение и четыре места: «принять» и «набрать», у WhatsApp и у Telegram.
    expect(calls).toHaveLength(5);
    const outside = UI.replace(/function callAccept\(id\)\{[\s\S]*?\nfunction callReject/, '')
      .replace(/function callDial\(c\)\{[\s\S]*?\nfunction callHangup/, '');
    expect(outside.match(/callMedia\(\)/g)).toHaveLength(1);
    expect(UI).toContain('function callAccept(id){');
    expect(UI).toContain('function callDial(c){');
    const poll = UI.slice(UI.indexOf('function pollCalls(){'), UI.indexOf('function callSync(){'));
    expect(poll).not.toContain('getUserMedia');
    expect(poll).not.toContain('callMedia');
  });

  it('после звонка микрофон отпускается', () => {
    const free = UI.slice(UI.indexOf('function callFree('), UI.indexOf('function callAccept('));
    expect(free).toContain('t.stop()');
    expect(free).toContain('pc.close()');
  });

  it('до подтверждения Meta микрофон молчит', () => {
    const acc = UI.slice(UI.indexOf('function callAccept(id){'), UI.indexOf('function callReject('));
    expect(acc).toContain('callPeer(s, false)');
    expect(acc.indexOf("'/accept'")).toBeLessThan(acc.indexOf('t.enabled = true'));
  });

  it('опрос звонков идёт только когда звонки где-то включены', () => {
    const poll = UI.slice(UI.indexOf('function pollCalls(){'), UI.indexOf('function callSync(){'));
    expect(poll).toContain('!CALL.id && !callChannelOn()');
  });

  it('закрытая посреди разговора вкладка кладёт трубку', () => {
    const at = UI.indexOf("window.addEventListener('pagehide'");
    expect(at).toBeGreaterThan(0);
    expect(UI.slice(at, at + 400)).toContain('keepalive:true');
  });
});
