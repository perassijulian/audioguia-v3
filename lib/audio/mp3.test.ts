import { describe, expect, it } from "vitest";
import { createFakeProvider } from "./fake";
import { mp3DurationS } from "./mp3";

/** MPEG-1, 128 kbps, 44100 Hz, mono: 417 bytes y 1152 muestras. */
const HEADER = [0xff, 0xfb, 0x90, 0xc0];
const FRAME_BYTES = 417;
const FRAME_S = 1152 / 44100;

function frame(header = HEADER, bytes = FRAME_BYTES): Uint8Array {
  const data = new Uint8Array(bytes);
  data.set(header);
  return data;
}

function infoFrame(): Uint8Array {
  const data = frame();
  data.set(Buffer.from("Info"), 4 + 17);
  return data;
}

const id3 = (size: number) =>
  Uint8Array.from([...Buffer.from("ID3"), 4, 0, 0, 0, 0, size >> 7, size & 0x7f, ...Array(size).fill(0xff)]);

const join = (...parts: Uint8Array[]) => new Uint8Array(Buffer.concat(parts));
const frames = (count: number) => Array.from({ length: count }, () => frame());

describe("mp3DurationS", () => {
  it("adds up the samples of every frame", () => {
    expect(mp3DurationS(join(...frames(100)))).toBeCloseTo(100 * FRAME_S, 6);
  });

  it("counts frames with padding and with another bitrate", () => {
    const padded = frame([0xff, 0xfb, 0x92, 0xc0], FRAME_BYTES + 1);
    const half = frame([0xff, 0xfb, 0x50, 0xc0], 208);
    expect(mp3DurationS(join(padded, half, frame()))).toBeCloseTo(3 * FRAME_S, 6);
  });

  it("reads MPEG-2 frames", () => {
    const low = () => frame([0xff, 0xf3, 0x40, 0xc0], 104);
    expect(mp3DurationS(join(low(), low()))).toBeCloseTo((2 * 576) / 22050, 6);
  });

  it("skips tags, wherever they are, and the frame that only describes the file", () => {
    const tail = new Uint8Array(128);
    tail.set(Buffer.from("TAG"));
    const file = join(id3(300), infoFrame(), ...frames(10), id3(20), infoFrame(), ...frames(5), tail);
    expect(mp3DurationS(file)).toBeCloseTo(15 * FRAME_S, 6);
  });

  it("does not count a last frame that is cut", () => {
    expect(mp3DurationS(join(...frames(4), frame().slice(0, 200)))).toBeCloseTo(4 * FRAME_S, 6);
  });

  it("goes on after bytes that are not a frame", () => {
    const junk = Uint8Array.from([1, 2, 0xff, 3]);
    expect(mp3DurationS(join(...frames(4), junk, ...frames(2)))).toBeCloseTo(6 * FRAME_S, 6);
  });

  it.each([
    ["nothing", new Uint8Array()],
    ["JSON", new Uint8Array(Buffer.from('{"detail":"error"}'))],
    ["a header alone", Uint8Array.from(HEADER)],
    ["a header by chance", join(frame().slice(0, 50), new Uint8Array(1000))],
    ["a WAV", join(new Uint8Array(Buffer.from("RIFF....WAVE")), ...frames(3))],
    ["only the frame that describes the file", infoFrame()],
  ])("rejects %s", (_name, bytes) => {
    expect(() => mp3DurationS(bytes)).toThrow("no es un MP3");
  });

  it("measures what the fake provider makes, longer for a longer text", async () => {
    const voice = { voice: "fake", model: "fake", settings: {} };
    const synthesize = async (text: string) =>
      mp3DurationS(await createFakeProvider().synthesize(text, voice));
    expect(await synthesize("a".repeat(150))).toBeCloseTo(10, 1);
    expect(await synthesize("a".repeat(300))).toBeCloseTo(20, 1);
  });
});
