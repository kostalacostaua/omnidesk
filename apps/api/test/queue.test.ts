import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { I18N_JS } from '../src/i18n.js';
import { INBOX_HTML } from '../src/ui.js';

/**
 * Очередь: кто ждёт ответа и сколько.
 *
 * Список открытых — это очередь, а не лента по свежести: первым стоит
 * тот, кто ждёт дольше всех. Проверяется то, на чём это держится, и то,
 * что ломается молча: порядок на сервере и таймер, который не должен
 * перерисовывать список каждую секунду.
 */

const script = (/<script>([\s\S]*)<\/script>/.exec(INBOX_HTML) ?? [])[1] ?? '';
const inbox = readFileSync(new URL('../src/inbox.ts', import.meta.url), 'utf8');

describe('сервер', () => {
  it('отдаёт момент, с которого клиент ждёт', () => {
    expect(inbox).toContain('AS waiting_since');
    expect(inbox).toContain('AS unanswered_since');
    // Закрытый разговор никого не ждёт, что бы в нём ни было последним.
    expect(inbox).toMatch(/CASE WHEN c\.status = 'resolved' THEN NULL/);
  });

  it('в открытых ставит первым того, кто ждёт дольше всех', () => {
    expect(inbox).toContain("const queue = q.status === 'open' && !(q.q && q.q.trim()) && q.order !== 'recent'");
    expect(inbox).toContain("queue ? QUEUE_ORDER + ', ' : ''");
    expect(inbox).toContain('THEN x.unanswered_since END) ASC NULLS LAST');
  });

  it('хвост старше трёх дней — не очередь: стоит внизу и в счётчик не идёт', () => {
    expect(inbox).toContain("const FRESH = `interval '72 hours'`");
    expect(inbox).toContain('WHEN x.unanswered_since > now() - ${FRESH} THEN 0 ELSE 2 END');
    expect(inbox).toContain('${UNANSWERED} > now() - ${FRESH})');
  });

  it('считает ожидающих и отдаёт обещанное время ответа', () => {
    expect(inbox).toMatch(/AS waiting\b/);
    expect(inbox).toContain('promise_minutes: parseSla(');
  });
});

describe('список', () => {
  it('время ожидания не попадает в разметку списка', () => {
    // Список сравнивает разметку, чтобы не перерисовываться зря. Таймер
    // внутри разметки менял бы её каждую секунду.
    const at = script.indexOf('function renderList(){');
    const body = script.slice(at, script.indexOf('function renderCounts(){', at));
    expect(at).toBeGreaterThan(0);
    expect(body).toContain('class="wt" data-since="');
    expect(body).not.toContain('waitText(');
    expect(body).toContain('tickWaits()');
  });

  it('группы есть только в очереди, не в закрытых и не в поиске', () => {
    expect(script).toContain("var queue = QUEUE && !F.q && F.status === 'open'");
    expect(script).toContain('if (queue && (nWait || nStale)){');
    expect(script).toContain("L('Давно без відповіді')");
  });

  it('таймер горит, когда ждут дольше обещанного', () => {
    expect(script).toContain('return ms > (PROMISE > 0 ? PROMISE * 60000 : WAIT_FROM)');
    expect(script).toContain('waitTimer = setInterval(tickWaits, 1000)');
  });

  it('очередь выключается: лента по свежести и без групп', () => {
    expect(script).toContain("if (!QUEUE) p.push('order=recent')");
    expect(script).toContain("localStorage.setItem('rz.queue', QUEUE ? '1' : '0')");
  });

  it('подписи переведены', () => {
    for (const k of ['Черга', 'Чекають на відповідь', 'Відповідь за клієнтом', 'обіцяли за ']) {
      expect(I18N_JS.split("'" + k + "':").length - 1, k).toBe(2);
    }
  });
});
