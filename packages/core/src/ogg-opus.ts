import { randomBytes } from 'node:crypto';

/**
 * Голосовое из браузера — в вид, который принимают мессенджеры.
 *
 * Chrome записывает голос в WebM, а Telegram и WhatsApp ждут голосовое
 * в Ogg. Кодек при этом один и тот же — Opus, — поэтому звук не
 * перекодируется: пакеты достаются из одной обёртки и кладутся в
 * другую. Отсюда и скорость (миллисекунды), и то, что на сервере не
 * нужен ffmpeg.
 *
 * Разбор WebM здесь узкий, ровно под то, что пишет MediaRecorder: одна
 * звуковая дорожка Opus, блоки без «шнуровки». Всё остальное — не
 * ошибка разбора, а ответ «не умею» (null): вызывающий скажет человеку,
 * что запись не подошла, вместо того чтобы отправить клиенту шум.
 */

const ID_SEGMENT = 0x18538067;
const ID_TRACKS = 0x1654ae6b;
const ID_TRACK_ENTRY = 0xae;
const ID_TRACK_NUMBER = 0xd7;
const ID_CODEC_ID = 0x86;
const ID_CODEC_PRIVATE = 0x63a2;
const ID_CLUSTER = 0x1f43b675;
const ID_BLOCK_GROUP = 0xa0;
const ID_BLOCK = 0xa1;
const ID_SIMPLE_BLOCK = 0xa3;

/** В эти элементы заходим, остальные перешагиваем целиком. */
const MASTERS = new Set([ID_SEGMENT, ID_TRACKS, ID_TRACK_ENTRY, ID_CLUSTER, ID_BLOCK_GROUP]);

interface Vint {
  value: number;
  length: number;
  unknown: boolean;
}

/** Число переменной длины. У идентификатора метка длины остаётся, у размера — снимается. */
function vint(buf: Buffer, pos: number, keepMarker: boolean): Vint | null {
  const first = buf[pos];
  if (first === undefined || first === 0) return null;
  let length = 1;
  while (length <= 8 && !(first & (0x80 >> (length - 1)))) length += 1;
  if (length > 8 || pos + length > buf.length) return null;

  let value = keepMarker ? first : first & (0xff >> length);
  let ones = (first & (0xff >> length)) === (0xff >> length);
  for (let i = 1; i < length; i += 1) {
    const b = buf[pos + i]!;
    if (b !== 0xff) ones = false;
    value = value * 256 + b;
  }
  return { value, length, unknown: !keepMarker && ones };
}

export interface OpusTrack {
  /** Заголовок потока: число каналов, задержка, частота. */
  head: Buffer;
  packets: Buffer[];
}

/** Достать дорожку Opus из записи WebM. */
export function readWebmOpus(buf: Buffer): OpusTrack | null {
  let pos = 0;
  let track = -1;
  let head: Buffer | null = null;
  const packets: Buffer[] = [];

  // Текущая дорожка в описании: номер и кодек приходят отдельными
  // элементами, и какой из них первый — не оговорено.
  let entryNumber = -1;
  let entryCodec = '';
  let entryPrivate: Buffer | null = null;
  const closeEntry = () => {
    if (entryCodec === 'A_OPUS' && entryNumber >= 0 && track < 0) {
      track = entryNumber;
      head = entryPrivate;
    }
    entryNumber = -1;
    entryCodec = '';
    entryPrivate = null;
  };

  while (pos < buf.length) {
    const id = vint(buf, pos, true);
    if (!id) break;
    const size = vint(buf, pos + id.length, false);
    if (!size) break;
    const start = pos + id.length + size.length;

    if (MASTERS.has(id.value)) {
      if (id.value === ID_TRACK_ENTRY || id.value === ID_CLUSTER) closeEntry();
      pos = start;
      continue;
    }
    // Размер «неизвестен» бывает только у обёрток; у листа это мусор.
    if (size.unknown) return null;
    const end = start + size.value;
    if (end > buf.length) break; // запись оборвана: берём то, что успело записаться

    if (id.value === ID_TRACK_NUMBER) {
      entryNumber = buf.readUIntBE(start, Math.min(size.value, 6));
    } else if (id.value === ID_CODEC_ID) {
      entryCodec = buf.toString('latin1', start, end);
    } else if (id.value === ID_CODEC_PRIVATE) {
      entryPrivate = buf.subarray(start, end);
    } else if (id.value === ID_SIMPLE_BLOCK || id.value === ID_BLOCK) {
      const num = vint(buf, start, false);
      if (num && num.value === track) {
        const flags = buf[start + num.length + 2] ?? 0;
        // «Шнуровка» — несколько кадров в одном блоке. MediaRecorder так
        // не пишет, а разбирать её вслепую значит рисковать звуком.
        if (flags & 0x06) return null;
        const data = buf.subarray(start + num.length + 3, end);
        if (data.length) packets.push(data);
      }
    }
    pos = end;
  }
  closeEntry();

  if (track < 0 || !packets.length) return null;
  const given = head as Buffer | null;
  return {
    head: given && given.length >= 19 && given.toString('latin1', 0, 8) === 'OpusHead' ? given : defaultHead(),
    packets,
  };
}

/** Заголовок на случай, когда браузер его не записал: моно, 48 кГц, обычная задержка кодека. */
function defaultHead(): Buffer {
  const h = Buffer.alloc(19);
  h.write('OpusHead', 0, 'latin1');
  h[8] = 1; // версия
  h[9] = 1; // каналы
  h.writeUInt16LE(312, 10); // сколько отсчётов пропустить в начале
  h.writeUInt32LE(48000, 12);
  return h;
}

/** Сколько отсчётов (при 48 кГц) в пакете Opus: написано в его первом байте. */
export function opusSamples(packet: Buffer): number {
  const toc = packet[0] ?? 0;
  const config = toc >> 3;
  const frame =
    config < 12 ? [480, 960, 1920, 2880][config & 3]!
    : config < 16 ? [480, 960][config & 1]!
    : [120, 240, 480, 960][config & 3]!;
  const code = toc & 3;
  const count = code === 0 ? 1 : code === 3 ? (packet[1] ?? 0) & 0x3f : 2;
  return frame * count;
}

const CRC = (() => {
  const t = new Uint32Array(256);
  for (let i = 0; i < 256; i += 1) {
    let r = i << 24;
    for (let k = 0; k < 8; k += 1) r = r & 0x80000000 ? (r << 1) ^ 0x04c11db7 : r << 1;
    t[i] = r >>> 0;
  }
  return t;
})();

function crc(page: Buffer): number {
  let c = 0;
  for (let i = 0; i < page.length; i += 1) c = ((c << 8) ^ CRC[((c >>> 24) ^ page[i]!) & 0xff]!) >>> 0;
  return c;
}

function page(serial: number, seq: number, flags: number, granule: bigint, packets: Buffer[]): Buffer {
  const lacing: number[] = [];
  for (const p of packets) {
    let left = p.length;
    while (left >= 255) { lacing.push(255); left -= 255; }
    lacing.push(left);
  }
  const header = Buffer.alloc(27 + lacing.length);
  header.write('OggS', 0, 'latin1');
  header[5] = flags;
  header.writeBigInt64LE(granule, 6);
  header.writeUInt32LE(serial, 14);
  header.writeUInt32LE(seq, 18);
  header[26] = lacing.length;
  for (let i = 0; i < lacing.length; i += 1) header[27 + i] = lacing[i]!;
  const out = Buffer.concat([header, ...packets]);
  out.writeUInt32LE(crc(out), 22);
  return out;
}

/** Собрать поток Ogg из пакетов Opus. */
export function writeOggOpus(track: OpusTrack, serial = randomBytes(4).readUInt32LE(0)): Buffer {
  const vendor = Buffer.from('rozmovio', 'latin1');
  const tags = Buffer.alloc(8 + 4 + vendor.length + 4);
  tags.write('OpusTags', 0, 'latin1');
  tags.writeUInt32LE(vendor.length, 8);
  vendor.copy(tags, 12);

  const pages = [page(serial, 0, 0x02, 0n, [track.head]), page(serial, 1, 0, 0n, [tags])];
  let seq = 2;
  let granule = 0n;
  let batch: Buffer[] = [];
  let segments = 0;

  const flush = (last: boolean) => {
    if (!batch.length) return;
    pages.push(page(serial, seq, last ? 0x04 : 0, granule, batch));
    seq += 1;
    batch = [];
    segments = 0;
  };

  track.packets.forEach((p, i) => {
    const need = Math.floor(p.length / 255) + 1;
    // Страница вмещает 255 отрезков; секунда звука на страницу — так
    // плеер начинает играть сразу и точно показывает длительность.
    if (segments + need > 255 || batch.length >= 50) flush(false);
    batch.push(p);
    segments += need;
    granule += BigInt(opusSamples(p));
    if (i === track.packets.length - 1) flush(true);
  });
  return Buffer.concat(pages);
}

/** Запись WebM/Opus — в Ogg/Opus. null, если это не такая запись. */
export function webmOpusToOgg(webm: Buffer): { ogg: Buffer; seconds: number } | null {
  const track = readWebmOpus(webm);
  if (!track) return null;
  const samples = track.packets.reduce((n, p) => n + opusSamples(p), 0);
  return { ogg: writeOggOpus(track), seconds: Math.round(samples / 48000) };
}
