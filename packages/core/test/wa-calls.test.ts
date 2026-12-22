import { describe, expect, it } from 'vitest';
import {
  extractWaCalls,
  looksLikeSdp,
  normalizeWhatsApp,
  parseWaCallPermission,
  parseWaCallingSettings,
  patchWaCall,
  listWaCalls,
  readWaCall,
  waCallAnswerBody,
  waCallConnectBody,
  waCallPermissionBody,
  waCallPermissionReplyText,
  waCallResult,
  waCallingSettingsBody,
  type CallRedis,
  type MetaWebhookPayload,
} from '../src/index.js';

/**
 * Звонки WhatsApp Business.
 *
 * Живую Meta тестом не позвать, поэтому здесь проверяется то, что от
 * неё не зависит и на чём звонок ломается молча: разбор вебхуков в том
 * виде, как они описаны в документации (включая её собственные
 * расхождения), тела запросов и состояние, в которое пишут двое.
 */

const wrap = (value: Record<string, unknown>, field = 'calls'): MetaWebhookPayload =>
  ({
    object: 'whatsapp_business_account',
    entry: [{
      id: 'WABA',
      changes: [{
        field,
        value: {
          messaging_product: 'whatsapp',
          metadata: { display_phone_number: '380440000011', phone_number_id: '555000111' },
          ...value,
        },
      }],
    }],
  }) as unknown as MetaWebhookPayload;

const SDP =
  'v=0\r\no=- 1 2 IN IP4 127.0.0.1\r\ns=-\r\nt=0 0\r\nm=audio 9 UDP/TLS/RTP/SAVPF 111\r\n' +
  'c=IN IP4 0.0.0.0\r\na=ice-ufrag:abcd\r\na=ice-pwd:0123456789abcdef01234567\r\n' +
  'a=fingerprint:sha-256 AA:BB\r\na=setup:active\r\na=rtpmap:111 opus/48000/2\r\n';

describe('вебхук звонка', () => {
  it('входящий: кто звонит, как его зовут и предложение соединения', () => {
    const [ev] = extractWaCalls(wrap({
      contacts: [{ profile: { name: 'Оксана' }, wa_id: '380501112233' }],
      calls: [{
        id: 'wacid.A', from: '380501112233', to: '380440000011', event: 'connect',
        timestamp: '1700000000', direction: 'USER_INITIATED', session: { sdp_type: 'offer', sdp: SDP },
      }],
    }));
    expect(ev).toMatchObject({
      kind: 'connect', callId: 'wacid.A', phoneNumberId: '555000111', direction: 'in',
      peer: '380501112233', peerName: 'Оксана', sdpType: 'offer', sdp: SDP,
    });
    expect(ev!.at.getTime()).toBe(1700000000_000);
  });

  // В части примеров Meta направления у connect нет. Тогда оно видно
  // по тому, что прислали: предложение — звонит клиент, ответ — мы.
  it('направление без поля direction читается по виду SDP', () => {
    const inn = extractWaCalls(wrap({ calls: [{ id: 'a', from: '1', to: '2', event: 'connect', session: { sdp_type: 'offer', sdp: SDP } }] }));
    const out = extractWaCalls(wrap({ calls: [{ id: 'b', from: '2', to: '1', event: 'connect', session: { sdp_type: 'answer', sdp: SDP } }] }));
    expect(inn[0]!.direction).toBe('in');
    expect(inn[0]!.peer).toBe('1');
    expect(out[0]!.direction).toBe('out');
    expect(out[0]!.peer).toBe('1');
  });

  it('исходящий: собеседник — тот, кому звоним', () => {
    const [ev] = extractWaCalls(wrap({
      calls: [{ id: 'wacid.B', to: '380501112233', from: '380440000011', event: 'connect',
        direction: 'BUSINESS_INITIATED', session: { sdp_type: 'answer', sdp: SDP } }],
    }));
    expect(ev).toMatchObject({ direction: 'out', peer: '380501112233', sdpType: 'answer' });
  });

  it('гудки и ответ приходят статусами, и только про звонки', () => {
    const evs = extractWaCalls(wrap({
      statuses: [
        { id: 'wacid.B', timestamp: '1700000001', type: 'call', status: 'RINGING', recipient_id: '380501112233' },
        { id: 'wamid.X', timestamp: '1700000001', status: 'delivered', recipient_id: '380501112233' },
      ],
    }));
    expect(evs).toHaveLength(1);
    expect(evs[0]).toMatchObject({ kind: 'status', callId: 'wacid.B', status: 'RINGING', direction: 'out' });
  });

  it('конец: длительность есть, только если сняли трубку', () => {
    const [talk] = extractWaCalls(wrap({ calls: [{ id: 'a', from: '1', to: '2', event: 'terminate', direction: 'USER_INITIATED', status: 'COMPLETED', duration: 67 }] }));
    const [none] = extractWaCalls(wrap({ calls: [{ id: 'b', from: '1', to: '2', event: 'terminate', direction: 'USER_INITIATED', status: 'COMPLETED' }] }));
    expect(talk).toMatchObject({ kind: 'terminate', duration: 67, status: 'COMPLETED' });
    expect(none!.duration).toBeUndefined();
  });

  // В одном из примеров Meta статус конца пришёл списком из одного слова.
  it('статус конца списком читается так же, как строкой', () => {
    const [ev] = extractWaCalls(wrap({ calls: [{ id: 'a', from: '1', to: '2', event: 'terminate', status: ['FAILED'] }] }));
    expect(ev!.status).toBe('FAILED');
  });

  it('сбой звонка остаётся одной строкой', () => {
    const [ev] = extractWaCalls(wrap({
      calls: [{ id: 'a', from: '1', to: '2', event: 'terminate', status: 'FAILED' }],
      errors: [{ code: 138012, message: 'x', error_data: { details: 'Media not connected' } }],
    }));
    expect(ev!.error).toBe('138012 Media not connected');
  });

  it('чужие поля и пачки без номера не превращаются в звонки', () => {
    expect(extractWaCalls(wrap({ calls: [{ id: 'a', event: 'connect' }] }, 'messages'))).toEqual([]);
    const noNumber = wrap({ calls: [{ id: 'a', from: '1', event: 'connect' }] });
    (noNumber.entry![0]!.changes![0]!.value as { metadata?: unknown }).metadata = {};
    expect(extractWaCalls(noNumber)).toEqual([]);
  });
});

describe('итог звонка', () => {
  it('сняли трубку — поговорили, сколько бы ни длилось', () => {
    expect(waCallResult({ duration: 1 })).toBe('answered');
  });
  it('не сняли: отбой кнопкой и просто не ответили — разные исходы', () => {
    expect(waCallResult({ duration: 0, rejected: true })).toBe('declined');
    expect(waCallResult({ duration: 0 })).toBe('no_answer');
    expect(waCallResult({})).toBe('no_answer');
  });
});

describe('запросы в Meta', () => {
  // Meta сверяет SDP в accept с тем, что был в pre_accept: тело обязано
  // быть одним и тем же, меняется только действие.
  it('pre_accept и accept несут один и тот же ответ', () => {
    const a = waCallAnswerBody('wacid.A', 'pre_accept', SDP);
    const b = waCallAnswerBody('wacid.A', 'accept', SDP);
    expect(a).toEqual({ messaging_product: 'whatsapp', call_id: 'wacid.A', action: 'pre_accept', session: { sdp_type: 'answer', sdp: SDP } });
    expect({ ...b, action: 'pre_accept' }).toEqual(a);
  });

  it('исходящий: номер цифрами и наше предложение', () => {
    expect(waCallConnectBody('+380 50 111-22-33', SDP)).toEqual({
      messaging_product: 'whatsapp', to: '380501112233', action: 'connect', session: { sdp_type: 'offer', sdp: SDP },
    });
  });

  it('просьба о разрешении — сообщение особого вида с текстом', () => {
    const b = waCallPermissionBody('380501112233', '  Можна подзвонити?  ') as { type: string; interactive: { type: string; action: { name: string }; body?: { text: string } } };
    expect(b.type).toBe('interactive');
    expect(b.interactive.type).toBe('call_permission_request');
    expect(b.interactive.action.name).toBe('call_permission_request');
    expect(b.interactive.body?.text).toBe('Можна подзвонити?');
  });

  it('выключение звонков не шлёт настроек значка', () => {
    expect(waCallingSettingsBody(true)).toEqual({ calling: { status: 'ENABLED', call_icon_visibility: 'DEFAULT' } });
    expect(waCallingSettingsBody(false)).toEqual({ calling: { status: 'DISABLED' } });
  });
});

describe('разрешение на звонки', () => {
  it('решают действия, а не слово в статусе', () => {
    const p = parseWaCallPermission({
      permission: { status: 'temporary', expiration_time: 1700000000 },
      actions: [
        { action_name: 'start_call', can_perform_action: false },
        { action_name: 'send_call_permission_request', can_perform_action: false },
      ],
    });
    expect(p).toEqual({ granted: true, canCall: false, canAsk: false, expiresAt: new Date(1700000000_000).toISOString() });
  });

  // У Meta два описания ответа с разными словами для статуса.
  it('оба словаря статусов читаются', () => {
    expect(parseWaCallPermission({ permission: { status: 'granted' } }).canCall).toBe(true);
    expect(parseWaCallPermission({ permission: { status: 'permanent' } }).granted).toBe(true);
    expect(parseWaCallPermission({ permission: { status: 'no_permission' } })).toMatchObject({ granted: false, canCall: false, canAsk: true });
    expect(parseWaCallPermission({ permission: { status: 'denied' } }).canCall).toBe(false);
    expect(parseWaCallPermission(null)).toMatchObject({ granted: false, canCall: false, canAsk: true });
  });

  it('ответ клиента превращается в строку ленты', () => {
    expect(waCallPermissionReplyText({ type: 'call_permission_reply', call_permission_reply: { response: 'reject' } }))
      .toBe('Клієнт не дозволив дзвінки');
    expect(waCallPermissionReplyText({ type: 'call_permission_reply', call_permission_reply: { response: 'accept', is_permanent: true } }))
      .toBe('Клієнт дозволив дзвінки');
    expect(waCallPermissionReplyText({ type: 'call_permission_reply', call_permission_reply: { response: 'accept', expiration_timestamp: '1700000000' } }))
      .toBe('Клієнт дозволив дзвінки до 14.11');
    expect(waCallPermissionReplyText({ type: 'button_reply' })).toBeNull();
  });

  // Без этого ответ пропадал бы: текста в сообщении нет, и разбор
  // входящих такие пропускает.
  it('ответ клиента доходит до ленты входящим сообщением', () => {
    const msgs = normalizeWhatsApp({ tenantId: 't', channelId: 'c' }, wrap({
      contacts: [{ profile: { name: 'Оксана' }, wa_id: '380501112233' }],
      messages: [{
        from: '380501112233', id: 'wamid.R', timestamp: '1700000000', type: 'interactive',
        context: { id: 'wamid.ASK' },
        interactive: { type: 'call_permission_reply', call_permission_reply: { response: 'accept', is_permanent: true } },
      }],
    }, 'messages'));
    expect(msgs).toHaveLength(1);
    expect(msgs[0]!.content.text).toBe('Клієнт дозволив дзвінки');
    expect(msgs[0]!.direction).toBe('in');
  });
});

describe('настройка номера', () => {
  it('включено, выключено и ограничение Meta', () => {
    expect(parseWaCallingSettings({ calling: { status: 'ENABLED' } })).toEqual({ enabled: true, restricted: null });
    expect(parseWaCallingSettings({ calling: { status: 'DISABLED' } }).enabled).toBe(false);
    expect(parseWaCallingSettings({})).toEqual({ enabled: false, restricted: null });
    expect(parseWaCallingSettings({
      calling: { status: 'ENABLED', restrictions: { restrictions_list: [{ type: 'RESTRICTED_BUSINESS_INITIATED_CALLING' }] } },
    }).restricted).toBe('RESTRICTED_BUSINESS_INITIATED_CALLING');
  });
});

describe('SDP от браузера', () => {
  it('настоящий проходит', () => {
    expect(looksLikeSdp(SDP)).toBe(true);
  });
  it('произвольный текст, пустота и простыня — нет', () => {
    expect(looksLikeSdp('hello')).toBe(false);
    expect(looksLikeSdp(undefined)).toBe(false);
    expect(looksLikeSdp(SDP.replace('a=fingerprint:', 'a=nothing:'))).toBe(false);
    expect(looksLikeSdp(SDP.replace('m=audio', 'm=video'))).toBe(false);
    expect(looksLikeSdp(SDP + 'a=x:'.padEnd(30_000, 'y'))).toBe(false);
  });
});

/** Redis в памяти — ровно те команды, которыми пользуется состояние звонка. */
function fakeRedis(): CallRedis & { h: Map<string, Record<string, string>>; z: Map<string, Map<string, number>>; ttl: Map<string, number> } {
  const h = new Map<string, Record<string, string>>();
  const z = new Map<string, Map<string, number>>();
  const ttl = new Map<string, number>();
  return {
    h, z, ttl,
    async hset(key, values) { h.set(key, { ...(h.get(key) ?? {}), ...values }); return 1; },
    async hgetall(key) { return { ...(h.get(key) ?? {}) }; },
    async expire(key, s) { ttl.set(key, s); return 1; },
    async zadd(key, score, member) { const m = z.get(key) ?? new Map(); m.set(member, score); z.set(key, m); return 1; },
    async zrange(key) { return Array.from((z.get(key) ?? new Map()).entries()).sort((a, b) => a[1] - b[1]).map((e) => e[0]); },
    async zrem(key, ...members) { const m = z.get(key); if (m) for (const x of members) m.delete(x); return 1; },
  };
}

describe('состояние звонка', () => {
  /* Пишут двое: api (оператор набрал) и воркер (Meta ответила). У
     исходящего ответ Meta может прийти раньше записи api — и ни один
     не должен стереть поля другого. */
  it('двое пишут свои поля и не затирают чужие, в любом порядке', async () => {
    const r = fakeRedis();
    await patchWaCall(r, 'c1', { tenantId: 't', channelId: 'ch', direction: 'out', answerSdp: 'ANSWER' }, { tenantId: 't' });
    await patchWaCall(r, 'c1', { id: 'c1', tenantId: 't', conversationId: 'conv', state: 'dialing', userId: 'u', startedAt: '1' }, { tenantId: 't' });
    expect(await readWaCall(r, 'c1')).toMatchObject({ answerSdp: 'ANSWER', state: 'dialing', conversationId: 'conv', userId: 'u' });
  });

  it('«не знаю» не стирает «знаю»', async () => {
    const r = fakeRedis();
    await patchWaCall(r, 'c1', { peerName: 'Оксана', state: 'ringing' });
    await patchWaCall(r, 'c1', { peerName: undefined, state: 'active' } as never);
    await patchWaCall(r, 'c1', { peerName: '' });
    expect(await readWaCall(r, 'c1')).toMatchObject({ peerName: 'Оксана', state: 'active' });
  });

  it('запись без состояния звонком не считается и из списка уходит', async () => {
    const r = fakeRedis();
    await patchWaCall(r, 'live', { state: 'ringing', tenantId: 't' }, { tenantId: 't' });
    await patchWaCall(r, 'half', { remoteRinging: '1' }, { tenantId: 't' });
    await r.zadd('wacalls:t', 1, 'expired');
    const list = await listWaCalls(r, 't');
    expect(list.map((c) => c.id)).toEqual(['live']);
    expect(await r.zrange('wacalls:t', 0, -1)).toEqual(['live']);
  });

  it('у законченного звонка короткий срок жизни', async () => {
    const r = fakeRedis();
    await patchWaCall(r, 'c1', { state: 'ended' }, { ttl: 120 });
    expect(r.ttl.get('wacall:c1')).toBe(120);
  });

  it('звонка, которого нет, нет', async () => {
    expect(await readWaCall(fakeRedis(), 'nope')).toBeNull();
  });
});
