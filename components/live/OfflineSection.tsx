import { useRef } from "react";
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
    <section className="flex flex-col gap-2 text-lg">
      <h3 ref={headingRef} tabIndex={-1} className="font-display text-2xl font-semibold">
        Sin conexión
      </h3>
      <p>
        Podés descargar el recorrido y hacerlo sin datos. En este dispositivo quedan guardados los
        audios y las pantallas. Sin conexión, el fondo del mapa puede faltar.
      </p>
      <div role="status">
        {text && <p className="border-l-8 border-channel bg-surface p-3">{text}</p>}
      </div>
      {/* Outside the status: reading every step aloud would be noise. */}
      {status.type === "downloading" && (
        <div className="flex flex-col gap-1">
          <progress
            aria-label="Avance de la descarga"
            className="h-3 w-full accent-beacon"
            // Without a value it shows that it is working, until the total is known.
            value={status.totalBytes === 0 ? undefined : status.savedBytes}
            max={status.totalBytes === 0 ? undefined : status.totalBytes}
          />
          <p className="text-muted">{progressText(status)}</p>
        </div>
      )}
      {action && (
        <button
          type="button"
          className="min-h-12 self-start rounded-lg border-2 border-channel bg-surface px-4 font-semibold"
          onClick={runAction}
        >
          {action.label}
        </button>
      )}
    </section>
  );
}
