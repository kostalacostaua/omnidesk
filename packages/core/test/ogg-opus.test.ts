import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { opusSamples, readWebmOpus, webmOpusToOgg, writeOggOpus } from '../src/ogg-opus.js';

/**
 * Голосовое из браузера — в Ogg.
 *
 * Образец — настоящая запись Chromium с микрофона (полторы секунды):
 * разбирать нужно то, что браузер пишет на самом деле, а не то, что
 * удобно собрать руками.
 */
const webm = Buffer.from(
  readFileSync(new URL('./fixtures/voice-chromium.webm.b64', import.meta.url), 'utf8'),
  'base64',
);

/** Страницы Ogg: флаги, позиция, число пакетов. Контрольная сумма сверяется заново. */
function pages(ogg: Buffer) {
  const out: Array<{ flags: number; granule: bigint; seq: number; segments: number; crcOk: boolean }> = [];
  let pos = 0;
  while (pos < ogg.length) {
    expect(ogg.toString('latin1', pos, pos + 4)).toBe('OggS');
    const n = ogg[pos + 26]!;
    let body = 0;
    for (let i = 0; i < n; i += 1) body += ogg[pos + 27 + i]!;
    const end = pos + 27 + n + body;
    const copy = Buffer.from(ogg.subarray(pos, end));
    const stored = copy.readUInt32LE(22);
    copy.writeUInt32LE(0, 22);
    // Сумма Ogg: многочлен 0x04C11DB7, без отражения и без финального XOR.
    let crc = 0;
    for (const b of copy) {
      crc = (crc ^ (b << 24)) >>> 0;
      for (let k = 0; k < 8; k += 1) crc = (crc & 0x80000000 ? (crc << 1) ^ 0x04c11db7 : crc << 1) >>> 0;
    }
    out.push({ flags: ogg[pos + 5]!, granule: ogg.readBigInt64LE(pos + 6), seq: ogg.readUInt32LE(pos + 18), segments: n, crcOk: crc === stored });
    pos = end;
  }
  return out;
}

describe('запись Chromium', () => {
  it('из WebM достаётся дорожка Opus с заголовком', () => {
    const t = readWebmOpus(webm)!;
    expect(t.packets.length).toBe(25);
    expect(t.head.toString('latin1', 0, 8)).toBe('OpusHead');
    expect(t.packets.every((p) => opusSamples(p) === 2880)).toBe(true);
  });

  it('получается поток Ogg: заголовок, метки, звук; суммы страниц сходятся', () => {
    const r = webmOpusToOgg(webm)!;
    expect(r.seconds).toBe(2);
    const p = pages(r.ogg);
    expect(p.every((x) => x.crcOk)).toBe(true);
    expect(p.map((x) => x.seq)).toEqual(p.map((_x, i) => i));
    expect(p[0]!.flags).toBe(0x02); // начало потока
    expect(p[0]!.granule).toBe(0n);
    expect(p[1]!.granule).toBe(0n);
    expect(p[p.length - 1]!.flags).toBe(0x04); // конец потока
    // Позиция последней страницы — весь звук в отсчётах: 25 пакетов по 60 мс.
    expect(p[p.length - 1]!.granule).toBe(BigInt(25 * 2880));
    expect(r.ogg.toString('latin1', 28, 36)).toBe('OpusHead');
  });

  it('оборванная запись даёт то, что успело записаться', () => {
    const cut = readWebmOpus(webm.subarray(0, Math.floor(webm.length * 0.6)))!;
    expect(cut.packets.length).toBeGreaterThan(5);
    expect(cut.packets.length).toBeLessThan(25);
  });
});

describe('не то, что мы умеем', () => {
  it('мусор, пустота и чужой формат — отказ, а не шум клиенту', () => {
    expect(webmOpusToOgg(Buffer.alloc(0))).toBeNull();
    expect(webmOpusToOgg(Buffer.from('это не звук вообще, а просто текст'))).toBeNull();
    expect(webmOpusToOgg(Buffer.from('OggS' + '\0'.repeat(200), 'latin1'))).toBeNull();
  });

  it('длина пакета читается из первого байта', () => {
    expect(opusSamples(Buffer.from([0x78]))).toBe(960); // CELT, 20 мс, один кадр
    expect(opusSamples(Buffer.from([0x79]))).toBe(1920); // два кадра
    expect(opusSamples(Buffer.from([0x7b, 0x03]))).toBe(2880); // три кадра, число во втором байте
    expect(opusSamples(Buffer.from([0x18]))).toBe(2880); // SILK, 60 мс
  });

  it('длинный пакет делится на отрезки по 255, кратный — закрывается нулём', () => {
    const head = Buffer.alloc(19); head.write('OpusHead', 0, 'latin1');
    const ogg = writeOggOpus({ head, packets: [Buffer.alloc(510, 0x78), Buffer.alloc(10, 0x78)] }, 7);
    const p = pages(ogg);
    expect(p[2]!.segments).toBe(4); // 255 + 255 + 0 и 10
    expect(p.every((x) => x.crcOk)).toBe(true);
  });
});
