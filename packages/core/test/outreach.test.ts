import { describe, expect, it } from 'vitest';
import {
  OUTREACH_CHANNELS,
  canSendFreeform,
  canStartChat,
  outreachPeerId,
  outreachWindow,
  outreachUsernamePeerId,
  peerIsUsername,
  peerNeedsLookup,
  resolvedTelegramUser,
  telegramUsername,
  startsWithTemplate,
} from '../src/index.js';

describe('кто умеет написать первым', () => {
  it('три канала, и это не наш выбор, а их правила', () => {
    expect([...OUTREACH_CHANNELS].sort()).toEqual(['telegram_user', 'whatsapp', 'whatsapp_user']);
  });

  // Первое сообщение в Instagram и Messenger может быть только ответом,
  // а бот Telegram не знает чата того, кто ему не писал.
  it('остальным — нет', () => {
    for (const t of ['instagram', 'messenger', 'telegram_bot', 'telegram_business', 'viber_business', 'webchat']) {
      expect(canStartChat(t), t).toBe(false);
    }
  });

  it('шаблон нужен только WhatsApp Business', () => {
    expect(startsWithTemplate('whatsapp')).toBe(true);
    expect(startsWithTemplate('whatsapp_user')).toBe(false);
    expect(startsWithTemplate('telegram_user')).toBe(false);
  });
});

describe('адрес собеседника', () => {
  it('у WhatsApp адрес — сам номер, цифрами', () => {
    expect(outreachPeerId('whatsapp', '+380671112233')).toBe('380671112233');
    expect(outreachPeerId('whatsapp_user', '+380671112233')).toBe('380671112233');
  });

  // У Telegram адрес — внутренний идентификатор, которого про
  // незнакомого человека мы ещё не знаем. Плюс и есть признак
  // «адрес не раскрыт».
  it('у Telegram — номер с плюсом, и его предстоит раскрыть', () => {
    const peer = outreachPeerId('telegram_user', '+380671112233');
    expect(peer).toBe('+380671112233');
    expect(peerNeedsLookup(peer)).toBe(true);
  });

  it('раскрытый адрес второй раз не раскрывают', () => {
    expect(peerNeedsLookup('284119483')).toBe(false);
    expect(peerNeedsLookup('380671112233')).toBe(false);
  });
});

describe('окно у диалога, который завели мы', () => {
  /*
   * Главное свойство всей затеи: отдельного пути отправки нет, и
   * запрещать свободный текст в WhatsApp отдельно не приходится.
   * Обычная проверка окна сама скажет «только шаблон» — потому что
   * пустое окно типа standard и значит «закрыто».
   */
  it('WhatsApp Business: обычная проверка сама требует шаблон', () => {
    const w = outreachWindow('whatsapp');
    const verdict = canSendFreeform('whatsapp', { type: w.type as never, expiresAt: w.expiresAt });
    expect(verdict.allowed).toBe(false);
    expect(verdict.allowed === false && verdict.requiresTemplate).toBe(true);
  });

  it('номерные каналы: окна нет как понятия, пишем текстом', () => {
    for (const t of ['telegram_user', 'whatsapp_user'] as const) {
      const w = outreachWindow(t);
      expect(w.type).toBe('none');
      expect(canSendFreeform(t, { type: w.type as never, expiresAt: w.expiresAt }).allowed).toBe(true);
    }
  });
});

describe('имя пользователя Telegram', () => {
  it('принимается так, как его копируют', () => {
    expect(telegramUsername('PolinaRingostat')).toBe('polinaringostat');
    expect(telegramUsername('@PolinaRingostat')).toBe('polinaringostat');
    expect(telegramUsername(' https://t.me/Polina_R ')).toBe('polina_r');
    expect(telegramUsername('t.me/polina_r?start=1')).toBe('polina_r');
    expect(telegramUsername('telegram.me/polina_r/')).toBe('polina_r');
  });

  it('номер телефона именем не считается', () => {
    expect(telegramUsername('+380671112233')).toBeNull();
    expect(telegramUsername('380671112233')).toBeNull();
    expect(telegramUsername('+380 67 111 22 33')).toBeNull();
  });

  it('то, чего в Telegram быть не может, отсеивается сразу', () => {
    expect(telegramUsername('abc')).toBeNull(); // короче четырёх
    expect(telegramUsername('1polina')).toBeNull(); // с цифры
    expect(telegramUsername('поліна')).toBeNull(); // не латиница
    expect(telegramUsername('polina ringostat')).toBeNull();
    expect(telegramUsername('a'.repeat(33))).toBeNull();
    expect(telegramUsername('')).toBeNull();
  });

  it('адрес с собакой ждёт раскрытия, как и номер с плюсом', () => {
    const peer = outreachUsernamePeerId('polina_r');
    expect(peer).toBe('@polina_r');
    expect(peerNeedsLookup(peer)).toBe(true);
    expect(peerIsUsername(peer)).toBe(true);
    expect(peerIsUsername('+380671112233')).toBe(false);
    expect(peerIsUsername('284119483')).toBe(false);
  });
});

describe('кто стоит за именем пользователя', () => {
  const user = { className: 'User', id: 284119483n, accessHash: -77112233445566n, firstName: 'Поліна', lastName: 'Р.' };

  it('человек — адрес, ключ доступа и имя', () => {
    expect(resolvedTelegramUser({ peer: { className: 'PeerUser' }, users: [user] })).toEqual({
      id: '284119483',
      hash: '-77112233445566',
      name: 'Поліна Р.',
    });
  });

  it('канал, группа и бот — не человек', () => {
    expect(resolvedTelegramUser({ peer: { className: 'PeerChannel' }, users: [] })).toBe('not_user');
    expect(resolvedTelegramUser({ peer: { className: 'PeerChat' }, users: [user] })).toBe('not_user');
    expect(resolvedTelegramUser({ peer: { className: 'PeerUser' }, users: [{ ...user, bot: true }] })).toBe('not_user');
  });

  it('без ключа доступа написать нельзя — это тоже отказ', () => {
    expect(resolvedTelegramUser({ peer: { className: 'PeerUser' }, users: [{ ...user, accessHash: undefined }] })).toBe('not_user');
    expect(resolvedTelegramUser({ peer: { className: 'PeerUser' }, users: [] })).toBe('not_user');
    expect(resolvedTelegramUser({})).toBe('not_user');
  });
});
