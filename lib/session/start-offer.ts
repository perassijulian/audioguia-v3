export type StartAction = "start" | "continue" | "restart";

export interface StartOffer {
  note: string | null;
  // The first one is the suggested one.
  actions: readonly StartAction[];
}

function resumeNote(heardCount: number, pointCount: number): string {
  if (pointCount === 1) return "no vuelve a sonar solo, pero podés repetirlo a mano";
  if (heardCount === pointCount) return "ninguno suena solo, pero podés repetirlos a mano";
  return heardCount === 1
    ? "ese no vuelve a sonar solo, pero podés repetirlo a mano"
    : "esos no vuelven a sonar solos, pero podés repetirlos a mano";
}

export function startOffer(heardCount: number, pointCount: number): StartOffer {
  if (heardCount === 0) return { note: null, actions: ["start"] };

  const noun = pointCount === 1 ? "punto" : "puntos";
  return {
    note: `Escuchaste ${heardCount} de ${pointCount} ${noun}. Si continuás, ${resumeNote(heardCount, pointCount)}.`,
    // Everything counts as heard as soon as the last audio starts, so continuing stays available.
    actions: heardCount < pointCount ? ["continue", "restart"] : ["restart", "continue"],
  };
}
