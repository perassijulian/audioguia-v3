import { PassThrough } from "node:stream";
import { describe, expect, it } from "vitest";
import { askFresh } from "./prompt";

const QUESTION = "Aprobás? ";

function fakeTerminal() {
  const input = new PassThrough();
  const output = new PassThrough();
  let shown = "";
  output.on("data", (chunk) => (shown += String(chunk)));
  /** Escribe recién cuando la pregunta está en pantalla. */
  const answer = async (text: string) => {
    while (!shown.includes(QUESTION)) await new Promise((resolve) => setTimeout(resolve, 5));
    shown = "";
    input.write(text);
  };
  return { input, output, answer };
}

describe("askFresh", () => {
  it("ignores what was typed before the question", async () => {
    const { input, output, answer } = fakeTerminal();
    input.write("si\nsi\nsi");
    const [reply] = await Promise.all([askFresh(QUESTION, { input, output }), answer("no\n")]);
    expect(reply).toBe("no");
  });

  it("ignores the lines pasted after an answer", async () => {
    const { input, output, answer } = fakeTerminal();
    const [first] = await Promise.all([
      askFresh(QUESTION, { input, output }),
      answer("si\nsi\nsi\n"),
    ]);
    const [second] = await Promise.all([askFresh(QUESTION, { input, output }), answer("no\n")]);
    expect([first, second]).toEqual(["si", "no"]);
  });

  it("is null when the terminal closes, before or during the question", async () => {
    const closed = fakeTerminal();
    closed.input.end();
    expect(await askFresh(QUESTION, closed)).toBeNull();

    const { input, output, answer } = fakeTerminal();
    const asking = askFresh(QUESTION, { input, output });
    await answer("");
    input.end();
    expect(await asking).toBeNull();
  });

  it.each(["\u0003", "\u0004"])("is null when %j was pending", async (key) => {
    const { input, output } = fakeTerminal();
    input.write(key);
    expect(await askFresh(QUESTION, { input, output })).toBeNull();
  });
});
