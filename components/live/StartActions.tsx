import type { StartAction } from "@/lib/session/start-offer";

const LABEL_BY_ACTION: Readonly<Record<StartAction, string>> = {
  start: "Empezar",
  continue: "Continuar",
  restart: "Empezar de nuevo",
};

const BUTTON = "min-h-16 w-full rounded-xl px-4 text-xl font-bold disabled:opacity-50";
const MAIN = `${BUTTON} bg-beacon text-white`;
const SECONDARY = `${BUTTON} border-2 border-channel bg-surface`;

interface StartActionsProps {
  actions: readonly StartAction[];
  isReady: boolean;
  onStart: () => void;
  onContinue: () => void;
}

export function StartActions({ actions, isReady, onStart, onContinue }: StartActionsProps) {
  return (
    <div className="sticky bottom-0 -mx-4 mt-auto flex flex-col gap-2 border-t-2 border-line bg-background p-4">
      {actions.map((action, i) => (
        <button
          key={action}
          type="button"
          className={i === 0 ? MAIN : SECONDARY}
          disabled={!isReady}
          onClick={action === "continue" ? onContinue : onStart}
        >
          {LABEL_BY_ACTION[action]}
        </button>
      ))}
    </div>
  );
}
