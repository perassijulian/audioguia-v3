import Link from "next/link";
import type { OfflineStatus } from "@/lib/browser/tour-download";
import { startOffer } from "@/lib/session/start-offer";
import { OfflineSection } from "./OfflineSection";
import { PreparationItem } from "./PreparationItem";
import { StartActions } from "./StartActions";

interface PreparationProps {
  slug: string;
  title: string;
  heardCount: number;
  pointCount: number;
  isReady: boolean;
  offlineStatus: OfflineStatus;
  onDownload: () => void;
  onStart: () => void;
  onContinue: () => void;
}

export function Preparation({
  slug,
  title,
  heardCount,
  pointCount,
  isReady,
  offlineStatus,
  onDownload,
  onStart,
  onContinue,
}: PreparationProps) {
  const { note, actions } = startOffer(heardCount, pointCount);

  return (
    <>
      <header className="mx-auto w-full max-w-xl px-4 pt-[env(safe-area-inset-top)]">
        <Link
          href={`/recorridos/${slug}`}
          className="inline-flex min-h-12 items-center text-lg underline underline-offset-4"
        >
          Volver al recorrido
        </Link>
        <p className="text-lg leading-snug text-muted">{title}</p>
        <h1 className="text-3xl leading-tight font-bold">Antes de salir</h1>
      </header>

      <main className="mx-auto flex w-full max-w-xl grow flex-col gap-4 px-4 pt-3">
        {note && (
          <section className="rounded-base border border-line bg-surface p-3 text-lg leading-snug">
            <h2 className="font-semibold">Ya empezaste este recorrido</h2>
            <p>{note}</p>
          </section>
        )}

        <ul className="flex flex-col gap-4">
          <PreparationItem icon="location">
            <h2 className="font-semibold">Permití tu ubicación</h2>
            <p>
              Así cada historia suena al llegar. No la guardamos ni la enviamos. Sin el permiso,
              podés escuchar cada punto a mano.
            </p>
          </PreparationItem>
          <PreparationItem icon="screen">
            <h2 className="font-semibold">Dejá la pantalla prendida</h2>
            <p>Si se bloquea, los puntos pueden no detectarse.</p>
          </PreparationItem>
          <PreparationItem icon="download">
            <OfflineSection status={offlineStatus} onDownload={onDownload} />
          </PreparationItem>
          <PreparationItem icon="privacy">
            {/* Pulled up to line up its text with the icon without a smaller target. */}
            <details className="-mt-2.5">
              <summary className="min-h-12 scroll-mb-14 cursor-pointer py-2.5 font-semibold">
                Más sobre tu privacidad
              </summary>
              <p>
                Tu ubicación se usa solo en este dispositivo, para que suenen las historias y para
                mostrarte en el mapa. El mapa se descarga de OpenStreetMap, que puede saber qué
                zona estás mirando.
              </p>
            </details>
          </PreparationItem>
        </ul>

        <StartActions
          actions={actions}
          isReady={isReady}
          onStart={onStart}
          onContinue={onContinue}
        />
      </main>
    </>
  );
}
