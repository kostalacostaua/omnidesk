import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';

/**
 * Звонки Telegram: что охраняет их при любой правке.
 *
 * Сам звонок проверяется на стенде — настоящей библиотекой и
 * подставным Telegram; с живым Telegram его проверяет только живой
 * звонок. Здесь — правила, которые не должны тихо исчезнуть: звук
 * собеседника слышит только тот, кто принял звонок, нативная
 * библиотека не грузится без явного включения, и кабинет не
 * предлагает звонить туда, где звонить нечем.
 */
const API = readFileSync(new URL('../src/calls.ts', import.meta.url), 'utf8');
const UI = readFileSync(new URL('../src/ui.ts', import.meta.url), 'utf8');
const SESS = readFileSync(new URL('../../sessions/src/main.ts', import.meta.url), 'utf8');
const MOD = readFileSync(new URL('../../sessions/src/tg-calls.ts', import.meta.url), 'utf8');

const audio = API.slice(API.indexOf("app.server.on('upgrade'"), API.indexOf('async function remember'));

describe('сокет звука', () => {
  it('до представления ничего не передаёт и долго не ждёт', () => {
    expect(audio).toContain("ws.close(4001, 'hello timeout')");
    expect(audio).toContain("ws.close(4002, 'hello expected')");
    // Публикация звука стоит после проверки, а не до неё.
    expect(audio.indexOf("ws.close(4003, 'forbidden')")).toBeLessThan(audio.indexOf('redis.publish(tgMicChannel(callId)'));
  });

  // Голос собеседника — не для всей компании.
  it('слушает только тот, кто принял или набрал', () => {
    expect(audio).toContain('state.userId !== auth.userId');
    expect(audio).toContain('ownTgCall(auth');
  });

  it('токен приходит сообщением, а не в адресе', () => {
    expect(audio).toContain('msg.token');
    expect(audio).not.toContain('searchParams');
    expect(UI).not.toMatch(/calls\/audio\?/);
  });

  it('принимает только кадры звука и не копит отставшему', () => {
    expect(audio).toContain('buf.length % TG_FRAME_BYTES !== 0');
    expect(API).toContain('s.ws.bufferedAmount >= 128 * 1024');
    expect(API).toContain('maxPayload: 32 * 1024');
  });

  it('чужие адреса для апгрейда закрываются', () => {
    expect(audio).toContain("!== '/calls/audio') { socket.destroy(); return; }");
  });
});

describe('команды', () => {
  const own = API.slice(API.indexOf('async function ownTgCall'), API.indexOf('const tgOn'));
  it('звонок Telegram свой и в видимом канале', () => {
    expect(own).toContain("state.provider !== 'tg'");
    expect(own).toContain('state.tenantId !== auth.tenantId');
    expect(own).toContain('channelSeen(auth, state.channelId)');
  });

  it('двое не принимают один звонок', () => {
    const acc = API.slice(API.indexOf("'/calls/:id/accept'"), API.indexOf("'/calls/:id/reject'"));
    const tg = acc.slice(0, acc.indexOf('looksLikeSdp'));
    expect(tg).toContain("'NX'");
    expect(tg.indexOf("'NX'")).toBeLessThan(tg.indexOf("op: 'accept'"));
  });

  // Собеседник, известный только по номеру, ещё не имеет идентификатора
  // Telegram: позвонить ему нельзя, и обещать это не надо.
  it('звонить можно только тому, у кого есть идентификатор, и только когда служба сессий это умеет', () => {
    const out = API.slice(API.indexOf("'/conversations/:id/call'"), API.indexOf("'/conversations/:id/call-permission'"));
    expect(out).toContain('/^[0-9]+$/.test(conv.peer)');
    expect(out).toContain('await tgOn()');
  });
});

describe('служба сессий', () => {
  /* Нативная библиотека: её сбой роняет процесс вместе с сессиями
     WhatsApp. Без переменной она не должна даже загружаться. */
  it('без TG_CALLS=1 библиотека не загружается', () => {
    expect(SESS).toContain("process.env['TG_CALLS'] === '1'");
    expect(SESS).toMatch(/const tgCalls = callsSub\s*\? startTgCalls\(/);
    expect(MOD).not.toMatch(/^import .* from 'ntgcalls'/m);
    expect(MOD).toContain("createRequire(import.meta.url)('ntgcalls')");
  });

  it('не загрузилась — звонки выключены, служба работает', () => {
    const load = MOD.slice(MOD.indexOf('function loadNtg'), MOD.indexOf('// ───', MOD.indexOf('function loadNtg')));
    expect(load).toContain('catch (err)');
    expect(load).toContain('return null;');
    expect(MOD).toContain('if (!ntgMod) return null;');
  });

  it('отметка «работаем» гаснет сама, если процесс умер', () => {
    expect(MOD).toContain("deps.redis.set(TG_CALLS_ON, '1', 'EX', 90)");
  });

  it('звук идёт только во время разговора', () => {
    expect(MOD).toContain("if (c.state !== 'active' || !frames.length) return;");
    expect(MOD).toContain("if (!c.ntg || c.state !== 'active') return;");
  });

  it('остановленная сессия кладёт свои звонки', () => {
    expect(SESS).toContain('tgCalls?.detach(channelId);');
  });
});

describe('кабинет', () => {
  it('кнопка звонка в Telegram есть, только если сервер это умеет', () => {
    const on = UI.slice(UI.indexOf('function callChannelOn(channelId){'), UI.indexOf('function callChName'));
    expect(on).toContain("c.type === 'telegram_user' && CALL.tg");
    expect(UI).toContain("api('/calls/caps')");
  });

  it('после звонка сокет и звуковой поток закрываются', () => {
    const free = UI.slice(UI.indexOf('function callFree('), UI.indexOf('function callAccept('));
    expect(free).toContain('CALL.ws.close()');
    expect(free).toContain('CALL.actx.close()');
  });
});
