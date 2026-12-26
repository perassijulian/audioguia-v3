import Link from "next/link";
import { listVisibleTours } from "@/lib/content/visibility";

export default async function Home() {
  const tours = await listVisibleTours();

  return (
    <main className="mx-auto flex w-full max-w-xl flex-col gap-4 p-4">
      <h1 className="text-2xl font-bold">Audioguía</h1>
      {tours.length === 0 ? (
        <p>Todavía no hay recorridos publicados.</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {tours.map(({ slug, title }) => (
            <li key={slug}>
              <Link
                href={`/recorridos/${slug}/en-vivo`}
                className="flex min-h-12 items-center rounded-lg border px-4 py-2"
              >
                {title}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
