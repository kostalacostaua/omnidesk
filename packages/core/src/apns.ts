import { createPrivateKey, sign, type KeyObject } from 'node:crypto';
import http2 from 'node:http2';

/**
 * Пуши Apple для приложения на iPhone.
 *
 * Их два вида, и это не одно и то же с разной важностью, а два разных
 * механизма:
 *
 * — voip: будит приложение, даже если оно выгружено, и приложение
 *   обязано тут же показать системный экран входящего звонка. Только
 *   для звонков; Apple отбирает у приложения этот вид пушей, если им
 *   будят ради чего-то ещё.
 * — alert: обычное уведомление в шторке и на экране блокировки.
 *
 * Отправляются по HTTP/2 прямо в Apple, без посредников. Подпись —
 * ключом .p8 из аккаунта разработчика: он один на все приложения
 * аккаунта и не истекает.
 */

export interface ApnsConfig {
  /** Содержимое файла .p8 — закрытый ключ. */
  keyP8: string;
  /** Идентификатор ключа: десять знаков, стоит в имени файла .p8. */
  keyId: string;
  /** Идентификатор команды разработчика. */
  teamId: string;
  /** Идентификатор приложения, например com.rozmovio.app. */
  bundleId: string;
  /** Подмена адреса Apple — только для проверки на подставном сервере. */
  host?: string;
}

export interface ApnsPush {
  /** Токен устройства: шестнадцатеричная строка, которую выдал телефон. */
  token: string;
  /** Сборка из Xcode получает токен «песочницы», из App Store — боевой. Серверы у них разные. */
  sandbox: boolean;
  type: 'voip' | 'alert';
  payload: Record<string, unknown>;
  /** Сколько секунд пуш имеет смысл. Вызов — секунды, сообщение — час. */
  ttlSeconds: number;
  /** Пуши с одной меткой заменяют друг друга в шторке (только alert). */
  collapseId?: string;
}

export interface ApnsResult {
  ok: boolean;
  status: number;
  /** Причина отказа словами Apple: BadDeviceToken, Unregistered, … */
  reason?: string;
  /** Токен больше не существует: приложение удалили или токен от другой среды. */
  gone: boolean;
}

/** Токен устройства Apple: только шестнадцатеричные знаки. */
export function isApnsToken(token: string): boolean {
  return /^[0-9a-f]{64,200}$/i.test(token);
}

/**
 * Собрать настройки из окружения. Нет хотя бы одной — пушей Apple нет,
 * и это не ошибка: так выглядит сервер, у которого приложения ещё нет.
 *
 * Ключ принимается и как есть (с переводами строк), и одной строкой с
 * «\n», и в base64 — в панели переменных многострочное значение
 * вставляют кто как умеет.
 */
export function apnsConfigFromEnv(env: Record<string, string | undefined>): ApnsConfig | null {
  const raw = (env['APNS_KEY_P8'] ?? '').trim();
  const keyId = (env['APNS_KEY_ID'] ?? '').trim();
  const teamId = (env['APNS_TEAM_ID'] ?? '').trim();
  const bundleId = (env['APNS_BUNDLE_ID'] ?? '').trim();
  if (!raw || !keyId || !teamId || !bundleId) return null;

  let keyP8 = raw.includes('\\n') ? raw.replace(/\\n/g, '\n') : raw;
  if (!keyP8.includes('BEGIN')) {
    const decoded = Buffer.from(keyP8, 'base64').toString('utf8');
    if (decoded.includes('BEGIN')) keyP8 = decoded;
  }
  if (!keyP8.includes('BEGIN PRIVATE KEY')) return null;

  const host = (env['APNS_HOST'] ?? '').trim();
  // Чужой адрес увёл бы токены устройств и подпись на сторону: подмена
  // разрешена только на эту же машину.
  const local = /^http:[/][/](127[.]0[.]0[.]1|localhost)(:[0-9]+)?$/.test(host);
  return { keyP8, keyId, teamId, bundleId, ...(local ? { host } : {}) };
}

const b64url = (data: Buffer | string): string =>
  Buffer.from(data).toString('base64').replace(/=+$/, '').replace(/[+]/g, '-').replace(/[/]/g, '_');

/** Подпись запроса. Apple принимает её час; выпускать чаще, чем раз в 20 минут, запрещает. */
export function apnsJwt(cfg: ApnsConfig, key: KeyObject, nowSeconds: number): string {
  const head = b64url(JSON.stringify({ alg: 'ES256', kid: cfg.keyId }));
  const body = b64url(JSON.stringify({ iss: cfg.teamId, iat: nowSeconds }));
  const sig = sign('sha256', Buffer.from(`${head}.${body}`), { key, dsaEncoding: 'ieee-p1363' });
  return `${head}.${body}.${b64url(sig)}`;
}

const HOST = 'https://api.push.apple.com';
const HOST_SANDBOX = 'https://api.sandbox.push.apple.com';

export interface ApnsClient {
  send(push: ApnsPush): Promise<ApnsResult>;
  close(): void;
}

/**
 * Клиент на пачку пушей: одно соединение на среду, одна подпись на
 * сорок минут. Соединение открывается при первой отправке и закрывается
 * вызывающим — держать его между редкими звонками незачем.
 */
export function createApnsClient(cfg: ApnsConfig): ApnsClient {
  const key = createPrivateKey(cfg.keyP8);
  const sessions = new Map<string, http2.ClientHttp2Session>();
  let jwt = '';
  let jwtAt = 0;

  const token = (): string => {
    const now = Math.floor(Date.now() / 1000);
    if (!jwt || now - jwtAt > 40 * 60) {
      jwt = apnsJwt(cfg, key, now);
      jwtAt = now;
    }
    return jwt;
  };

  const session = (origin: string): http2.ClientHttp2Session => {
    const live = sessions.get(origin);
    if (live && !live.closed && !live.destroyed) return live;
    const s = http2.connect(origin);
    s.on('error', () => { /* ошибка соединения придёт и в запрос */ });
    sessions.set(origin, s);
    return s;
  };

  return {
    send(push) {
      return new Promise<ApnsResult>((resolve) => {
        if (!isApnsToken(push.token)) {
          resolve({ ok: false, status: 400, reason: 'BadDeviceToken', gone: true });
          return;
        }
        const origin = cfg.host ?? (push.sandbox ? HOST_SANDBOX : HOST);
        let done = false;
        const finish = (r: ApnsResult): void => { if (!done) { done = true; resolve(r); } };
        try {
          const req = session(origin).request({
            ':method': 'POST',
            ':path': `/3/device/${push.token.toLowerCase()}`,
            authorization: `bearer ${token()}`,
            'apns-push-type': push.type,
            // У звонков своя «тема»: идентификатор приложения с хвостом .voip.
            'apns-topic': push.type === 'voip' ? `${cfg.bundleId}.voip` : cfg.bundleId,
            'apns-priority': '10',
            'apns-expiration': String(Math.floor(Date.now() / 1000) + Math.max(1, push.ttlSeconds)),
            ...(push.collapseId && push.type === 'alert' ? { 'apns-collapse-id': push.collapseId.slice(0, 64) } : {}),
            'content-type': 'application/json',
          });
          let status = 0;
          let body = '';
          req.setTimeout(10_000, () => { req.close(); finish({ ok: false, status: 0, reason: 'timeout', gone: false }); });
          req.on('response', (h) => { status = Number(h[':status'] ?? 0); });
          req.on('data', (d: Buffer) => { body += d.toString('utf8'); });
          req.on('error', (err) => finish({ ok: false, status: 0, reason: err.message.slice(0, 120), gone: false }));
          req.on('end', () => {
            if (status === 200) { finish({ ok: true, status, gone: false }); return; }
            let reason = '';
            try { reason = String((JSON.parse(body) as { reason?: string }).reason ?? ''); } catch { /* тело не JSON */ }
            finish({
              ok: false,
              status,
              ...(reason ? { reason } : {}),
              // 410 — приложение удалили. BadDeviceToken и DeviceTokenNotForTopic —
              // токен не от этого приложения или не от этой среды: слать по
              // нему дальше бессмысленно.
              gone: status === 410 || reason === 'BadDeviceToken' || reason === 'DeviceTokenNotForTopic',
            });
          });
          req.end(JSON.stringify(push.payload));
        } catch (err) {
          finish({ ok: false, status: 0, reason: err instanceof Error ? err.message.slice(0, 120) : 'error', gone: false });
        }
      });
    },
    close() {
      for (const s of sessions.values()) s.close();
      sessions.clear();
    },
  };
}
