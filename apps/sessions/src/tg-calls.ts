import { createRequire } from 'node:module';
import { randomInt } from 'node:crypto';
import bigInt from 'big-integer';
import tg from 'telegram';
import events from 'telegram/events/index.js';
import type { Redis } from 'ioredis';
import {
  TG_CALLS_ON,
  TG_CALL_CMD,
  TG_FRAME_BYTES,
  WA_CALL_ENDED_TTL,
  ensureCallConversation,
  tgMicChannel,
  tgSpkChannel,
  patchWaCall,
  waCallResult,
  withTenant,
  writeCallLog,
  type CallRedis,
  type NotifyPayload,
  type Pool,
  type WaCallState,
} from '@omnidesk/core';

/**
 * Личные звонки Telegram у номерного канала.
 *
 * Здесь всё иначе, чем у WhatsApp Business. Там голос идёт между
 * браузером оператора и Meta, а мы только передаём описания
 * соединения. У Telegram официального пути для звонков нет вовсе:
 * звонок принимает сама сессия, то есть этот процесс. Он договаривается
 * с Telegram о ключах, держит зашифрованное соединение с собеседником
 * (это делает библиотека ntgcalls — тот же стек, что в приложениях
 * Telegram) и пересылает звук оператору кадрами через Redis; дальше
 * api отдаёт их браузеру по сокету.
 *
 * Разговор сквозным образом зашифрован между собеседником и этим
 * процессом. До оператора звук идёт по нашему каналу — по TLS, но уже
 * не под ключом Telegram. Записи разговора нет: кадры нигде не
 * сохраняются.
 *
 * Включается переменной TG_CALLS=1. Библиотека — нативный модуль, и
 * её сбой уронил бы процесс вместе с сессиями WhatsApp; поэтому без
 * переменной она даже не загружается, а всё остальное в службе
 * работает как раньше.
 *
 * Состояние звонка лежит в том же хеше Redis, что и у звонков
 * WhatsApp (поле provider = 'tg'): кабинету всё равно, чей звонок
 * показывать в карточке.
 */

const { Api } = tg;
const { Raw } = events;

/** Та часть клиента GramJS, которая здесь нужна. В тесте её играет подставной клиент. */
export interface CallClient {
  invoke(request: unknown): Promise<unknown>;
  addEventHandler(handler: (update: unknown) => void, builder: unknown): void;
  getEntity?(peer: unknown): Promise<unknown>;
}

export interface CallSession {
  client: CallClient;
  channelId: string;
  tenantId: string;
}

export interface TgCallsDeps {
  /** Обычное соединение: состояние звонков и отправка кадров. */
  redis: Redis;
  /** Отдельное соединение под подписку: команды кабинета и звук оператора. */
  sub: Redis;
  pool: Pool;
  log: (level: string, msg: string, extra?: Record<string, unknown>) => void;
  /** Как получить собеседника для звонка: пользователь с access_hash. */
  resolveUser: (session: CallSession, peerId: string) => Promise<unknown>;
  /** Запущенная сессия по каналу. */
  session: (channelId: string) => CallSession | undefined;
  /** Оповестить телефоны команды о звонке: звонит или пропущен. */
  notify?: (tenantId: string, payload: NotifyPayload, dedup: string) => Promise<unknown>;
  /** Подмена библиотеки — для теста. */
  ntgcalls?: NtgModule;
}

const FRAME_BYTES = TG_FRAME_BYTES;
const RATE = 48000;

// ───────────────────────── библиотека ─────────────────────────

interface NtgInstance {
  createP2pCall(id: bigint): Promise<void>;
  setStreamSources(id: bigint, mode: number, media: Record<string, unknown>): Promise<void>;
  initExchange(id: bigint, dh: { g: number; p: number[]; random: number[] }, gAHash?: number[]): Promise<Uint8Array>;
  exchangeKeys(id: bigint, gAOrB: number[], fingerprint: bigint): Promise<{ gAOrB: Uint8Array; keyFingerprint: bigint }>;
  connectP2p(id: bigint, servers: unknown[], versions: string[], p2pAllowed: boolean, params: string): Promise<void>;
  sendSignalingData(id: bigint, data: number[]): Promise<void>;
  sendExternalFrame(id: bigint, device: number, data: number[], frame: Record<string, unknown>): Promise<void>;
  stop(id: bigint): Promise<void>;
  onSignalingData(cb: (id: bigint, data: Uint8Array) => void): void;
  onFrames(cb: (id: bigint, mode: number, device: number, frames: Array<{ data: Uint8Array }>) => void): void;
  onConnectionChange(cb: (id: bigint, info: { state: number }) => void): void;
}

export interface NtgModule {
  NTgCalls: (new () => NtgInstance) & {
    getProtocol(): { minLayer: number; maxLayer: number; udpP2p: boolean; udpReflector: boolean; libraryVersions: string[] };
  };
  MediaSource: { EXTERNAL: number };
  StreamMode: { CAPTURE: number; PLAYBACK: number };
  StreamDevice: { MICROPHONE: number };
  ConnectionState: { CONNECTED: number; FAILED: number; TIMEOUT: number; CLOSED: number };
  setLogLevel?: (level: number) => void;
  LogLevel?: { ERROR: number };
}

/* Привязка к Node принимает байты обычным массивом чисел, а не
   Buffer, хотя в её описании типов написано иначе: проверено на
   живом модуле. Возвращает при этом Uint8Array. */
const arr = (b: Uint8Array | Buffer): number[] => Array.from(b);

function loadNtg(log: TgCallsDeps['log']): NtgModule | null {
  try {
    const mod = createRequire(import.meta.url)('ntgcalls') as NtgModule;
    if (mod.setLogLevel && mod.LogLevel) mod.setLogLevel(mod.LogLevel.ERROR);
    return mod;
  } catch (err) {
    log('error', 'Библиотека звонков Telegram не загрузилась — звонки выключены', {
      error: err instanceof Error ? err.message : String(err),
    });
    return null;
  }
}

// ───────────────────────── звонок ─────────────────────────

interface Call {
  /** Наш идентификатор: он же ключ состояния в Redis. */
  id: string;
  session: CallSession;
  direction: 'in' | 'out';
  /** Собеседник: id пользователя Telegram. */
  peer: string;
  peerName?: string;
  /** Идентификатор звонка у Telegram и его access_hash — пара, которой звонок адресуют. */
  phoneCallId?: string;
  accessHash?: string;
  /** Хеш ключа звонящего (входящий): нужен, когда оператор примет. */
  gAHash?: Buffer;
  ntg?: NtgInstance;
  /** Ключ звонка внутри библиотеки. */
  key: bigint;
  state: 'ringing' | 'dialing' | 'exchanging' | 'active' | 'ended';
  operatorId?: string;
  conversationId?: string;
  startedAt: number;
  connectedAt?: number;
  /** Сигнальные пакеты, пришедшие раньше, чем библиотека готова их принять. */
  pending: Buffer[];
  rejected?: boolean;
  /** Обмен ключами со стороны звонящего уже сделан (исходящий). */
  keysDone?: boolean;
  connecting?: boolean;
  /** Кадров по 10 мс: голос собеседника к оператору и голос оператора к собеседнику. */
  spkFrames: number;
  micFrames: number;
}

export interface TgCalls {
  /** Подключить сессию: слушать её звонки. */
  attach(session: CallSession): void;
  /** Сессия остановлена: её звонки заканчиваются. */
  detach(channelId: string): void;
  stop(): Promise<void>;
  /** Для теста: сколько звонков сейчас в памяти. */
  size(): number;
}

const long = (v: unknown): string => String(v ?? '');
const className = (v: unknown): string => String((v as { className?: string } | null)?.className ?? '');

export function startTgCalls(deps: TgCallsDeps): TgCalls | null {
  const { log } = deps;
  const ntgMod = deps.ntgcalls ?? loadNtg(log);
  if (!ntgMod) return null;
  const ntg: NtgModule = ntgMod;
  const redis = deps.redis as unknown as CallRedis;

  const calls = new Map<string, Call>();
  const byPhoneCall = new Map<string, Call>();
  const mic = new Map<string, Call>();

  const proto = ntg.NTgCalls.getProtocol();
  const protocol = () =>
    new Api.PhoneCallProtocol({
      udpP2p: proto.udpP2p,
      udpReflector: proto.udpReflector,
      minLayer: proto.minLayer,
      maxLayer: proto.maxLayer,
      libraryVersions: proto.libraryVersions,
    });

  const inputCall = (c: Call) =>
    new Api.InputPhoneCall({ id: bigInt(c.phoneCallId ?? '0'), accessHash: bigInt(c.accessHash ?? '0') });

  const patch = (c: Call, fields: WaCallState, opts: { ttl?: number; index?: boolean } = {}) =>
    patchWaCall(redis, c.id, fields, {
      ...(opts.ttl ? { ttl: opts.ttl } : {}),
      ...(opts.index ? { tenantId: c.session.tenantId } : {}),
    }).catch((err) => log('warn', 'Состояние звонка Telegram не записано', { callId: c.id, error: String(err) }));

  // Отметка «работаем» живёт минуту и обновляется, пока жив процесс:
  // упал — кнопка звонка в кабинете пропадёт сама.
  const beat = () => { void deps.redis.set(TG_CALLS_ON, '1', 'EX', 90).catch(() => undefined); };
  beat();
  const beatTimer = setInterval(beat, 30_000);
  beatTimer.unref?.();

  // ── библиотека на один звонок ──

  async function prepare(c: Call): Promise<NtgInstance> {
    const inst = new ntg.NTgCalls();
    c.ntg = inst;
    inst.onSignalingData((_id, data) => {
      void c.session.client
        .invoke(new Api.phone.SendSignalingData({ peer: inputCall(c), data: Buffer.from(data) }))
        .catch((err) => log('warn', 'Сигнальный пакет не ушёл', { callId: c.id, error: String(err) }));
    });
    inst.onFrames((_id, mode, device, frames) => {
      // Голос собеседника: «воспроизведение» его микрофона.
      if (mode !== ntg.StreamMode.PLAYBACK || device !== ntg.StreamDevice.MICROPHONE) return;
      if (c.state !== 'active' || !frames.length) return;
      const buf = frames.length === 1
        ? Buffer.from(frames[0]!.data)
        : Buffer.concat(frames.map((f) => Buffer.from(f.data)));
      c.spkFrames += Math.floor(buf.length / FRAME_BYTES);
      void deps.redis.publish(tgSpkChannel(c.id), buf).catch(() => undefined);
    });
    inst.onConnectionChange((_id, info) => {
      if (info.state === ntg.ConnectionState.CONNECTED) {
        if (c.state === 'ended' || c.connectedAt) return;
        c.connectedAt = Date.now();
        c.state = 'active';
        void patch(c, { state: 'active', acceptedAt: String(c.connectedAt) });
        log('info', 'Звонок Telegram соединён', { callId: c.id, channelId: c.session.channelId });
        return;
      }
      if (
        info.state === ntg.ConnectionState.FAILED ||
        info.state === ntg.ConnectionState.TIMEOUT ||
        info.state === ntg.ConnectionState.CLOSED
      ) {
        if (c.state !== 'ended') void hangup(c, 'connection ' + info.state);
      }
    });

    await inst.createP2pCall(c.key);
    const ext = { mediaSource: ntg.MediaSource.EXTERNAL, sampleRate: RATE, channelCount: 1, input: '', keepOpen: true };
    await inst.setStreamSources(c.key, ntg.StreamMode.CAPTURE, { microphone: ext });
    // Голос собеседника забираем кадрами: источник «воспроизведения» — его микрофон.
    await inst.setStreamSources(c.key, ntg.StreamMode.PLAYBACK, { microphone: ext });
    return inst;
  }

  async function dhConfig(c: Call): Promise<{ g: number; p: number[]; random: number[] }> {
    const res = (await c.session.client.invoke(
      new Api.messages.GetDhConfig({ version: 0, randomLength: 256 }),
    )) as { g?: number; p?: Buffer; random?: Buffer };
    if (!res.g || !res.p || !res.random) throw new Error('dh_config_missing');
    return { g: res.g, p: arr(res.p), random: arr(res.random) };
  }

  function servers(connections: unknown[]): unknown[] {
    const out: unknown[] = [];
    for (const raw of connections ?? []) {
      const s = raw as {
        id?: unknown; ip?: string; ipv6?: string; port?: number; username?: string; password?: string;
        turn?: boolean; stun?: boolean; tcp?: boolean; peerTag?: Buffer;
      };
      if (className(raw) === 'PhoneConnectionWebrtc') {
        out.push({
          id: BigInt(long(s.id)), ipv4: s.ip ?? '', ipv6: s.ipv6 ?? '', port: s.port ?? 0,
          username: s.username ?? '', password: s.password ?? '',
          turn: Boolean(s.turn), stun: Boolean(s.stun), tcp: false,
        });
      } else if (className(raw) === 'PhoneConnection') {
        out.push({
          id: BigInt(long(s.id)), ipv4: s.ip ?? '', ipv6: s.ipv6 ?? '', port: s.port ?? 0,
          turn: true, stun: false, tcp: Boolean(s.tcp),
          ...(s.peerTag ? { peerTag: arr(s.peerTag) } : {}),
        });
      }
    }
    return out;
  }

  /** Telegram отдал адреса и ключ: соединяемся. Последний шаг и у входящего, и у исходящего. */
  async function connect(c: Call, pc: Record<string, unknown>): Promise<void> {
    if (c.connecting || c.state === 'ended' || !c.ntg) return;
    c.connecting = true;
    try {
      if (!c.keysDone) {
        // Входящий: ключ звонящего и его отпечаток приходят только сейчас.
        const fp = BigInt(long(pc['keyFingerprint']));
        const gA = arr(pc['gAOrB'] as Buffer);
        try {
          await c.ntg.exchangeKeys(c.key, gA, BigInt.asIntN(64, fp));
        } catch {
          await c.ntg.exchangeKeys(c.key, gA, BigInt.asUintN(64, fp));
        }
        c.keysDone = true;
      }
      const p = (pc['protocol'] ?? {}) as { libraryVersions?: string[] };
      const params = (pc['customParameters'] as { data?: string } | undefined)?.data;
      await c.ntg.connectP2p(
        c.key,
        servers((pc['connections'] as unknown[]) ?? []),
        p.libraryVersions?.length ? p.libraryVersions : proto.libraryVersions,
        Boolean(pc['p2pAllowed']),
        // Пустая строка в этой версии библиотеки — ошибка разбора JSON.
        params && params.trim() ? params : '{}',
      );
      for (const data of c.pending.splice(0)) {
        await c.ntg.sendSignalingData(c.key, arr(data)).catch(() => undefined);
      }
    } catch (err) {
      log('warn', 'Звонок Telegram не соединился', { callId: c.id, error: err instanceof Error ? err.message : String(err) });
      await hangup(c, 'connect_failed');
    }
  }

  // ── конец звонка ──

  async function finish(c: Call, why: { reason?: string; duration?: number }): Promise<void> {
    if (c.state === 'ended') return;
    const wasRinging = c.state === 'ringing' || c.state === 'dialing' || c.state === 'exchanging';
    c.state = 'ended';
    calls.delete(c.id);
    mic.delete(tgMicChannel(c.id));
    if (c.phoneCallId) byPhoneCall.delete(c.phoneCallId);
    void deps.sub.unsubscribe(tgMicChannel(c.id)).catch(() => undefined);
    if (c.ntg) void c.ntg.stop(c.key).catch(() => undefined);

    const seconds = c.connectedAt
      ? Math.max(why.duration ?? 0, Math.round((Date.now() - c.connectedAt) / 1000))
      : 0;
    const result = waCallResult({
      duration: seconds,
      accepted: Boolean(c.connectedAt),
      rejected: Boolean(c.rejected) || why.reason === 'PhoneCallDiscardReasonBusy',
    });

    await patch(c, {
      state: 'ended', endedAt: String(Date.now()), result,
      ...(seconds > 0 ? { seconds: String(seconds) } : {}),
    }, { ttl: WA_CALL_ENDED_TTL });

    try {
      await withTenant(deps.pool, c.session.tenantId, async (db) => {
        const conversationId = c.conversationId ?? (await ensureCallConversation(db, {
          tenantId: c.session.tenantId, channelId: c.session.channelId, channelType: 'telegram_user',
          peer: c.peer, name: c.peerName, at: new Date(c.startedAt),
        })).conversationId;
        await writeCallLog(db, {
          conversationId, callId: c.id, direction: c.direction, result, seconds,
          userId: c.operatorId ?? null, at: new Date(),
        });
      });
    } catch (err) {
      log('warn', 'Отметка о звонке Telegram не записана', { callId: c.id, error: String(err) });
    }
    if (c.direction === 'in') {
      const missed = result === 'no_answer';
      void deps.notify?.(c.session.tenantId, {
        who: c.peerName ?? null,
        text: missed ? 'Пропущений дзвінок у Telegram' : 'Дзвінок завершено',
        channel: 'Telegram', channelId: c.session.channelId, conversationId: c.conversationId ?? null,
        call: missed ? 'missed' : 'end', callId: c.id,
      }, `${missed ? 'call-missed' : 'call-end'}:${c.id}`).catch(() => undefined);
    }
    log('info', 'Звонок Telegram завершён', {
      callId: c.id, channelId: c.session.channelId, direction: c.direction, result, seconds,
      // Был ли в разговоре звук: сколько его ушло оператору и пришло от него.
      spkFrames: c.spkFrames, micFrames: c.micFrames,
      ...(wasRinging ? { unanswered: true } : {}),
    });
  }

  /** Положить трубку с нашей стороны. */
  async function hangup(c: Call, why: string, busy = false): Promise<void> {
    if (c.state === 'ended') return;
    if (busy) c.rejected = true;
    const duration = c.connectedAt ? Math.round((Date.now() - c.connectedAt) / 1000) : 0;
    if (c.phoneCallId) {
      await c.session.client.invoke(new Api.phone.DiscardCall({
        peer: inputCall(c),
        duration,
        reason: busy ? new Api.PhoneCallDiscardReasonBusy() : new Api.PhoneCallDiscardReasonHangup(),
        connectionId: bigInt(0),
      })).catch((err) => log('info', 'Отбой звонка Telegram не понадобился', { callId: c.id, why, error: String(err) }));
    }
    await finish(c, { duration });
  }

  // ── события Telegram ──

  async function onRequested(session: CallSession, r: Record<string, unknown>): Promise<void> {
    const phoneCallId = long(r['id']);
    if (byPhoneCall.has(phoneCallId)) return;
    const peer = long(r['adminId']);
    const c: Call = {
      id: 'tg.' + phoneCallId,
      session, direction: 'in', peer, key: BigInt(peer),
      phoneCallId, accessHash: long(r['accessHash']),
      gAHash: Buffer.from(r['gAHash'] as Buffer),
      state: 'ringing', startedAt: Date.now(), pending: [], spkFrames: 0, micFrames: 0,
    };
    // Один собеседник — один звонок: второй вызов от него же, пока
    // первый не кончился, библиотека различить не сможет.
    for (const other of calls.values()) {
      if (other.peer === peer && other.session.channelId === session.channelId) return;
    }
    calls.set(c.id, c);
    byPhoneCall.set(phoneCallId, c);

    await session.client.invoke(new Api.phone.ReceivedCall({ peer: inputCall(c) })).catch(() => undefined);

    let accessHashPeer: string | undefined;
    try {
      const u = (await session.client.getEntity?.(bigInt(peer))) as
        { firstName?: string; lastName?: string; username?: string; phone?: string; accessHash?: unknown } | undefined;
      const name = [u?.firstName, u?.lastName].filter(Boolean).join(' ') || u?.username;
      if (name) c.peerName = name;
      if (u?.accessHash !== undefined && u?.accessHash !== null) accessHashPeer = long(u.accessHash);
    } catch {
      // Имени нет — карточка покажет «Без імені», звонок от этого не страдает.
    }

    let contactId: string | undefined;
    try {
      const ids = await withTenant(deps.pool, session.tenantId, (db) =>
        ensureCallConversation(db, {
          tenantId: session.tenantId, channelId: session.channelId, channelType: 'telegram_user',
          peer, name: c.peerName, at: new Date(),
          ...(accessHashPeer ? { profile: { accessHash: accessHashPeer } } : {}),
        }),
      );
      c.conversationId = ids.conversationId;
      contactId = ids.contactId;
    } catch (err) {
      log('warn', 'Диалог для звонка Telegram не заведён', { callId: c.id, error: String(err) });
    }

    await patch(c, {
      id: c.id, provider: 'tg', tenantId: session.tenantId, channelId: session.channelId,
      ...(c.conversationId ? { conversationId: c.conversationId } : {}),
      ...(contactId ? { contactId } : {}),
      direction: 'in', peer, ...(c.peerName ? { peerName: c.peerName } : {}),
      state: 'ringing', startedAt: String(c.startedAt),
    }, { index: true });
    log('info', 'Входящий звонок Telegram', { callId: c.id, channelId: session.channelId });
    // Кабинет может быть закрыт: звонок должен дойти и до телефона.
    void deps.notify?.(session.tenantId, {
      who: c.peerName ?? null, text: 'Вхідний дзвінок у Telegram', channel: 'Telegram',
      channelId: session.channelId, conversationId: c.conversationId ?? null,
      call: 'ring', callId: c.id,
    }, `call:${c.id}`).catch(() => undefined);
  }

  async function onPhoneCall(session: CallSession, pc: Record<string, unknown>): Promise<void> {
    const kind = className(pc);
    const c = byPhoneCall.get(long(pc['id']));

    if (kind === 'PhoneCallRequested') return onRequested(session, pc);
    if (!c) return;

    if (kind === 'PhoneCallWaiting') {
      // receiveDate появился — телефон собеседника получил вызов и звонит.
      if (pc['receiveDate']) void patch(c, { remoteRinging: '1' });
      return;
    }
    if (kind === 'PhoneCallAccepted') {
      if (c.direction !== 'out' || !c.ntg || c.keysDone) return;
      try {
        const auth = await c.ntg.exchangeKeys(c.key, arr(pc['gB'] as Buffer), 0n);
        c.keysDone = true;
        const res = (await session.client.invoke(new Api.phone.ConfirmCall({
          peer: inputCall(c),
          gA: Buffer.from(auth.gAOrB),
          keyFingerprint: bigInt(BigInt.asIntN(64, auth.keyFingerprint).toString()),
          protocol: protocol(),
        }))) as { phoneCall?: Record<string, unknown> };
        if (res?.phoneCall && className(res.phoneCall) === 'PhoneCall') await connect(c, res.phoneCall);
      } catch (err) {
        log('warn', 'Подтверждение звонка Telegram не прошло', { callId: c.id, error: String(err) });
        await hangup(c, 'confirm_failed');
      }
      return;
    }
    if (kind === 'PhoneCall') return connect(c, pc);
    if (kind === 'PhoneCallDiscarded') {
      const dur = Number(pc['duration']);
      const duration = Number.isFinite(dur) ? dur : 0;
      return finish(c, { reason: className(pc['reason']), duration });
    }
  }

  function onUpdate(session: CallSession, update: unknown): void {
    const kind = className(update);
    if (kind === 'UpdatePhoneCall') {
      const pc = (update as { phoneCall?: Record<string, unknown> }).phoneCall;
      if (pc) void onPhoneCall(session, pc).catch((err) =>
        log('warn', 'Событие звонка Telegram не обработано', { channelId: session.channelId, error: String(err) }));
      return;
    }
    if (kind === 'UpdatePhoneCallSignalingData') {
      const u = update as { phoneCallId?: unknown; data?: Buffer };
      const c = byPhoneCall.get(long(u.phoneCallId));
      if (!c || !u.data) return;
      const data = Buffer.from(u.data);
      if (!c.ntg || !c.keysDone) { c.pending.push(data); return; }
      void c.ntg.sendSignalingData(c.key, arr(data)).catch(() => { c.pending.push(data); });
    }
  }

  // ── команды кабинета ──

  async function accept(cmd: { callId: string; userId?: string }): Promise<void> {
    const c = calls.get(cmd.callId);
    if (!c || c.direction !== 'in' || c.state !== 'ringing' || !c.gAHash) return;
    c.state = 'exchanging';
    if (cmd.userId) c.operatorId = cmd.userId;
    try {
      const inst = await prepare(c);
      const gB = await inst.initExchange(c.key, await dhConfig(c), arr(c.gAHash));
      await listenMic(c);
      const res = (await c.session.client.invoke(new Api.phone.AcceptCall({
        peer: inputCall(c), gB: Buffer.from(gB), protocol: protocol(),
      }))) as { phoneCall?: Record<string, unknown> };
      // Обычно адреса приходят следом отдельным событием, но сервер
      // вправе отдать их и сразу в ответе.
      if (res?.phoneCall && className(res.phoneCall) === 'PhoneCall') await connect(c, res.phoneCall);
    } catch (err) {
      log('warn', 'Звонок Telegram не принят', { callId: c.id, error: err instanceof Error ? err.message : String(err) });
      await hangup(c, 'accept_failed');
    }
  }

  async function start(cmd: {
    callId: string; channelId: string; peer: string; peerName?: string;
    userId?: string; conversationId?: string;
  }): Promise<void> {
    const session = deps.session(cmd.channelId);
    if (!session || calls.has(cmd.callId)) return;
    for (const other of calls.values()) {
      if (other.peer === cmd.peer && other.session.channelId === cmd.channelId) return;
    }
    const c: Call = {
      id: cmd.callId, session, direction: 'out', peer: cmd.peer, key: BigInt(cmd.peer),
      state: 'dialing', startedAt: Date.now(), pending: [], spkFrames: 0, micFrames: 0,
      ...(cmd.peerName ? { peerName: cmd.peerName } : {}),
      ...(cmd.userId ? { operatorId: cmd.userId } : {}),
      ...(cmd.conversationId ? { conversationId: cmd.conversationId } : {}),
    };
    calls.set(c.id, c);
    try {
      const user = await deps.resolveUser(session, cmd.peer);
      const inst = await prepare(c);
      const gAHash = await inst.initExchange(c.key, await dhConfig(c), undefined);
      await listenMic(c);
      const res = (await session.client.invoke(new Api.phone.RequestCall({
        userId: user as never,
        randomId: randomInt(1, 0x7fffffff),
        gAHash: Buffer.from(gAHash),
        protocol: protocol(),
      }))) as { phoneCall?: Record<string, unknown> };
      const pc = res?.phoneCall;
      if (!pc) throw new Error('no_phone_call');
      c.phoneCallId = long(pc['id']);
      c.accessHash = long(pc['accessHash']);
      byPhoneCall.set(c.phoneCallId, c);
    } catch (err) {
      log('warn', 'Звонок Telegram не начат', { callId: c.id, error: err instanceof Error ? err.message : String(err) });
      // Причину кабинет покажет оператору: чаще всего это настройки
      // приватности собеседника — он запретил себе звонить.
      await patch(c, { error: err instanceof Error ? err.message.slice(0, 200) : 'error' });
      await finish(c, {});
    }
  }

  /** Звук оператора: кадры по 10 мс, по одному или несколько в сообщении. */
  async function listenMic(c: Call): Promise<void> {
    mic.set(tgMicChannel(c.id), c);
    await deps.sub.subscribe(tgMicChannel(c.id));
  }

  function onMic(c: Call, data: Buffer): void {
    if (!c.ntg || c.state !== 'active') return;
    for (let at = 0; at + FRAME_BYTES <= data.length; at += FRAME_BYTES) {
      c.micFrames += 1;
      void c.ntg.sendExternalFrame(
        c.key,
        ntg.StreamDevice.MICROPHONE,
        arr(data.subarray(at, at + FRAME_BYTES)),
        { absoluteCaptureTimestampMs: BigInt(Date.now()), rotation: 0, width: 0, height: 0 },
      ).catch(() => undefined);
    }
  }

  deps.sub.on('messageBuffer', (channel: Buffer, message: Buffer) => {
    const name = channel.toString();
    const c = mic.get(name);
    if (c) { onMic(c, message); return; }
    if (name !== TG_CALL_CMD) return;
    let cmd: { op?: string; callId?: string; channelId?: string; peer?: string; peerName?: string; userId?: string; conversationId?: string };
    try { cmd = JSON.parse(message.toString('utf8')); } catch { return; }
    if (!cmd.callId) return;
    const run = async (): Promise<void> => {
      if (cmd.op === 'accept') return accept({ callId: cmd.callId!, ...(cmd.userId ? { userId: cmd.userId } : {}) });
      if (cmd.op === 'start' && cmd.channelId && cmd.peer) {
        return start({
          callId: cmd.callId!, channelId: cmd.channelId, peer: cmd.peer,
          ...(cmd.peerName ? { peerName: cmd.peerName } : {}),
          ...(cmd.userId ? { userId: cmd.userId } : {}),
          ...(cmd.conversationId ? { conversationId: cmd.conversationId } : {}),
        });
      }
      const c = calls.get(cmd.callId!);
      if (!c) return;
      if (cmd.op === 'reject') return hangup(c, 'rejected', true);
      if (cmd.op === 'hangup') return hangup(c, 'operator');
    };
    void run().catch((err) => log('warn', 'Команда звонка Telegram не выполнена', { op: cmd.op, error: String(err) }));
  });
  void deps.sub.subscribe(TG_CALL_CMD).catch((err) =>
    log('error', 'Подписка на команды звонков Telegram не удалась', { error: String(err) }));

  log('info', 'Звонки Telegram включены', { versions: proto.libraryVersions.join(',') });

  return {
    attach(session) {
      session.client.addEventHandler(
        (update) => onUpdate(session, update),
        new Raw({ types: [Api.UpdatePhoneCall, Api.UpdatePhoneCallSignalingData] }),
      );
    },
    detach(channelId) {
      for (const c of Array.from(calls.values())) {
        if (c.session.channelId === channelId) void hangup(c, 'session_stopped');
      }
    },
    async stop() {
      clearInterval(beatTimer);
      await Promise.all(Array.from(calls.values()).map((c) => hangup(c, 'shutdown')));
      await deps.redis.del(TG_CALLS_ON).catch(() => undefined);
    },
    size: () => calls.size,
  };
}
