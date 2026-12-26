---
id: "003"
title: Esquema de contenido y recorrido de prueba
status: review
depends_on: ["001"]
---

## Contexto

Fase 1. Define el formato de `content/tours/<slug>/`, lo valida y agrega `dev-test`, un recorrido borrador de 3 puntos con tonos generados por script. En v2 el contenido estaba escrito dentro de `page.tsx` y las duraciones declaradas no coincidían con el audio.

Pasos detallados: `docs/superpowers/plans/2026-12-26-audioguia-v3.md`, sección "Task 003: Esquema de contenido y recorrido de prueba".

Las coordenadas de `dev-test` son provisorias. Julián las reemplaza en la tarea 008.

## Criterios de aceptación

- `loadTour`, `validateTour`, `showDrafts` y `listVisibleTours` existen con las firmas del plan.
- Un borrador puede estar incompleto. Radios superpuestos, ids repetidos, coordenadas fuera de rango y audios faltantes son errores.
- Un recorrido `published` falla con `published tours are not supported until task 016`.
- `pnpm content:validate` corre antes del build y en CI.
- `dev-test` valida sin problemas. Sus WAV salen de `pnpm content:test-tones` y `durationS` se calcula del archivo.
- Los borradores no se listan cuando `VERCEL_ENV` es `production`.

## Cómo verificar

- `pnpm exec vitest run lib/content`: todo pasa.
- `pnpm content:validate`: código 0.
- Abrir un WAV de `public/audio/dev-test/` y contar los pitidos por grupo.

## Evidencia

**Test en rojo**, antes de escribir el código, con `pnpm exec vitest run lib/content`:

```
FAIL  lib/content/validate.test.ts
Error: Cannot find module './load'
FAIL  lib/content/visibility.test.ts
Error: Cannot find module './visibility'
Test Files  2 failed (2)
```

**Corrida final**, posterior a la última edición de código:

```
$ pnpm exec vitest run lib/content scripts/validate-content.test.ts scripts/make-test-tones.test.ts
Test Files  4 passed (4)
     Tests  68 passed (68)

$ pnpm content:validate
1 tours, no problems
exit 0
```

**Pitidos:** contados sobre las muestras de los tres WAV commiteados, no de oído. Cada uno dura 20 s y tiene 10 grupos: de 1 pitido en `01-uno`, de 2 en `02-dos` y de 3 en `03-tres`.

**Desvíos del plan:** ninguno en firmas ni reglas. Se agregaron tests para los dos scripts. Decisiones donde el plan no precisaba:

- `loadTour` devuelve `tour: null` solo si `tour.json` falta o no es válido. Si falla un punto, devuelve los puntos válidos y los `issues`: hay que mirar los dos.
- Una clave desconocida en `tour.json`, en el frontmatter o en `audio.json` es un error. Las tareas que sumen campos tienen que ampliar el esquema.
- Un borrador puede no tener puntos, guiones ni audio, pero sí necesita `title`, `summary` y `description`.
- En producción, un borrador con problemas se ignora. Si no se puede leer su estado, `listVisibleTours` lanza.

**Revisión adversarial:** limpia. 5 hallazgos, los 5 confirmados y arreglados en una ronda; la segunda mirada al diff completo no encontró nada. Descartados: ninguno. Abiertos: ninguno.

1. Ningún test comprobaba que `listVisibleTours` llamara a `validateTour`.
2. La superposición de radios se probaba solo con 2 puntos, no con puntos no consecutivos.
3. `loadTour` lanzaba si `points` era un archivo o un punto era una carpeta. Ahora es un `issue`.
4. gray-matter ejecutaba JavaScript de un punto que empezara con `---js`. Ahora solo se acepta YAML.
5. Faltaban tests de algunos límites de latitud, longitud y radio.

Los tests de 1, 2 y 5 se vieron fallar rompiendo el código a propósito; los de 3 y 4, contra el código anterior.

**Fuera de alcance:** `lib/tasks/board.ts` tiene el mismo problema del hallazgo 4, propuesto como tarea 024. Para la 016 queda comparar `hash` y `durationS` de `audio.json` con el archivo de audio: hoy el validador no lo hace.

**Sin verificar:** typecheck, lint y build, que corren en CI. Nadie escuchó los WAV todavía.
