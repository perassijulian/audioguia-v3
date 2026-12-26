import { createElevenLabsProvider } from "../lib/audio/elevenlabs";
import { runGenerateAudio } from "../lib/audio/generate";
import { localDate } from "./local-date";
import { askFresh } from "./prompt";

const isInteractive = Boolean(process.stdin.isTTY && process.stdout.isTTY);

runGenerateAudio(process.argv.slice(2), {
  root: process.cwd(),
  env: process.env,
  date: localDate(),
  print: (text) => console.log(text),
  printError: (text) => console.error(text),
  ask: isInteractive
    ? (question) => askFresh(question, { input: process.stdin, output: process.stdout })
    : null,
  createProvider: (apiKey) => createElevenLabsProvider({ apiKey }),
}).then((exitCode) => {
  process.exitCode = exitCode;
});
