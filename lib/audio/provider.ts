import type { AudioSettings } from "../content/schema";

export interface VoiceConfig {
  /** Id de la voz en el proveedor. */
  voice: string;
  model: string;
  settings: AudioSettings;
}

export interface VoiceProvider {
  /** Devuelve un MP3. Hace un solo pedido: reintentar podría cobrar dos veces. */
  synthesize(text: string, voice: VoiceConfig): Promise<Uint8Array>;
}

/** Su mensaje se puede mostrar: no lleva la clave ni el error original. */
export class ProviderError extends Error {
  constructor(
    message: string,
    readonly mayHaveCharged: boolean,
  ) {
    super(message);
    this.name = "ProviderError";
  }
}
