---
id: "024"
title: El tablero no ejecuta código del frontmatter
status: proposed
depends_on: ["003"]
---

## Contexto

`readFrontmatter`, en `lib/tasks/board.ts`, llama a `matter(text)` sin restringir el lenguaje. gray-matter evalúa como JavaScript un frontmatter que empieza con `---js` o `---javascript`, así que un archivo de `tasks/` puede correr código con `pnpm tasks`, también en CI con `pnpm tasks --check`.

El mismo problema apareció en la revisión de la 003 y se arregló ahí para `content/`: `lib/content/load.ts` acepta solo frontmatter YAML y rechaza el resto antes de llamar a gray-matter.

## Criterios de aceptación

- `parseTask` rechaza un frontmatter que no sea YAML, con un error que nombra el archivo, y no ejecuta nada.
- La regla vive en un solo lugar, usado por `lib/tasks/` y `lib/content/`.
- Los archivos actuales de `tasks/` y `content/` siguen siendo válidos.

## Cómo verificar

- `pnpm exec vitest run lib/tasks/board.test.ts`: incluye un test que falla si el código de un frontmatter `---js` se ejecuta.
- `pnpm exec vitest run lib/content`: todo pasa.
- `pnpm tasks --check` y `pnpm content:validate`: código 0.

## Evidencia
