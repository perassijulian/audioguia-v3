import { z } from "zod";
import { pastDate, text } from "../content/fields";
import { isPlaceholderVoice } from "../content/schema";
import { elevenLabsSettingsSchema } from "./elevenlabs";
import { readJsonFile } from "./json-file";

export const CONFIG_FILE = "content/voice.json";

const toComplete = "falta completarlo";

const configSchema = z.strictObject({
  voice: z
    .string({ error: toComplete })
    .trim()
    .min(1, toComplete)
    .refine((voice) => !isPlaceholderVoice(voice), "es una voz de prueba"),
  model: z.string({ error: toComplete }).trim().min(1, toComplete),
  settings: elevenLabsSettingsSchema,
  budgetUsd: z.number().positive(),
  /** Lo ya pagado de la suscripción, en total. Se carga a mano. */
  subscriptionPaidUsd: z.number({ error: toComplete }).nonnegative(),
  pricing: z.strictObject({
    source: text,
    checkedOn: pastDate,
    usdPer1000Characters: z.record(z.string(), z.number().positive()),
  }),
});

export type AudioConfig = z.output<typeof configSchema>;

export const readConfig = (root: string): Promise<AudioConfig> =>
  readJsonFile(configSchema, root, CONFIG_FILE);
