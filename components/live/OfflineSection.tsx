import { useRef } from "react";
import { Button } from "@/components/ui/Button";
import type { OfflineStatus } from "@/lib/browser/tour-download";
import { offlineNotice, progressText } from "@/lib/session/offline-notice";

// Nothing to add when there is no download, and after a failure the button needs the room.
const WITHOUT_MAP_NOTE: readonly OfflineStatus["type"][] = ["unsupported", "failed", "no-space"];

// The browser draws its own colors until every part has one: WebKit and Blink paint two inner parts,
// Firefox one over the element. Without a value the fill is hidden, or Firefox would show it full.
const PROGRESS = [
  "h-3 w-full appearance-none overflow-hidden rounded-full border border-line bg-surface",
  "[&::-webkit-progress-bar]:bg-surface",
  "[&::-webkit-progress-value]:bg-channel [&:indeterminate::-webkit-progress-value]:bg-transparent",
  "[&::-moz-progress-bar]:bg-channel [&:indeterminate::-moz-progress-bar]:bg-transparent",
].join(" ");

interface OfflineSectionProps {
  status: OfflineStatus;
  onDownload: () => void;
}

export function OfflineSection({ status, onDownload }: OfflineSectionProps) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  const { text, action } = offlineNotice(status.type);

  const runAction = () => {
    if (action?.type === "reload") {
      window.location.reload();
      return;
    }
    // The button goes away with the tap, and the focus would go with it.
    headingRef.current?.focus();
    onDownload();
  };

  return (
    <>
      <h2 ref={headingRef} tabIndex={-1} className="font-semibold">
        Descargalo para ir sin datos
      </h2>
      {!WITHOUT_MAP_NOTE.includes(status.type) && <p>El fondo del mapa puede faltar.</p>}
      {/* Always there, even empty: a status that arrives with its text may not be announced. */}
      <div role="status">
        {text && (
          <p className="mt-2 rounded-base border border-line bg-surface p-3">{text}</p>
        )}
      </div>
      {/* Outside the status: reading every step aloud would be noise. */}
      {status.type === "downloading" && (
        <div className="mt-2 flex flex-col gap-1">
          <progress
            aria-label="Avance de la descarga"
            className={PROGRESS}
            // Without a value until the total is known: the text below says that it is starting.
            value={status.totalBytes === 0 ? undefined : status.savedBytes}
            max={status.totalBytes === 0 ? undefined : status.totalBytes}
          />
          <p className="text-muted">{progressText(status)}</p>
        </div>
      )}
      {action && (
        <Button variant="secondary" className="mt-2 scroll-mb-14" onClick={runAction}>
          {action.label}
        </Button>
      )}
    </>
  );
}
