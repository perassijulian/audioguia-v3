import { drawWithChromium } from "../lib/map/draw-background";
import { runGenerateMapImage } from "../lib/map/generate-image";

runGenerateMapImage(process.argv.slice(2), {
  root: process.cwd(),
  env: process.env,
  print: (text) => console.log(text),
  printError: (text) => console.error(text),
  drawBackground: drawWithChromium(),
}).then((exitCode) => {
  process.exitCode = exitCode;
});
