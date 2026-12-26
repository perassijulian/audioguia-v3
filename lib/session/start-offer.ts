export type StartAction = "start" | "continue" | "restart";

export interface StartOffer {
  note: string | null;
  // The first one is the suggested one.
  actions: readonly StartAction[];
}

export function startOffer(heardCount: number, pointCount: number): StartOffer {
  if (heardCount === 0) return { note: null, actions: ["start"] };

  const count = `Escuchaste ${heardCount} de ${pointCount} puntos.`;
  // Everything counts as heard as soon as the last audio starts, so continuing stays available.
  return heardCount < pointCount
    ? {
        note: `${count} Si continuás, esos no vuelven a sonar solos, pero podés repetirlos a mano.`,
        actions: ["continue", "restart"],
      }
    : {
        note: `${count} Si continuás, ninguno suena solo, pero podés repetirlos a mano.`,
        actions: ["restart", "continue"],
      };
}
