// Capa III, en kbps. El índice 0 es "libre" y el 15, inválido: no se aceptan.
const BITRATES_MPEG1 = [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320];
const BITRATES_MPEG2 = [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160];
/** Por versión, según los bits del encabezado: 0 es MPEG-2.5, 2 es MPEG-2 y 3 es MPEG-1. */
const SAMPLE_RATES: Record<number, number[]> = {
  0: [11025, 12000, 8000],
  2: [22050, 24000, 16000],
  3: [44100, 48000, 32000],
};
const HEADER_BYTES = 4;
const ID3_HEADER_BYTES = 10;

interface Frame {
  bytes: number;
  seconds: number;
  /** Dónde iría la marca de un cuadro que describe el archivo en vez de sonar. */
  infoAt: number;
}

function frameAt(data: Uint8Array, at: number): Frame | null {
  if (at + HEADER_BYTES > data.length) return null;
  const [sync, second, third, fourth] = data.subarray(at, at + HEADER_BYTES);
  const version = (second >> 3) & 3;
  const isLayer3 = ((second >> 1) & 3) === 1;
  if (sync !== 0xff || second >> 5 !== 7 || !isLayer3) return null;

  const isMpeg1 = version === 3;
  const kbps = (isMpeg1 ? BITRATES_MPEG1 : BITRATES_MPEG2)[third >> 4];
  const sampleRate = SAMPLE_RATES[version]?.[(third >> 2) & 3];
  if (!kbps || !sampleRate) return null;

  const samples = isMpeg1 ? 1152 : 576;
  const padding = (third >> 1) & 1;
  const isMono = fourth >> 6 === 3;
  const sideInfoBytes = isMpeg1 ? (isMono ? 17 : 32) : isMono ? 9 : 17;
  return {
    bytes: Math.floor(((samples / 8) * kbps * 1000) / sampleRate) + padding,
    seconds: samples / sampleRate,
    infoAt: at + HEADER_BYTES + sideInfoBytes,
  };
}

const hasText = (data: Uint8Array, at: number, text: string) =>
  at + text.length <= data.length && [...text].every((char, i) => data[at + i] === char.charCodeAt(0));

function id3BytesAt(data: Uint8Array, at: number): number {
  if (!hasText(data, at, "ID3") || at + ID3_HEADER_BYTES > data.length) return 0;
  const size = data.subarray(at + 6, at + ID3_HEADER_BYTES);
  return ID3_HEADER_BYTES + size.reduce((total, byte) => total * 128 + (byte & 0x7f), 0);
}

/** Un encabezado puede aparecer por casualidad: cuenta si atrás viene otro cuadro o el final. */
function isConfirmed(data: Uint8Array, at: number, { bytes }: Frame): boolean {
  const next = at + bytes;
  return next === data.length || frameAt(data, next) !== null;
}

/** Ni la lectura más rápida pasa de 25 caracteres por segundo: con menos, el audio está cortado. */
const MIN_S_PER_CHARACTER = 1 / 25;

/** La duración de un MP3 que lee `text` entero. */
export function spokenDurationS(data: Uint8Array, text: string): number {
  const seconds = mp3DurationS(data);
  if (seconds < text.length * MIN_S_PER_CHARACTER) {
    throw new Error(`El audio está cortado: dura ${seconds.toFixed(2)} s`);
  }
  return seconds;
}

/** Suma lo que dura cada cuadro del archivo. No usa lo que el archivo dice de sí mismo. */
export function mp3DurationS(data: Uint8Array): number {
  let seconds = 0;
  let isInSync = false;
  let at = 0;

  while (at < data.length) {
    const tagBytes = id3BytesAt(data, at);
    if (tagBytes > 0) {
      at += tagBytes;
      continue;
    }
    const frame = frameAt(data, at);
    const fits = frame !== null && at + frame.bytes <= data.length;
    if (fits && (isInSync || isConfirmed(data, at, frame))) {
      const isInfo = hasText(data, frame.infoAt, "Xing") || hasText(data, frame.infoAt, "Info");
      if (!isInfo) seconds += frame.seconds;
      at += frame.bytes;
      isInSync = true;
      continue;
    }
    if (seconds === 0) break;
    isInSync = false;
    at += 1;
  }

  if (seconds === 0) throw new Error("El archivo no es un MP3 que se pueda medir");
  return seconds;
}
