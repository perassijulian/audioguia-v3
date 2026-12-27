import { Button } from "@/components/ui/Button";
import type { StartAction } from "@/lib/session/start-offer";

const LABEL_BY_ACTION: Readonly<Record<StartAction, string>> = {
  start: "Empezar",
  continue: "Continuar",
  restart: "Empezar de nuevo",
};

interface StartActionsProps {
  actions: readonly StartAction[];
  isReady: boolean;
  onStart: () => void;
  onContinue: () => void;
}

export function StartActions({ actions, isReady, onStart, onContinue }: StartActionsProps) {
  return (
    <div className="sticky bottom-0 -mx-4 mt-auto flex flex-col gap-2 border-t border-line bg-background px-4 pt-4 pb-[calc(env(safe-area-inset-bottom)+1rem)]">
      {actions.map((action, i) => (
        <Button
          key={action}
          variant={i === 0 ? "primary" : "secondary"}
          disabled={!isReady}
          onClick={action === "continue" ? onContinue : onStart}
        >
          {LABEL_BY_ACTION[action]}
        </Button>
      ))}
    </div>
  );
}
