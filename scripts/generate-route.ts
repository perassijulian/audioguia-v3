import { runGenerateRoute } from "../lib/route/generate";

runGenerateRoute(process.argv.slice(2), {
  root: process.cwd(),
  env: process.env,
  print: (text) => console.log(text),
  printError: (text) => console.error(text),
  fetchFn: fetch,
}).then((exitCode) => {
  process.exitCode = exitCode;
});
