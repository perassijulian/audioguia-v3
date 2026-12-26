import type { VoiceProvider } from "./provider";

const CHARACTERS_PER_S = 15;
/** Un cuadro en silencio: MPEG-1 capa III, 128 kbps, 44100 Hz, mono. */
const SILENT_FRAME = new Uint8Array(417);
SILENT_FRAME.set([0xff, 0xfb, 0x90, 0xc0]);
const FRAME_S = 1152 / 44100;

/** Lo reconoce por su contenido: que una entrada diga que es de prueba no alcanza. */
export const isFakeAudio = (mp3: Uint8Array) =>
  mp3.length > 0 &&
  mp3.length % SILENT_FRAME.length === 0 &&
  mp3.every((byte, i) => byte === SILENT_FRAME[i % SILENT_FRAME.length]);

/** Silencio, con un largo parecido al de leer el texto. No llama a nadie ni cuesta nada. */
export const createFakeProvider = (): VoiceProvider => ({
  async synthesize(text) {
    const frames = Math.max(2, Math.round(text.length / CHARACTERS_PER_S / FRAME_S));
    const mp3 = new Uint8Array(frames * SILENT_FRAME.length);
    for (let i = 0; i < frames; i++) mp3.set(SILENT_FRAME, i * SILENT_FRAME.length);
    return mp3;
  },
});
