import { describe, expect, it, vi } from "vitest";
import { createElevenLabsProvider } from "./elevenlabs";
import { ProviderError } from "./provider";

const KEY = "clave-inventada-0123456789abcdef";
const VOICE = { voice: "voz/1", model: "eleven_x", settings: { stability: 0.4 } };

const providerWith = (respond: () => Promise<Response>) => {
  const fetchFn = vi.fn<typeof fetch>(respond);
  return { fetchFn, provider: createElevenLabsProvider({ apiKey: KEY, fetchFn }) };
};

const failureOf = async (respond: () => Promise<Response>): Promise<ProviderError> => {
  const { fetchFn, provider } = providerWith(respond);
  const error = await provider.synthesize("Hola.", VOICE).catch((reason: unknown) => reason);
  expect(error).toBeInstanceOf(ProviderError);
  expect(fetchFn).toHaveBeenCalledTimes(1);
  return error as ProviderError;
};

const jsonError = (status: number, body: unknown) => async () =>
  new Response(JSON.stringify(body), { status, headers: { "x-secreto": "encabezado" } });

/** Todo lo que podría terminar en una pantalla. */
const everythingIn = (error: Error) =>
  [String(error), error.stack, JSON.stringify(error), String(error.cause)].join("\n");

describe("ElevenLabs", () => {
  it("asks for the audio once and returns its bytes", async () => {
    const { fetchFn, provider } = providerWith(async () => new Response(Uint8Array.from([1, 2, 3])));
    expect(await provider.synthesize("Hola.", VOICE)).toEqual(Uint8Array.from([1, 2, 3]));

    expect(fetchFn).toHaveBeenCalledTimes(1);
    const [url, init] = fetchFn.mock.calls[0];
    expect(url).toBe(
      "https://api.elevenlabs.io/v1/text-to-speech/voz%2F1?output_format=mp3_44100_128",
    );
    expect(init).toMatchObject({
      method: "POST",
      headers: { "xi-api-key": KEY, "content-type": "application/json" },
      // Una redirección mandaría la clave a otro sitio.
      redirect: "error",
      signal: expect.any(AbortSignal),
    });
    expect(JSON.parse(String(init?.body))).toEqual({
      text: "Hola.",
      model_id: "eleven_x",
      voice_settings: { stability: 0.4 },
    });
  });

  it("shows the reason of a rejected request, which costs nothing", async () => {
    const detail = { type: "authentication_error", code: "invalid_api_key", message: "Bad key" };
    const error = await failureOf(jsonError(401, { detail }));
    expect(error.message).toBe("ElevenLabs respondió 401 (invalid_api_key): Bad key");
    expect(error.mayHaveCharged).toBe(false);
  });

  it("shows validation problems", async () => {
    const detail = [{ loc: ["body", "text"], msg: "field required", type: "missing" }];
    const error = await failureOf(jsonError(422, { detail }));
    expect(error.message).toBe("ElevenLabs respondió 422: field required");
  });

  it.each([500, 502, 503, 408])("may have charged after a %i", async (status) => {
    expect((await failureOf(jsonError(status, {}))).mayHaveCharged).toBe(true);
  });

  it.each([
    ["complete", { detail: { code: KEY, message: `Key ${KEY} is wrong` } }],
    ["as the only text", { detail: KEY }],
    ["in part", { detail: { message: `Key ${KEY.slice(0, 12)}... or ...${KEY.slice(-8)}` } }],
    ["cut by the length limit", { detail: { message: `${"x ".repeat(145)}${KEY}` } }],
  ])("hides the key when the provider sends it back %s", async (_name, body) => {
    const shown = everythingIn(await failureOf(jsonError(400, body)));
    for (let i = 0; i + 8 <= KEY.length; i++) expect(shown).not.toContain(KEY.slice(i, i + 8));
    expect(shown).not.toContain("encabezado");
  });

  it("does not print control characters or a page of HTML", async () => {
    const control = await failureOf(jsonError(400, { detail: { message: "a\u001b[2Jb" } }));
    expect(control.message).toContain("a\\u{1b}[2Jb");
    const html = await failureOf(async () => new Response("<html>mucho</html>", { status: 502 }));
    expect(html.message).toBe("ElevenLabs respondió 502");
  });

  it("does not repeat what the network error says, and it may have charged", async () => {
    const error = await failureOf(async () => {
      throw new TypeError(`"${KEY}" is an invalid header value`, {
        cause: Object.assign(new Error(KEY), { code: "ECONNRESET" }),
      });
    });
    expect(error.message).toBe("No hubo respuesta completa de ElevenLabs (ECONNRESET)");
    expect(error.mayHaveCharged).toBe(true);
    expect(everythingIn(error)).not.toContain(KEY);
  });

  it("may have charged when the download is cut", async () => {
    const error = await failureOf(async () => {
      const body = new ReadableStream({ start: (stream) => stream.error(new Error("cut")) });
      return new Response(body);
    });
    expect(error.mayHaveCharged).toBe(true);
  });

  it.each(["", " ", "con espacio", "clave\n", "ñandú"])("rejects the key %j without using it", (apiKey) => {
    const fetchFn = vi.fn<typeof fetch>();
    expect(() => createElevenLabsProvider({ apiKey, fetchFn })).toThrow(/^ELEVENLABS_API_KEY [^"]*$/);
    expect(fetchFn).not.toHaveBeenCalled();
  });
});
