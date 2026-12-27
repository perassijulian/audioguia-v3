import { useRef } from "react";
import { Button } from "@/components/ui/Button";
import type { OfflineStatus } from "@/lib/browser/tour-download";
import { offlineNotice, progressText } from "@/lib/session/offline-notice";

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
      {status.type !== "unsupported" && <p>El fondo del mapa puede faltar.</p>}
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
            className="h-3 w-full accent-channel"
            // Without a value it shows that it is working, until the total is known.
            value={status.totalBytes === 0 ? undefined : status.savedBytes}
            max={status.totalBytes === 0 ? undefined : status.totalBytes}
          />
          <p className="text-muted">{progressText(status)}</p>
        </div>
      )}
      {action && (
        <Button variant="secondary" className="mt-2" onClick={runAction}>
          {action.label}
        </Button>
      )}
    </>
  );
}
