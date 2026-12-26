import { z } from "zod";
import { visible } from "../content/visible";
import { ProviderError, type VoiceProvider } from "./provider";

// https://elevenlabs.io/docs/api-reference/text-to-speech/convert (consultada el 2026-12-26)
const ENDPOINT = "https://api.elevenlabs.io/v1/text-to-speech";
const OUTPUT_FORMAT = "mp3_44100_128";
const TIMEOUT_MS = 180_000;

const MAX_REASON_LENGTH = 300;
const MIN_KEY_PIECE = 6;
const PRINTABLE = /^[\x21-\x7e]+$/;

/** `voice_settings` de la API. Una clave mal escrita se rechaza antes de gastar. */
export const elevenLabsSettingsSchema = z.strictObject({
  stability: z.number().optional(),
  similarity_boost: z.number().optional(),
  style: z.number().optional(),
  use_speaker_boost: z.boolean().optional(),
  speed: z.number().optional(),
});

const reasonSchema = z.object({
  code: z.string().optional().catch(undefined),
  message: z.string().optional().catch(undefined),
});
const errorBodySchema = z.object({
  detail: z.union([
    z.string().transform((message) => ({ code: undefined, message })),
    z
      .array(z.object({ msg: z.string() }))
      .transform((problems) => ({
        code: undefined,
        message: problems.map(({ msg }) => msg).join("; "),
      })),
    reasonSchema,
  ]),
});

/** Saca la clave y cualquier pedazo reconocible de ella. */
function withoutKey(text: string, key: string): string {
  let result = "";
  let at = 0;
  while (at < text.length) {
    let length = 0;
    while (at + length < text.length && key.includes(text.slice(at, at + length + 1))) length++;
    result += length >= MIN_KEY_PIECE ? "[clave oculta]" : text[at];
    at += length >= MIN_KEY_PIECE ? length : 1;
  }
  return result;
}

async function reasonOf(response: Response) {
  try {
    return errorBodySchema.parse(await response.json()).detail;
  } catch {
    return { code: undefined, message: undefined };
  }
}

async function describeRejection(response: Response, key: string): Promise<string> {
  const { code, message } = await reasonOf(response);
  const show = (text: string) => visible(withoutKey(text, key).slice(0, MAX_REASON_LENGTH));
  const status = `ElevenLabs respondió ${response.status}${code ? ` (${show(code)})` : ""}`;
  return message ? `${status}: ${show(message)}` : status;
}

/**
 * La documentación no dice si un pedido fallido se cobra. Un 4xx se rechaza antes de generar; en
 * todo lo demás se supone que sí.
 */
const mayHaveCharged = (status: number) => status < 400 || status >= 500 || status === 408;

/** Solo el código: el mensaje de un error de red puede llevar los encabezados. */
function networkErrorCode(error: unknown): string {
  if (!(error instanceof Error)) return "sin detalle";
  const code = (error.cause as { code?: unknown } | undefined)?.code;
  return typeof code === "string" && /^[A-Z_]{1,40}$/.test(code) ? code : error.name;
}

export function createElevenLabsProvider({
  apiKey,
  fetchFn = fetch,
}: {
  apiKey: string;
  fetchFn?: typeof fetch;
}): VoiceProvider {
  if (!PRINTABLE.test(apiKey)) {
    throw new Error("ELEVENLABS_API_KEY está vacía o tiene espacios u otros caracteres inválidos");
  }

  return {
    async synthesize(text, { voice, model, settings }) {
      try {
        const response = await fetchFn(
          `${ENDPOINT}/${encodeURIComponent(voice)}?output_format=${OUTPUT_FORMAT}`,
          {
            method: "POST",
            headers: { "xi-api-key": apiKey, "content-type": "application/json" },
            body: JSON.stringify({ text, model_id: model, voice_settings: settings }),
            redirect: "error",
            signal: AbortSignal.timeout(TIMEOUT_MS),
          },
        );
        if (response.ok) return new Uint8Array(await response.arrayBuffer());
        const { status } = response;
        throw new ProviderError(await describeRejection(response, apiKey), mayHaveCharged(status));
      } catch (error) {
        if (error instanceof ProviderError) throw error;
        const code = networkErrorCode(error);
        throw new ProviderError(`No hubo respuesta completa de ElevenLabs (${code})`, true);
      }
    },
  };
}
