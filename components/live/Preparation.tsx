import Link from "next/link";
import { MountainHeader } from "@/components/tour/MountainHeader";

interface PreparationProps {
  slug: string;
  title: string;
  isReady: boolean;
  onStart: () => void;
}

export function Preparation({ slug, title, isReady, onStart }: PreparationProps) {
  return (
    <>
      <MountainHeader>
        <Link
          href={`/recorridos/${slug}`}
          className="flex min-h-12 items-center self-start text-lg underline"
        >
          Volver al recorrido
        </Link>
        <h1 className="font-display text-4xl leading-none font-bold">{title}</h1>
      </MountainHeader>

      <main className="mx-auto flex w-full max-w-xl grow flex-col gap-6 px-4 pt-2">
        <h2 className="font-display text-3xl font-semibold">Antes de empezar</h2>

        <section className="flex flex-col gap-2 text-lg">
          <h3 className="font-display text-2xl font-semibold">Tu ubicación</h3>
          <p>
            Al empezar, el navegador te va a pedir permiso para usarla. Sirve para que cada historia
            suene cuando llegás y para mostrarte en el mapa.
          </p>
          <p>
            Esta app no guarda tu posición ni la envía. El mapa se descarga de OpenStreetMap, que
            puede saber qué zona estás mirando.
          </p>
          <p>Si no das permiso, podés escuchar cada punto a mano.</p>
        </section>

        <section className="flex flex-col gap-2 text-lg">
          <h3 className="font-display text-2xl font-semibold">Tu pantalla</h3>
          <p className="border-l-8 border-beacon bg-surface p-3">
            Mantené la pantalla prendida durante el recorrido. Si se bloquea, la app puede dejar de
            detectar los puntos.
          </p>
        </section>

        <div className="sticky bottom-0 -mx-4 mt-auto border-t-2 border-line bg-background p-4">
          <button
            type="button"
            className="min-h-16 w-full rounded-xl bg-beacon px-4 text-xl font-bold text-white disabled:opacity-50"
            disabled={!isReady}
            onClick={onStart}
          >
            Empezar
          </button>
        </div>
      </main>
    </>
  );
}
