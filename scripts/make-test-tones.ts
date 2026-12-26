import { mkdirSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileHash, shortHash } from "../lib/content/hashes";
import { type AudioEntry, TEST_TONE_VOICE } from "../lib/content/schema";

const TOUR_SLUG = "dev-test";
const POINT_IDS = ["01-uno", "02-dos", "03-tres"];

const SAMPLE_RATE = 8000;
const BYTES_PER_SAMPLE = 2;
const HEADER_BYTES = 44;
const DURATION_S = 20;
const GROUP_PERIOD_S = 2;
const BEEP_S = 0.15;
const SILENCE_S = 0.15;
const FREQUENCY_HZ = 880;
const AMPLITUDE = 0.5 * 32767;

function beepSamples(beepsPerGroup: number): Int16Array {
  const groupPeriod = GROUP_PERIOD_S * SAMPLE_RATE;
  const beepPeriod = Math.round((BEEP_S + SILENCE_S) * SAMPLE_RATE);
  const beepLength = Math.round(BEEP_S * SAMPLE_RATE);

  return Int16Array.from({ length: DURATION_S * SAMPLE_RATE }, (_, i) => {
    const inGroup = i % groupPeriod;
    const isBeep = inGroup < beepsPerGroup * beepPeriod && inGroup % beepPeriod < beepLength;
    return isBeep ? AMPLITUDE * Math.sin((2 * Math.PI * FREQUENCY_HZ * i) / SAMPLE_RATE) : 0;
  });
}

function encodeWav(samples: Int16Array): Buffer {
  const dataBytes = samples.length * BYTES_PER_SAMPLE;
  const wav = Buffer.alloc(HEADER_BYTES + dataBytes);
  wav.write("RIFF", 0, "latin1");
  wav.writeUInt32LE(HEADER_BYTES - 8 + dataBytes, 4);
  wav.write("WAVEfmt ", 8, "latin1");
  wav.writeUInt32LE(16, 16); // tamaño del bloque fmt
  wav.writeUInt16LE(1, 20); // PCM
  wav.writeUInt16LE(1, 22); // mono
  wav.writeUInt32LE(SAMPLE_RATE, 24);
  wav.writeUInt32LE(SAMPLE_RATE * BYTES_PER_SAMPLE, 28);
  wav.writeUInt16LE(BYTES_PER_SAMPLE, 32);
  wav.writeUInt16LE(BYTES_PER_SAMPLE * 8, 34);
  wav.write("data", 36, "latin1");
  wav.writeUInt32LE(dataBytes, 40);
  samples.forEach((sample, i) => wav.writeInt16LE(sample, HEADER_BYTES + i * BYTES_PER_SAMPLE));
  return wav;
}

const audioDir = path.join("public/audio", TOUR_SLUG);
mkdirSync(audioDir, { recursive: true });
for (const name of readdirSync(audioDir).filter((file) => file.endsWith(".wav"))) {
  rmSync(path.join(audioDir, name));
}

const points: Record<string, AudioEntry> = {};
POINT_IDS.forEach((id, i) => {
  const samples = beepSamples(i + 1);
  const wav = encodeWav(samples);
  const hash = fileHash(wav);
  const file = `audio/${TOUR_SLUG}/${id}.${shortHash(hash)}.wav`;
  writeFileSync(path.join("public", file), wav);
  points[id] = {
    file,
    // Sin guion ni voz que describir, los dos hashes son el del archivo.
    hash,
    fileHash: hash,
    durationS: samples.length / SAMPLE_RATE,
    voice: TEST_TONE_VOICE,
    model: "none",
    settings: {},
  };
});

const audioJson = path.join("content/tours", TOUR_SLUG, "audio.json");
writeFileSync(audioJson, `${JSON.stringify({ points }, null, 2)}\n`);
console.log(`${POINT_IDS.length} tones written to ${audioDir}`);
