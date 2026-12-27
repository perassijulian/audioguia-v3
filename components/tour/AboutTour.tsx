import { sourceGroups } from "@/lib/content/claims";
import { aiNotice, distanceNotice } from "@/lib/content/labels";
import { WALKING_SPEED_KMH } from "@/lib/content/route-stats";
import type { Tour } from "@/lib/content/schema";
import { currentRoute } from "@/lib/content/walking-route";
import { Sources } from "./Sources";

export function AboutTour({
  audio,
  claims,
  points,
  route,
}: Pick<Tour, "audio" | "claims" | "points" | "route">) {
  const groups = sourceGroups(claims, points);

  return (
    <section aria-labelledby="acerca" className="flex flex-col gap-3">
      <h2 id="acerca" className="text-2xl font-bold">
        Acerca de este recorrido
      </h2>
      <div className="divide-y divide-line rounded-base border border-line bg-surface">
        <Detail title="Hecho con inteligencia artificial">
          <p>{aiNotice(audio)}</p>
        </Detail>
        {groups.length > 0 && (
          <Detail title="Fuentes">
            <div className="flex flex-col gap-6">
              {groups.map(({ subject, title, entries }) => (
                <section key={subject} className="flex flex-col gap-2">
                  <h3 className="font-semibold">{title}</h3>
                  <Sources entries={entries} />
                </section>
              ))}
            </div>
          </Detail>
        )}
        <Detail title="Cómo se calcula la duración">
          <p>
            Es aproximada: suma los audios y la caminata a{" "}
            {WALKING_SPEED_KMH.toLocaleString("es-AR")} km/h.{" "}
            {distanceNotice({ points, route })}
          </p>
          {currentRoute({ points, route }) && (
            <p className="mt-3">
              El camino sale de{" "}
              <ExternalLink href="https://www.openstreetmap.org/copyright">OpenStreetMap</ExternalLink>
              , calculado por el{" "}
              <ExternalLink href="https://routing.openstreetmap.de/about.html">
                servidor de rutas de FOSSGIS
              </ExternalLink>
              . Si tiene un error, podés{" "}
              <ExternalLink href="https://www.openstreetmap.org/fixthemap">
                corregir el mapa
              </ExternalLink>
              .
            </p>
          )}
        </Detail>
      </div>
    </section>
  );
}

function ExternalLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="underline underline-offset-4"
    >
      {children}
      <span className="sr-only"> (se abre en otra pestaña)</span>
    </a>
  );
}

function Detail({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <details className="text-lg">
      <summary className="min-h-14 cursor-pointer rounded-base px-4 py-3.5 font-medium">
        {title}
      </summary>
      <div className="px-4 pb-4">{children}</div>
    </details>
  );
}
