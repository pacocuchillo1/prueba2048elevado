/** Contenedor MP4 mínimo: una sola pista H.264, sin audio y a fotogramas constantes. */
const text = (value) => [...value].map((char) => char.charCodeAt(0));
const u16 = (value) => [(value >> 8) & 255, value & 255];
const u32 = (value) => [...u16(value >>> 16), ...u16(value & 65535)];
const zeros = (count) => new Array(count).fill(0);
const MATRIX = [65536, 0, 0, 0, 65536, 0, 0, 0, 0x40000000].flatMap(u32);

function box(type, ...parts) {
  const body = parts.flatMap((part) => (part instanceof Uint8Array ? [...part] : part));
  return [...u32(body.length + 8), ...text(type), ...body];
}
const full = (type, flags, ...parts) => box(type, u32(flags), ...parts);

/** Códigos de color de la norma, por su nombre en WebCodecs. */
const PRIMARIES = { bt709: 1, bt470bg: 5, smpte170m: 6 };
const TRANSFER = { bt709: 1, smpte170m: 6, 'iec61966-2-1': 13 };
const COEFFICIENTS = { bt709: 1, bt470bg: 5, smpte170m: 6 };

/**
 * @param samples [{ data: Uint8Array, key: boolean }] en orden
 * @param config `decoderConfig` del codificador: trae el avcC y el color
 */
export function buildMp4({ width, height, fps, samples, config }) {
  const { length: count } = samples;
  const { primaries, transfer, matrix, fullRange } = config.colorSpace ?? {};
  const color = box('colr', text('nclx'), u16(PRIMARIES[primaries] ?? 1), u16(TRANSFER[transfer] ?? 1), u16(COEFFICIENTS[matrix] ?? 1), [fullRange ? 128 : 0]);
  const avc1 = box(
    'avc1', zeros(6), u16(1), zeros(16), u16(width), u16(height), u32(0x480000), u32(0x480000), zeros(4), u16(1), zeros(32), u16(24), u16(65535),
    box('avcC', new Uint8Array(config.description)), color,
  );
  const keys = samples.flatMap(({ key }, i) => (key ? [i + 1] : []));
  const head = box('ftyp', text('isom'), u32(512), text('isomiso2avc1mp41'));
  /** El índice mide lo mismo sea cual sea el desplazamiento: se calcula dos veces. */
  const index = (offset) => box(
    'moov',
    full('mvhd', 0, zeros(8), u32(fps), u32(count), u32(65536), u16(256), zeros(10), MATRIX, zeros(24), u32(2)),
    box(
      'trak',
      full('tkhd', 3, zeros(8), u32(1), zeros(4), u32(count), zeros(16), MATRIX, u32(width * 65536), u32(height * 65536)),
      box(
        'mdia',
        full('mdhd', 0, zeros(8), u32(fps), u32(count), u16(0x55c4), u16(0)),
        full('hdlr', 0, zeros(4), text('vide'), zeros(12), text('video'), [0]),
        box(
          'minf',
          full('vmhd', 1, zeros(8)),
          box('dinf', full('dref', 0, u32(1), full('url ', 1))),
          box(
            'stbl',
            full('stsd', 0, u32(1), avc1),
            full('stts', 0, u32(1), u32(count), u32(1)),
            full('stss', 0, u32(keys.length), keys.flatMap(u32)),
            full('stsc', 0, u32(1), u32(1), u32(count), u32(1)),
            full('stsz', 0, u32(0), u32(count), samples.flatMap(({ data }) => u32(data.length))),
            full('stco', 0, u32(1), u32(offset)),
          ),
        ),
      ),
    ),
  );
  const moov = index(head.length + index(0).length + 8);
  const size = samples.reduce((sum, { data }) => sum + data.length, 8);
  return new Blob([new Uint8Array([...head, ...moov, ...u32(size), ...text('mdat')]), ...samples.map(({ data }) => data)], { type: 'video/mp4' });
}
