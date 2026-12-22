import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';

/**
 * Отметка о звонке.
 *
 * Отметку ставят двумя путями. Рукой — там, где звонят мимо кабинета,
 * с телефона: голос в кабинете есть только у номеров WhatsApp
 * Business. И сервером — когда такой звонок кончился (это проверяет
 * wa-calls.test.ts). Здесь — ручной путь: что звонок был, когда и чем
 * кончился.
 *
 * Проверяется то, что делает отметку безопасной и полезной: она не
 * может уехать клиенту, не считается перепиской и не притворяется
 * репликой в списке чатов.
 */
const SRC = readFileSync(new URL('../src/main.ts', import.meta.url), 'utf8');
const UI = readFileSync(new URL('../src/ui.ts', import.meta.url), 'utf8');

const route = (() => {
  const from = SRC.indexOf("'/conversations/:id/calls'");
  expect(from).toBeGreaterThan(0);
  return SRC.slice(from, SRC.indexOf('\n});', from));
})();

describe('запись звонка', () => {
  it('кладётся в ленту отдельным видом, а не сообщением', () => {
    expect(route).toContain("'call'");
    expect(route).toContain('INSERT INTO messages');
  });

  /* Очередь отправки — единственный путь наружу. Отметки в ней нет, и
     «случайно уйти клиенту» ей физически нечем: ровно та же защита,
     что у заметки для команды. */
  it('никуда не отправляется', () => {
    expect(route).not.toContain('outboundQueue');
    expect(route).not.toContain('.add(');
  });

  it('видна только своим каналам', () => {
    expect(route).toContain('channelScope');
  });

  it('берёт лишь известные исходы', () => {
    expect(route).toContain('CALL_RESULTS.includes');
    expect(SRC).toContain("['answered', 'no_answer', 'declined']");
  });

  /* Открытая вкладка — не разговор. Без границы в отчёте однажды
     появился бы оператор, говоривший одиннадцать часов. */
  it('длительность ограничена сверху', () => {
    expect(route).toContain('4 * 60 * 60');
  });
});

describe('звонок в списке и в счёте', () => {
  it('не становится строкой превью', () => {
    const inbox = readFileSync(new URL('../src/inbox.ts', import.meta.url), 'utf8');
    expect(inbox).toContain("m.kind = 'message'");
    expect(inbox).not.toContain("m.kind <> 'note'");
  });

  it('не считается перепиской в объёме аккаунта', () => {
    const admin = readFileSync(new URL('../src/admin.ts', import.meta.url), 'utf8');
    expect(admin).toContain("AND kind = 'message'");
    expect(admin).not.toContain("AND kind <> 'note'");
  });
});

describe('как звонок попадает в ленту', () => {
  /* Кнопка в шапке вернулась вместе с голосом — и только там, где
     голос есть: в диалоге номера WhatsApp Business со включёнными
     звонками. Набора номера на устройстве оператора по-прежнему нет:
     кнопка, которая открывает чужое приложение, обещала бы звонок из
     кабинета и не выполняла бы обещанное. */
  it('кнопка в шапке есть только там, где есть голос', () => {
    const at = UI.indexOf('id="aCall"');
    expect(at).toBeGreaterThan(0);
    const cond = UI.slice(UI.lastIndexOf('(c.channel_type', at), at);
    expect(cond).toContain("c.channel_type === 'whatsapp'");
    expect(cond).toContain('callChannelOn(c.channel_id)');
    expect(UI).not.toContain("href=\"tel:");
  });

  /* А запись осталась: ручка, вид сообщения и отрисовка в ленте на
     месте, и уже сделанные отметки видны. Убран только способ начать —
     он и менялся бы первым. */
  it('запись о звонке осталась на месте', () => {
    expect(SRC).toContain("'/conversations/:id/calls'");
    expect(UI).toContain("if (m.kind === 'call') {");
  });
});
