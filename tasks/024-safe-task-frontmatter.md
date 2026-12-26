---
id: "024"
title: El tablero no ejecuta código del frontmatter
status: review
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

**Rojo**, contra el código anterior (el código del frontmatter se ejecutaba):

```
$ pnpm exec vitest run lib/tasks/board.test.ts
lib/tasks/board.test.ts (25 tests | 7 failed)
FAIL  parseTask > rejects frontmatter opened with "---js" and does not run it
AssertionError: expected { … } to have property "frontmatterRan" with value false
- false
+ true
```

De los 7 casos, 5 fallaron porque el código corrió. `---json` falló porque el error no hablaba de YAML, y el que empieza con BOM, porque `parseTask` no lanzó: gray-matter devolvió el resultado en caché del caso `---js`.

**Corrida final**, posterior a la última edición de código:

```
$ pnpm exec vitest run lib/tasks/board.test.ts lib/content scripts/tasks.test.ts scripts/validate-content.test.ts
Test Files  5 passed (5)
     Tests  94 passed (94)

$ pnpm tasks --check
30 tasks, no problems
exit 0

$ pnpm content:validate
1 tours, no problems
exit 0
```

**Cambio:** la regla se movió sin modificarla de `lib/content/load.ts` a `lib/frontmatter.ts` (`parseYamlFrontmatter`), el único archivo que importa gray-matter.

**Desvíos:** ninguno. Un efecto de compartir el módulo: el tablero deja de usar la caché de gray-matter, que ocultaba el error al leer dos veces el mismo frontmatter inválido.

**Sin verificar:** typecheck, lint y build, que corren en CI.

**Revisión adversarial:** 1 ronda, sin hallazgos. Se intentó saltear el filtro con BOM, espacios, mayúsculas, `---json` y `!!js/function`: todo da error y nada ejecuta código.
