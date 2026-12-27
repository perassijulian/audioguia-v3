import type { ClaimEntry } from "@/lib/content/claims";
import { testimonyNotice } from "@/lib/content/labels";

export function Sources({ entries }: { entries: ClaimEntry[] }) {
  return (
    <ul className="flex flex-col gap-4 border-l border-line pl-3">
      {entries.map(({ label, text, sources }, i) => (
        <li key={i} className="flex flex-col gap-1">
          <p>
            {label && <strong className="text-channel">{label}: </strong>}
            {text}
          </p>
          <ul className="flex flex-col">
            {sources.map((source, j) => (
              <li key={j}>
                {source.kind === "testimonio" ? (
                  <p className="wrap-anywhere text-muted">{testimonyNotice(source)}</p>
                ) : (
                  <a
                    href={source.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-12 items-center wrap-anywhere text-muted underline underline-offset-4"
                  >
                    {source.title}
                    <span className="sr-only"> (se abre en otra pestaña)</span>
                  </a>
                )}
              </li>
            ))}
          </ul>
        </li>
      ))}
    </ul>
  );
}
