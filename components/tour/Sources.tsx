import type { ClaimEntry } from "@/lib/content/claims";

interface SourcesProps {
  title: string;
  entries: ClaimEntry[];
}

export function Sources({ title, entries }: SourcesProps) {
  if (entries.length === 0) return null;

  return (
    <details>
      <summary className="min-h-12 cursor-pointer py-2.5 text-lg font-medium underline underline-offset-4">
        {title}
      </summary>
      <ul className="flex flex-col gap-4 border-l-4 border-line py-1 pl-3">
        {entries.map(({ label, text, sources }, i) => (
          <li key={i} className="flex flex-col gap-1">
            <p>
              {label && <strong className="text-beacon">{label}: </strong>}
              {text}
            </p>
            <ul className="flex flex-col">
              {sources.map((source, j) => (
                <li key={j}>
                  <a
                    href={source.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-12 items-center wrap-anywhere text-muted underline underline-offset-4"
                  >
                    {source.title}
                    <span className="sr-only"> (se abre en otra pestaña)</span>
                  </a>
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ul>
    </details>
  );
}
