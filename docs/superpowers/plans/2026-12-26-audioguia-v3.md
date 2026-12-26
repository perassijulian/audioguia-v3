# Audioguía v3 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Publicar un recorrido de audioguía de 5 o 6 puntos en Ushuaia, web, con guiones y voz hechos por IA, datos verificados y un flujo de tareas y pruebas que vive en el repo.

**Architecture:** Cuatro partes con límites claros: contenido en archivos (`content/`), un motor de recorrido en TypeScript puro (`lib/tour-engine/`), una web estática en Next.js que conecta el motor con GPS, audio y mapa (`app/`, `components/`, `lib/browser/`, `lib/session/`), y producción de contenido con skills y scripts (`.claude/skills/`, `scripts/`). El motor es un reductor: recibe eventos (posiciones, eventos del elemento de audio, acciones de la persona) y devuelve estado más acciones. Nada de v2 se reusa.

**Tech Stack:** Next.js 16.5 (App Router, Turbopack, sin Cache Components), React 19.3, TypeScript, Tailwind CSS 4, Zod 4, gray-matter, Vitest 5, tsx para scripts, Node 24. Más adelante: Leaflet 1.9 + react-leaflet 5 (fase 2), service worker (fase 2), Playwright 1.66 (fase 3), ElevenLabs (fase 4).

**Spec:** `docs/superpowers/specs/2026-12-26-audioguia-v3-design.md`. Es la fuente de verdad. Este plan no reabre sus decisiones.

## Global Constraints

- Interfaz y contenido en español rioplatense neutro con voseo. Código e identificadores en inglés.
- Sin watchers: `pnpm test` corre `vitest run`. Para una sola prueba: `pnpm exec vitest run <archivo>`.
- Typecheck, lint y `pnpm build` (que incluye typecheck) corren en CI, no en la Mac. En la Mac solo comandos puntuales de un archivo.
- Antes de levantar `pnpm dev` o cualquier proceso largo, se le pide OK a Julián.
- `ELEVENLABS_API_KEY` llega por variable de entorno desde un archivo de secretos fuera del repo. Nunca se lee ese archivo, nunca se imprime la clave, nunca va al repo ni a la salida de un script.
- CI no llama a ElevenLabs.
- Un único elemento de audio para todo el recorrido. El estado "sonando" sale de los eventos del elemento, no de la intención de reproducir.
- Motor: ignora lecturas con precisión peor que 50 m; entrar a un punto requiere 2 lecturas seguidas dentro del radio; cada punto se dispara solo una vez.
- Contenido: radio por defecto 35 m; dos puntos del mismo recorrido no superponen radios; guion de 150 a 300 palabras (se exige al publicar).
- Un recorrido `draft` no aparece en producción. Un `published` incompleto hace fallar el build.
- Mapa: teselas de OpenStreetMap con atribución visible, sin descarga masiva.
- La IA crea tareas en `proposed`. Solo Julián las pasa a `todo` y solo Julián mergea.
- Dependencias: solo las que una tarea usa. Nada "por las dudas" (error de v2).
- `lib/tour-engine/` y `lib/geo/` no importan React, DOM, Leaflet ni Node.
- Gestor de paquetes: `pnpm`. Nunca `npx`. Los argumentos de un script van sin `--` (`pnpm tasks --check`).
- Aislamiento: no se edita nada fuera de este repo. Leer también `CLAUDE.local.md`, que no se sube.

## Review Focus

Condiciones que el diseño implica y que es fácil dejar sin prueba. Cada una tiene su test en la tarea dueña del código.

1. **Audio que no carga en la calle (sin datos):** el punto queda como fallido, se puede reintentar a mano y el punto siguiente igual se dispara solo. Tests en Task 005 (`audio-failed`) y Task 006.
2. **`play()` interrumpido por otro `play()` (doble toque, cambio rápido de punto):** el rechazo `AbortError` no se informa como bloqueo de autoplay. Test en Task 006.
3. **Pausa que no pidió la persona (llamada, auriculares desconectados):** la app muestra pausado, no dispara otro punto encima y se retoma con un toque. Test en Task 005.
4. **Volver a la app después de bloquear la pantalla o cambiar de app:** el wake lock se vuelve a pedir y una sola lectura vieja no dispara nada (regla de 2 lecturas). Tests en Task 004 y Task 006.
5. **Lecturas en el borde o inválidas:** precisión de exactamente 50 m se acepta, 50,01 m se ignora, coordenadas `NaN` no rompen el motor. Test en Task 004.

---

## Fases

| Fase | Objetivo | Tareas | Depende de |
|---|---|---|---|
| 1. Base, contenido, motor y prueba en la calle | Julián camina un recorrido de prueba y escucha tonos al llegar a cada punto | 001, 002, 014, 003 a 008, 023 | nada |
| 2. Web completa | Las cuatro pantallas del diseño, progreso guardado y uso sin conexión | 009 a 012 | fase 1 |
| 3. Pruebas automáticas y flujo de agentes | Caminata simulada en CI y `/probar-recorrido` | 013 y 015 | fase 2 |
| 4. Producción de contenido | Aprobaciones, verificación de datos y generación de audio | 016 a 020 | 003 (no espera a las fases 2 y 3) |
| 5. Primer recorrido en Ushuaia | Recorrido real producido, caminado y publicado | 021 y 022 | fases 2, 3 y 4 |

### Qué puede correr en paralelo

- Dentro de la fase 1, después de 001: 002, 003, 004 y 006 no se pisan. 005 sigue a 004. 007 junta 003, 005 y 006.
- La fase 4 (016 a 020) puede avanzar en paralelo con las fases 2 y 3: solo depende de 003.
- 014 (`/tomar-tarea`) va justo después de 002, así el resto de la fase 1 ya se hace con ese flujo. 023 (`/planificar-fase`) va antes de empezar la fase 2. Las dos se detallan en su archivo de tarea.
- 009 puede empezar con 003 listo, sin esperar la caminata de 008.

### Qué solo puede hacer Julián

| Qué | Cuándo | Tarea |
|---|---|---|
| Crear el repo en GitHub y dar OK al primer push | antes de 001 | 001 |
| Crear el proyecto en Vercel, activar las variables de sistema y decidir la protección de previews | antes de 007 | 007 |
| Pasar tareas de `proposed` a `todo` | siempre | todas |
| Mergear cada PR (`done` llega con el merge) | siempre | todas |
| Ajustar las 3 coordenadas del recorrido de prueba a un lugar cerca suyo | antes de 008 | 003, 008 |
| Caminar el recorrido de prueba con el teléfono | fin de fase 1 | 008 |
| Crear la cuenta de ElevenLabs, leer los términos, cargar la clave fuera del repo | antes de 020 | 020 |
| Elegir la voz entre 2 o 3 candidatas | fase 4 | 020 |
| Elegir el tema y los puntos del recorrido | fase 5 | 021 |
| Leer y aprobar los guiones con el comando interactivo en su terminal | fase 5 | 021 |
| Escuchar los audios, caminar el recorrido real, pasar a `published` | fase 5 | 022 |

### Qué se verificó en documentación oficial (2026-12-26)

| Tema | Resultado | Fuente |
|---|---|---|
| Next.js | 16.5.3. Node mínimo 20.9. `create-next-app` trae TypeScript, Tailwind, ESLint, App Router, Turbopack, alias `@/*`, `AGENTS.md` y Cache Components por defecto. `next lint` ya no existe: el script es `eslint`. `next build` no corre el linter. | nextjs.org/docs, registro npm |
| `generateStaticParams` | `params` es `Promise`. `dynamicParams = false` solo existe sin Cache Components. Con Cache Components, una lista vacía rompe el build. Por eso el scaffold usa `--no-cache-components`: en producción puede no haber ningún recorrido publicado. | nextjs.org/docs |
| Vercel | `VERCEL_ENV` vale `production`, `preview` o `development`, en build y runtime. Requiere activar "Enable access to System Environment Variables" en el proyecto. | vercel.com/docs |
| Playwright geolocalización | `geolocation` + `permissions: ['geolocation']` en la config; `context.setGeolocation({ latitude, longitude, accuracy })`, con `accuracy` por defecto 0. Los permisos soportados "differ between browsers". | playwright.dev |
| Playwright sin conexión | `context.setOffline(true)` afecta navegaciones y `fetch`. | playwright.dev |
| Playwright y service workers | La página de service workers dice: "Service workers are only supported on Chromium-based browsers". | playwright.dev/docs/service-workers |
| Screen Wake Lock | `navigator.wakeLock.request('screen')`, solo en HTTPS. Se libera sola cuando la página queda oculta y hay que volver a pedirla en `visibilitychange`. Rechaza con `NotAllowedError` (batería baja, página oculta, política de permisos). Baseline desde marzo de 2025. | MDN |
| Service worker en Next.js | La guía oficial de PWA no trae caché offline propia. Sugiere Serwist; con Turbopack es `@serwist/turbopack` 9.6.0, que sirve el worker desde un route handler. | nextjs.org/docs, serwist.pages.dev |
| Versiones | Vitest 5.1.2 (Node 22.12+ o 24), Zod 4.6.7, Playwright 1.66.1, Leaflet 1.9.4, react-leaflet 5.0.0 (React 19), tsx 4.23, gray-matter 4.0.3, TypeScript 7.1.2, ESLint 10.17. Node local: 24.12. | registro npm |

### Sin verificar

Cada punto tiene una tarea que lo resuelve antes de depender de él.

- **Recarga sin conexión en WebKit dentro de Playwright.** La doc solo garantiza service workers en Chromium. No pude confirmar si el worker corre en el WebKit de Playwright ni si `setOffline` lo respeta. 013 empieza con una prueba corta de eso. Si no anda, la recarga sin conexión se automatiza en Chromium y se prueba a mano en un iPhone (022).
- **Permiso `geolocation` en el WebKit de Playwright.** La doc dice que los permisos varían por navegador y no lista cuáles soporta cada uno. Se confirma en 013.
- **Versiones de Safari con Wake Lock.** La tabla de compatibilidad de MDN no cargó. De memoria: Safari 16.4, con un bug en apps instaladas en la pantalla de inicio hasta iOS 18.4. Se confirma en la calle (008).
- **Desbloqueo de audio en iOS con un solo elemento.** La técnica (reproducir un silencio dentro del toque de "Empezar" y después cambiar `src` en el mismo elemento) es de memoria, no de documentación. 008 existe para confirmarlo en un teléfono real.
- **WAV en Safari iOS** para los tonos de prueba. Riesgo bajo. Si falla, 008 lo muestra y se cambia el formato.
- **`create-next-app` sobre una carpeta que ya tiene `docs/` y `tasks/`.** No verifiqué qué archivos tolera. El plan genera el scaffold en otra carpeta y copia.
- **TypeScript 7:** no verifiqué que el binario siga siendo `tsc`. Se ve en el primer CI de 001.
- **Versiones de las GitHub Actions** (`actions/checkout`, `actions/setup-node`): usar la mayor vigente al implementar 001.
- **Precios, cuotas y términos de ElevenLabs.** El diseño ya lo marca. Es requisito de 020.
- **Coordenadas del recorrido de prueba.** Las de este plan son aproximadas sobre la costanera. Julián las reemplaza.

### Interpretaciones del diseño que tomé

- **Punto pendiente que se pierde.** Si la persona sale del radio antes de que termine el audio anterior, el punto queda en la lista y no cuenta como disparado. Si más tarde vuelve a entrar con el audio libre, se dispara. "Una sola vez" se cuenta cuando el motor realmente pide reproducir.
- **Escuchar a mano cuenta como disparado.** Si alguien reproduce un punto desde la lista, llegar después no lo repite.
- **Lectura con mala precisión.** Se ignora por completo: ni suma ni corta la racha de 2 lecturas.
- **Audio del recorrido de prueba.** Son tonos WAV generados por un script (1, 2 o 3 pitidos según el punto), no MP3 con voz. Así no hay API paga ni licencias de voces.
- **`published` antes de la fase 4.** Hasta 016 el validador rechazaba cualquier `published`. Desde 016 rigen las reglas de `lib/content/publish.ts`.
- **Borradores visibles.** Se muestran cuando `VERCEL_ENV` no es `production` (preview de Vercel y máquina local).

---

## Estructura de archivos de la fase 1

```
.github/workflows/ci.yml          typecheck, lint, tests, tablero, contenido, build
.nvmrc                            24
CLAUDE.md                         reglas del proyecto para agentes
vitest.config.ts
lib/geo/distance.ts               haversine, puro
lib/tasks/board.ts                parseo, validación y formato del tablero
lib/content/schema.ts             esquemas Zod y tipos del contenido
lib/content/load.ts               lee content/tours/<slug> del disco (solo Node)
lib/content/validate.ts           reglas según estado
lib/content/visibility.ts         qué recorridos se ven en cada entorno
lib/tour-engine/types.ts          tipos públicos del motor
lib/tour-engine/geofence.ts       filtro de precisión y racha de lecturas
lib/tour-engine/engine.ts         createEngine, step, selectores
lib/tour-engine/index.ts          reexporta la API pública
lib/browser/audio-player.ts       único <audio>, traduce eventos del elemento
lib/browser/geolocation.ts        watchPosition -> PositionFix
lib/browser/wake-lock.ts          pedir y volver a pedir el wake lock
lib/session/session.ts            une motor y reproductor, sin React
scripts/tasks.ts                  pnpm tasks
scripts/validate-content.ts       pnpm content:validate
scripts/make-test-tones.ts        genera los WAV y audio.json de dev-test
content/tours/dev-test/           recorrido de prueba (draft para siempre)
public/audio/dev-test/            tonos generados
app/page.tsx                      lista mínima de recorridos visibles
app/recorridos/[slug]/en-vivo/page.tsx   carga el recorrido y monta LiveTour
components/live/LiveTour.tsx      pantalla de prueba: Empezar, lista, estado
components/live/useTourSession.ts hook fino sobre lib/session
components/live/DebugPanel.tsx    precisión, distancias, simulador de posición
```

Los tests van al lado del código: `lib/geo/distance.test.ts`, etc.

---

## Fase 1: pasos detallados

### Task 001: Base del repo

**Files:**
- Create: scaffold de Next.js (`app/`, `package.json`, `tsconfig.json`, `eslint.config.mjs`, `next.config.ts`, `AGENTS.md`, etc.)
- Create: `.nvmrc`, `vitest.config.ts`, `CLAUDE.md`, `.github/workflows/ci.yml`, `lib/geo/distance.ts`
- Test: `lib/geo/distance.test.ts`

**Interfaces:**
- Consumes: nada.
- Produces:
  - scripts npm: `dev`, `build`, `lint` (`eslint`), `typecheck` (`tsc --noEmit`), `test` (`vitest run`)
  - `lib/geo/distance.ts`: `export interface LatLng { lat: number; lng: number }` y `export function distanceM(a: LatLng, b: LatLng): number`
  - alias `@/*` a la raíz, válido también en Vitest

- [ ] **Step 1 (Julián): crear el repo vacío en GitHub** y pasarle la URL al agente. Decide si es público o privado.

- [x] **Step 2: git y primer commit.** Hecho: repo público, `main` con diseño, plan y tareas, identidad de git local. Falta crear la rama: `git switch -c task/001-repo-foundation`.

- [ ] **Step 3: generar el scaffold en una carpeta aparte y copiarlo**

```bash
pnpm dlx create-next-app@latest "$SCRATCH/audioguia-scaffold" --ts --tailwind --eslint --app \
  --no-src-dir --no-react-compiler --no-cache-components --import-alias "@/*" \
  --use-pnpm --agents-md --no-agent-feedback --skip-install --disable-git
```

`$SCRATCH` es una carpeta temporal fuera del repo. Copiar todo al repo menos `README.md` y `.git`. El `.gitignore` se une con el existente, sin perder `CLAUDE.local.md` ni `.env*`. `--no-cache-components` es obligatorio (ver tabla de verificación). Si algún flag `--no-*` es rechazado, correr sin `--yes` y elegir a mano las mismas opciones.

- [ ] **Step 4: dependencias**

```bash
pnpm install
pnpm add -D vitest tsx
```

Nada más. Zod y gray-matter entran en las tareas que los usan.

- [ ] **Step 5: `package.json`, `.nvmrc`, `vitest.config.ts`**

Scripts: `"typecheck": "tsc --noEmit"`, `"test": "vitest run"`. `"dev": "next dev -p 4310"`. Agregar `"engines": { "node": ">=24" }` y `"packageManager": "pnpm@10.28.0"` (la versión ya instalada; no se actualiza la global). pnpm 10 no corre scripts de instalación de dependencias: si `esbuild` o `sharp` lo piden, se habilitan solo esos en la configuración del repo. `.nvmrc` contiene `24`. `vitest.config.ts`: `environment: 'node'`, `include: ['lib/**/*.test.ts', 'scripts/**/*.test.ts']`, alias `@` a la raíz del repo.

- [ ] **Step 6: test que falla**

```ts
// lib/geo/distance.test.ts
import { describe, expect, it } from 'vitest'
import { distanceM } from './distance'

describe('distanceM', () => {
  it('is 0 for the same point', () => {
    expect(distanceM({ lat: -54.8075, lng: -68.304 }, { lat: -54.8075, lng: -68.304 })).toBe(0)
  })
  it('measures 0.002 degrees of longitude in Ushuaia as about 128 m', () => {
    const d = distanceM({ lat: -54.8075, lng: -68.304 }, { lat: -54.8075, lng: -68.306 })
    expect(d).toBeGreaterThan(126)
    expect(d).toBeLessThan(130)
  })
  it('measures 0.001 degrees of latitude as about 111 m', () => {
    const d = distanceM({ lat: -54.8075, lng: -68.304 }, { lat: -54.8065, lng: -68.304 })
    expect(d).toBeGreaterThan(110)
    expect(d).toBeLessThan(112.5)
  })
})
```

- [ ] **Step 7:** `pnpm exec vitest run lib/geo/distance.test.ts`. Esperado: FAIL, no existe `./distance`.

- [ ] **Step 8: implementar `distanceM`** con la fórmula de haversine y radio terrestre 6 371 008,8 m.

- [ ] **Step 9:** el mismo comando. Esperado: 3 tests PASS.

- [ ] **Step 10: `CLAUDE.md`** con `@AGENTS.md` en la primera línea y estas reglas, en español: las de "Global Constraints" de este plan, el flujo de tareas (`proposed` la crea la IA, `todo` y merge son de Julián, una rama `task/NNN-slug` y un PR por tarea) y dónde están diseño y plan.

- [ ] **Step 11: `.github/workflows/ci.yml`**. Un job en `ubuntu-latest`, en `pull_request` y en `push` a `main`: checkout, `pnpm/action-setup` (toma la versión de `packageManager`), setup-node con `node-version-file: .nvmrc` y caché de pnpm, `pnpm install --frozen-lockfile`, `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm build`. Las tareas 002 y 003 agregan sus pasos. Borrar del scaffold los assets de ejemplo de `public/` y dejar `app/page.tsx` con un `<h1>Audioguía</h1>`.

- [ ] **Step 12: commit y PR**

```bash
git add -A && git commit -m "chore: scaffold Next.js app with Vitest and CI"
```

Push de la rama y PR con el OK de Julián. Evidencia: link al run de CI en verde.

### Task 002: Tablero de tareas

**Files:**
- Create: `lib/tasks/board.ts`, `scripts/tasks.ts`
- Modify: `package.json` (script `tasks`), `.github/workflows/ci.yml` (paso `pnpm tasks --check`)
- Test: `lib/tasks/board.test.ts`

**Interfaces:**
- Consumes: `tasks/NNN-<slug>.md` con frontmatter `id`, `title`, `status`, `depends_on`. Los ids van entre comillas (`"001"`) para que YAML no los lea como números.
- Produces:

```ts
export const TASK_STATUSES = ['proposed', 'todo', 'doing', 'review', 'done', 'blocked'] as const
export type TaskStatus = (typeof TASK_STATUSES)[number]
export interface Task { id: string; title: string; status: TaskStatus; dependsOn: string[]; file: string }
export function parseTask(file: string, text: string): Task          // throws Error con el nombre del archivo
export function validateBoard(tasks: Task[]): string[]               // lista de problemas, vacía si está bien
export function readyTasks(tasks: Task[]): Task[]                    // `todo` con todas sus dependencias en `done`
export function formatBoard(tasks: Task[]): string                   // agrupado por estado, orden por id
```

- `pnpm tasks` imprime el tablero. `pnpm tasks --check` imprime los problemas y sale con código 1 si hay alguno. `pnpm tasks --ready` lista las tomables.

- [ ] **Step 1:** `pnpm add gray-matter`

- [ ] **Step 2: tests que fallan** en `lib/tasks/board.test.ts`. Usar un helper `md(front: string)` que arma el texto del archivo.

| Test | Entrada | Aserción |
|---|---|---|
| parses a task | `id: "003"`, `title: X`, `status: todo`, `depends_on: ["001"]`, archivo `003-x.md` | `toEqual({ id: '003', title: 'X', status: 'todo', dependsOn: ['001'], file: '003-x.md' })` |
| rejects unquoted numeric id | `id: 3` | `parseTask` lanza un error que contiene `003-x.md` y `id` |
| rejects unknown status | `status: wip` | lanza, el mensaje contiene `status` |
| id must match filename | `id: "004"` en `003-x.md` | `validateBoard` devuelve un problema que contiene `003-x.md` |
| duplicate ids | dos tareas `"001"` | un problema que contiene `duplicate` |
| missing dependency | `"002"` depende de `"009"` inexistente | un problema que contiene `009` |
| cycle | `"001"` -> `"002"` -> `"001"` | un problema que contiene `cycle` |
| self dependency | `"001"` -> `"001"` | un problema que contiene `cycle` |
| readyTasks | 001 done, 002 todo (dep 001), 003 todo (dep 002), 004 proposed | `readyTasks` devuelve solo 002 |
| formatBoard | una tarea por estado | la salida tiene los 6 estados como encabezado, en el orden de `TASK_STATUSES` |

- [ ] **Step 3:** `pnpm exec vitest run lib/tasks/board.test.ts`. Esperado: FAIL.

- [ ] **Step 4: implementar `lib/tasks/board.ts`.** `parseTask` usa gray-matter y exige que `id` sea string de 3 dígitos. La detección de ciclos es una búsqueda en profundidad.

- [ ] **Step 5: `scripts/tasks.ts`**: lee `tasks/*.md`, llama a las funciones de arriba, maneja `--check` y `--ready`. Script npm: `"tasks": "tsx scripts/tasks.ts"`.

- [ ] **Step 6:** `pnpm exec vitest run lib/tasks/board.test.ts` PASS, y `pnpm tasks --check` sale con código 0 sobre todas las tareas reales.

- [ ] **Step 7: commit** `feat: add task board script and validation`

### Task 003: Esquema de contenido y recorrido de prueba

**Files:**
- Create: `lib/content/schema.ts`, `lib/content/load.ts`, `lib/content/validate.ts`, `lib/content/visibility.ts`
- Create: `scripts/validate-content.ts`, `scripts/make-test-tones.ts`
- Create: `content/tours/dev-test/tour.json`, `content/tours/dev-test/points/01-uno.md`, `02-dos.md`, `03-tres.md`, `content/tours/dev-test/audio.json` (generado), `public/audio/dev-test/*.wav` (generados)
- Modify: `package.json` (scripts `content:validate`, `build`), `.github/workflows/ci.yml`
- Test: `lib/content/validate.test.ts`, `lib/content/visibility.test.ts`, fixtures en `lib/content/__fixtures__/`

**Interfaces:**
- Consumes: `distanceM` de `lib/geo/distance.ts`.
- Produces:

```ts
// lib/content/schema.ts
export const DEFAULT_RADIUS_M = 35
export const MIN_RADIUS_M = 15
export const MAX_RADIUS_M = 100
export type TourStatus = 'draft' | 'published'
export interface TourPoint { id: string; title: string; summary: string; lat: number; lng: number; radiusM: number; script: string }
export interface AudioEntry { file: string; hash: string; durationS: number; voice: string; model: string }  // 016 agrega settings
export interface Tour {
  slug: string; status: TourStatus; title: string; description: string; language: 'es'
  image?: { src: string; license: string; credit: string }   // 016 agrega alt, claims y approvals
  points: TourPoint[]                    // ya ordenados según tour.json
  audio: Record<string, AudioEntry>      // por id de punto; vacío si no hay audio.json
}
export interface ContentIssue { tour: string; path: string; message: string }

// lib/content/load.ts (solo Node)
export function listTourSlugs(contentDir?: string): Promise<string[]>
export function loadTour(slug: string, contentDir?: string): Promise<{ tour: Tour | null; issues: ContentIssue[] }>

// lib/content/validate.ts
export function validateTour(tour: Tour, opts: { publicDir: string }): Promise<ContentIssue[]>

// lib/content/visibility.ts
export function showDrafts(env?: { VERCEL_ENV?: string }): boolean      // true salvo VERCEL_ENV === 'production'
export function listVisibleTours(contentDir?: string): Promise<Tour[]>
```

Formato de archivos:
- `tour.json`: `{ "status", "title", "description", "language": "es", "order": ["01-uno", ...], "image"?: { "src", "license", "credit" } }`
- `points/<id>.md`: el id es el nombre del archivo sin extensión y cumple `^\d{2}-[a-z0-9-]+$`. Frontmatter `title`, `summary`, `lat`, `lng`, `radiusM` (opcional, por defecto 35). El cuerpo es el guion.
- `audio.json`: `{ "points": { "<id>": { "file", "hash", "durationS", "voice", "model" } } }`. `file` es relativo a `public/` y cumple `^audio/<slug>/<id>\.[0-9a-f]{8}\.(mp3|wav)$`.

Reglas de `loadTour` + `validateTour` para un `draft`:
1. `tour.json` existe y cumple el esquema.
2. Cada punto cumple el esquema: `lat` entre -90 y 90, `lng` entre -180 y 180, `radiusM` entre 15 y 100.
3. `order` no repite ids y cada id tiene archivo. Un punto con archivo que no está en `order` es un problema.
4. Dos puntos no superponen radios: `distanceM(a, b) > a.radiusM + b.radiusM`.
5. Si hay `audio.json`: cada clave es un punto existente, el archivo existe en `public/` y no está vacío.
6. Un `draft` puede no tener puntos, guiones ni audio.

Para un `published`, la tarea 016 reemplazó el rechazo provisorio por las reglas de `lib/content/publish.ts`. También cambió `audio.json`: `hash` es el SHA-256 completo, y `settings` guarda los ajustes de la voz. La 019 agregó `fileHash`, el SHA-256 del contenido del archivo, y el nombre del archivo lleva sus primeros 8 caracteres.

- [ ] **Step 1:** `pnpm add zod`

- [ ] **Step 2: fixtures y tests que fallan.** Un fixture válido `lib/content/__fixtures__/ok/` con 2 puntos separados 128 m (`-54.8075,-68.3040` y `-54.8075,-68.3060`) y sin audio. Los demás casos se arman en el test copiando el fixture a un directorio temporal y cambiando un archivo.

| Test | Cambio sobre el fixture | Aserción |
|---|---|---|
| valid draft has no issues | ninguno | `issues` es `[]` y `tour.points.map(p => p.id)` es `['01-uno', '02-dos']` |
| default radius | punto sin `radiusM` | `tour.points[0].radiusM === 35` |
| draft with no points | `order: []` y sin archivos de puntos | `[]` |
| overlapping radii | segundo punto a `-68.3045` (unos 32 m) | un problema cuyo `message` contiene `overlap` y los dos ids |
| radii that barely overlap | los 2 puntos a 128 m, con `radiusM` 64 y 65 | un problema con `overlap` |
| radii that almost touch | los 2 puntos a 128 m, con `radiusM` 60 y 60 | `[]` |
| order references missing point | `order` con `09-nada` | problema con `09-nada` |
| point not in order | archivo `03-extra.md` fuera de `order` | problema con `03-extra` |
| duplicate in order | `['01-uno', '01-uno']` | problema que contiene `duplicate` |
| lat out of range | `lat: -95` | problema con `path` `points/01-uno.md` |
| radius out of range | `radiusM: 5` | problema con `radiusM` |
| bad point filename | `uno.md` | problema que nombra el archivo |
| invalid JSON in tour.json | texto roto | `tour` es `null`, un problema con `path` `tour.json`, no lanza |
| audio file missing | `audio.json` que apunta a un archivo inexistente | problema con la ruta del archivo |
| audio for unknown point | clave `09-nada` | problema con `09-nada` |
| published fails closed | `status: "published"` | reemplazado en 016 por `lib/content/publish.test.ts` |

`lib/content/visibility.test.ts`: `showDrafts({ VERCEL_ENV: 'production' })` es `false`; con `'preview'`, `'development'` y `{}` es `true`.

- [ ] **Step 3:** `pnpm exec vitest run lib/content`. Esperado: FAIL.

- [ ] **Step 4: implementar `schema.ts`, `load.ts`, `validate.ts`, `visibility.ts`.** `loadTour` nunca lanza por contenido mal formado: lo devuelve como `issues`. `listVisibleTours` carga todos, descarta los `draft` si `showDrafts()` es `false` y lanza si algún recorrido visible tiene problemas.

- [ ] **Step 5:** `pnpm exec vitest run lib/content`. Esperado: PASS.

- [ ] **Step 6: `scripts/validate-content.ts`**: valida todos los recorridos, imprime `tour: path: message` por problema y sale con código 1 si hay alguno. Scripts npm: `"content:validate": "tsx scripts/validate-content.ts"` y `"build": "pnpm content:validate && next build"`. Agregar `pnpm content:validate` a CI antes del build.

- [ ] **Step 7: contenido de `dev-test`.** `tour.json` con `status: "draft"`, título `Recorrido de prueba`, `order: ["01-uno", "02-dos", "03-tres"]`. Tres puntos con radio 35 y coordenadas provisorias sobre la costanera: `-54.8075, -68.3040`, `-54.8075, -68.3060`, `-54.8075, -68.3080`. Cuerpo de cada punto: una línea que diga qué tono suena. Julián reemplaza las coordenadas antes de 008.

- [ ] **Step 8: `scripts/make-test-tones.ts`.** Sin dependencias. Para el punto n (1, 2, 3) genera un WAV PCM mono de 16 bits a 8000 Hz y 20 s: grupos de n pitidos de 880 Hz (150 ms de tono, 150 ms de silencio) repetidos cada 2 s. Nombre: `public/audio/dev-test/<id>.<hash>.wav`, con los primeros 8 caracteres hex del SHA-256 del archivo. Borra los WAV viejos de esa carpeta y escribe `audio.json` con `durationS` calculado como muestras / 8000, `voice: "test-tone"`, `model: "none"`, `settings: {}`. Script npm: `"content:test-tones": "tsx scripts/make-test-tones.ts"`. Correrlo y commitear lo generado (menos de 1 MB en total).

- [ ] **Step 9:** `pnpm content:validate`. Esperado: sin problemas, código 0.

- [ ] **Step 10: commit** `feat: add content schema, validator and dev test tour`

### Task 004: Motor, detección de llegada

**Files:**
- Create: `lib/tour-engine/types.ts`, `lib/tour-engine/geofence.ts`
- Test: `lib/tour-engine/geofence.test.ts`

**Interfaces:**
- Consumes: `distanceM`.
- Produces:

```ts
// lib/tour-engine/types.ts
export type PointId = string
export interface EnginePoint { id: PointId; lat: number; lng: number; radiusM: number }
export interface PositionFix { lat: number; lng: number; accuracyM: number; timestampMs: number }

// lib/tour-engine/geofence.ts
export const MAX_ACCURACY_M = 50
export const REQUIRED_CONSECUTIVE_FIXES = 2
export interface GeofenceState { counts: Readonly<Record<PointId, number>>; lastFix: PositionFix | null }
export function createGeofence(): GeofenceState
export function updateGeofence(state: GeofenceState, points: readonly EnginePoint[], fix: PositionFix): GeofenceState
export function confirmedInside(state: GeofenceState): PointId[]   // puntos con counts >= 2
```

Reglas de `updateGeofence`:
- Lectura con `lat`, `lng` o `accuracyM` no finitos, o `accuracyM > 50`: devuelve el mismo `state` (misma referencia). No suma ni corta rachas.
- Lectura válida: para cada punto, si `distanceM <= radiusM` el contador sube 1; si no, vuelve a 0. `lastFix` pasa a ser esta lectura.
- No muta la entrada.

- [ ] **Step 1: tests que fallan.** Helpers del archivo de test:

```ts
const A: EnginePoint = { id: 'a', lat: -54.8075, lng: -68.304, radiusM: 35 }
const B: EnginePoint = { id: 'b', lat: -54.8075, lng: -68.306, radiusM: 35 }
const FAR = { lat: -54.8, lng: -68.3 }
const fix = (p: { lat: number; lng: number }, accuracyM = 10): PositionFix =>
  ({ lat: p.lat, lng: p.lng, accuracyM, timestampMs: 0 })
const feed = (fixes: PositionFix[]) =>
  fixes.reduce((s, f) => updateGeofence(s, [A, B], f), createGeofence())
```

| Test | Lecturas | `confirmedInside` |
|---|---|---|
| one fix is not enough | A | `[]` |
| two consecutive fixes confirm | A, A | `['a']` |
| a jump away resets the streak | A, FAR, A | `[]` |
| leaving unconfirms | A, A, FAR | `[]` |
| accuracy of exactly 50 is accepted | A(50), A(50) | `['a']` |
| accuracy of 50.01 is ignored | A(50.01), A(50.01) | `[]` |
| an ignored fix does not break the streak | A(10), A(80), A(10) | `['a']` |
| an ignored fix does not count | A(10), A(80) | `[]` |
| NaN coordinates are ignored | A, `{ lat: NaN, ... }`, A | `['a']`, sin lanzar |
| a fix on the edge is inside | punto a 34 m al norte de A (lat + 0.000306), dos veces | `['a']` |
| a fix just outside is outside | punto a 37 m al norte de A (lat + 0.000333), dos veces | `[]` |
| moving from A to B | A, A, B, B | `['b']` |

Además: `updateGeofence(s, [A, B], fix(A, 80))` devuelve `s` con `toBe`, y con el estado congelado (`Object.freeze`) ninguna llamada lanza.

- [ ] **Step 2:** `pnpm exec vitest run lib/tour-engine/geofence.test.ts`. Esperado: FAIL.
- [ ] **Step 3: implementar `types.ts` y `geofence.ts`.**
- [ ] **Step 4:** el mismo comando. Esperado: PASS.
- [ ] **Step 5: commit** `feat: add geofence detection to tour engine`

### Task 005: Motor, reglas de reproducción

**Files:**
- Modify: `lib/tour-engine/types.ts`
- Create: `lib/tour-engine/engine.ts`, `lib/tour-engine/index.ts`
- Test: `lib/tour-engine/engine.test.ts`

**Interfaces:**
- Consumes: `GeofenceState`, `createGeofence`, `updateGeofence`, `confirmedInside`, `EnginePoint`, `PositionFix`, `PointId`.
- Produces (se agregan a `types.ts`):

```ts
export type EngineEvent =
  | { type: 'position'; fix: PositionFix }
  | { type: 'audio-playing'; pointId: PointId }   // el elemento emitió 'playing'
  | { type: 'audio-paused'; pointId: PointId }    // 'pause' que no es fin de pista
  | { type: 'audio-ended'; pointId: PointId }
  | { type: 'audio-blocked'; pointId: PointId }   // play() rechazó con NotAllowedError
  | { type: 'audio-failed'; pointId: PointId }    // error de carga o de decodificación
  | { type: 'user-play'; pointId: PointId }
  | { type: 'user-pause' }
  | { type: 'user-resume' }

export type EngineAction =
  | { type: 'play'; pointId: PointId }
  | { type: 'pause' }
  | { type: 'resume' }

export type AudioStatus =
  | { status: 'idle' }
  | { status: 'requested' | 'playing' | 'paused' | 'blocked' | 'failed'; pointId: PointId }

export interface EngineState {
  points: readonly EnginePoint[]
  geofence: GeofenceState
  triggeredIds: readonly PointId[]   // puntos para los que ya se pidió reproducir, solos o a mano
  pendingId: PointId | null          // llegó mientras sonaba otro
  audio: AudioStatus
  userPaused: boolean
  unconfirmedPauses: number          // pausas pedidas que el elemento todavía no confirmó con audio-paused
  resumedSincePause: boolean         // se pidió retomar después de la última pausa
}
```

```ts
// lib/tour-engine/engine.ts
export function createEngine(points: readonly EnginePoint[]): EngineState
export function step(state: EngineState, event: EngineEvent): { state: EngineState; actions: EngineAction[] }
export function isPlaying(state: EngineState): boolean          // audio.status === 'playing'
export function currentPointId(state: EngineState): PointId | null   // null si idle
```

`index.ts` reexporta todo lo de `types.ts`, `engine.ts` y las constantes de `geofence.ts`.

Reglas de `step`. "Ocupado" significa `audio.status` en `requested`, `playing` o `paused`. `blocked`, `failed` e `idle` no ocupan.

- **Disparo automático** (se evalúa después de `position`, `audio-ended`, `audio-failed`, `audio-blocked` y `user-resume`): candidato es el primer punto de `confirmedInside` que no está en `triggeredIds`.
  - Sin candidato: `pendingId = null`.
  - Con candidato y (ocupado o `userPaused`): `pendingId = candidato`, sin acción.
  - Con candidato, libre y sin `userPaused`: acción `play`, el punto entra en `triggeredIds`, `audio = requested`, `pendingId = null`.
- `position`: actualiza `geofence` y evalúa el disparo.
- `audio-playing`, `audio-paused`, `audio-ended`, `audio-blocked`, `audio-failed`: si `pointId` no es el de `audio`, se ignora. Si coincide: `playing`, `paused`, `idle`, `blocked` o `failed`, respectivamente. Excepción: `audio-paused` solo se aplica si `audio.status` es `playing`. Al cambiar `src` el elemento puede emitir un `pause` del audio anterior, y no tiene que pisar un `requested`.
- `audio-playing` que coincide, además: si `unconfirmedPauses` es 0, `userPaused = false`. Retomar con los auriculares o la pantalla de bloqueo cuenta como "Seguir" (decisión de Julián, 028). Si queda una pausa sin confirmar, el evento puede ser anterior a la pausa y no la levanta.
- `audio-paused` que coincide, además, en cualquier estado: resta 1 a `unconfirmedPauses`, con mínimo 0. Si ya era 0, la pausa vino de afuera y `resumedSincePause = false`.
- `user-play`: id desconocido se ignora. Si no: acción `play` aunque esté sonando otro, el punto entra en `triggeredIds`, `audio = requested`, `userPaused = false`. Si `pendingId` es ese punto, pasa a `null`.
- Toda acción `play` pone `unconfirmedPauses` en 0: cargar otro audio descarta los eventos del anterior.
- `user-pause`: `userPaused = true`. Si `audio` está en `requested`, `playing` o `paused`, acción `pause` y `audio.status` pasa a `paused` en el acto (así una pausa pedida antes del evento `playing` no deja el estado trabado). En `paused` también se emite, porque puede haber un `resume` en camino.
  - Suma 1 a `unconfirmedPauses`, salvo que el audio ya esté pausado: en ese caso el elemento no emite otro `pause`. Ya está pausado si `resumedSincePause` es `false` y además `audio` está en `paused` o `unconfirmedPauses` es mayor que 0.
  - `resumedSincePause = false`.
- `user-resume`: `userPaused = false`. Si `audio` está en `paused` o `requested`, acción `resume` y `resumedSincePause = true`. En `requested` hace falta porque una pausa del sistema durante la carga se ignora. Si no, evalúa el disparo.
- Nunca muta `state` ni lanza.

Límites aceptados (028):

- **Pausa del sistema durante la carga y después pausa manual.** El caso 26 obliga a ignorar ese `audio-paused`, así que el motor espera una confirmación que puede no llegar. La primera vez que se retoma desde afuera, la pausa manual no se levanta. Se sale con "Seguir", reproduciendo un punto a mano o pausando y retomando otra vez.
- **Retomar desde afuera y pausar en la app antes de que llegue el `audio-playing`.** Pasa con el audio ya en pausa, manual o del sistema: el evento parece posterior y levanta la pausa manual. El audio queda en pausa, pero si después falla con la persona dentro de otro punto, ese punto suena pese a la pausa.

- [ ] **Step 1: tests que fallan.** Mismos `A`, `B`, `FAR` y `fix` que en Task 004, más `C` en `-54.8075, -68.308` y:

```ts
const pos = (p: { lat: number; lng: number }, acc = 10): EngineEvent => ({ type: 'position', fix: fix(p, acc) })
const arrive = (p: EnginePoint): EngineEvent[] => [pos(p), pos(p)]
const run = (events: EngineEvent[], from = createEngine([A, B, C])) =>
  events.reduce(
    (acc, e) => { const r = step(acc.state, e); return { state: r.state, actions: [...acc.actions, ...r.actions] } },
    { state: from, actions: [] as EngineAction[] },
  )
const playing = (id: string): EngineEvent => ({ type: 'audio-playing', pointId: id })
const ended = (id: string): EngineEvent => ({ type: 'audio-ended', pointId: id })
```

| # | Test | Eventos | Aserciones |
|---|---|---|---|
| 1 | one fix does not trigger | `pos(A)` | `actions` es `[]` |
| 2 | arriving triggers play | `arrive(A)` | `actions` es `[{ type: 'play', pointId: 'a' }]`; `audio` es `{ status: 'requested', pointId: 'a' }`; `isPlaying` es `false` |
| 3 | playing comes from the audio element | `arrive(A)`, `playing('a')` | `isPlaying` es `true` |
| 4 | a point triggers only once | `arrive(A)`, `playing('a')`, `ended('a')`, `pos(FAR)`, `arrive(A)` | exactamente un `play` |
| 5 | does not interrupt, queues the next point | `arrive(A)`, `playing('a')`, `arrive(B)` | un solo `play` (a); `pendingId === 'b'` |
| 6 | pending plays when audio ends and still inside | caso 5 + `ended('a')` | última acción `play b`; `pendingId === null` |
| 7 | pending is dropped if the person left | caso 5 + `pos(FAR)`, `ended('a')` | ningún `play b`; `pendingId === null`; `triggeredIds` no contiene `'b'` |
| 8 | a missed point triggers on a later visit | caso 7 + `arrive(B)` | última acción `play b` |
| 9 | manual pause stops auto triggers | `arrive(A)`, `playing('a')`, `user-pause`, `audio-paused a`, `arrive(B)` | acciones: `play a`, `pause`; `pendingId === 'b'` |
| 10 | resume continues, then plays pending | caso 9 + `user-resume`, `playing('a')`, `ended('a')` | acciones siguientes: `resume`, `play b` |
| 11 | pause with nothing playing blocks triggers until resume | `user-pause`, `arrive(A)`, `user-resume` | `actions` es `[play a]`, emitido recién en `user-resume` |
| 12 | manual play works without GPS | `user-play c` | `[play c]` |
| 13 | manual play counts as triggered | `user-play c`, `playing('c')`, `ended('c')`, `arrive(C)` | un solo `play` |
| 14 | manual play interrupts | `arrive(A)`, `playing('a')`, `user-play b` | última acción `play b`; `audio.pointId === 'b'` |
| 15 | blocked play is not playing | `arrive(A)`, `audio-blocked a` | `audio` es `{ status: 'blocked', pointId: 'a' }`; `isPlaying` es `false` |
| 16 | blocked point can be retried by hand | caso 15 + `user-play a` | última acción `play a` |
| 17 | failed audio does not block the next point | `arrive(A)`, `audio-failed a`, `arrive(B)` | última acción `play b` |
| 18 | a pause the user did not ask for holds the queue | `arrive(A)`, `playing('a')`, `audio-paused a`, `arrive(B)` | sin acciones nuevas; `audio.status === 'paused'`; `userPaused === false`; `pendingId === 'b'` |
| 19 | resume after an external pause | caso 18 + `user-resume` | última acción `resume` |
| 20 | skipped points do not matter | `arrive(A)`, `playing('a')`, `ended('a')`, `arrive(C)` | acciones `play a`, `play c` |
| 21 | a GPS jump does not trigger | `pos(A)`, `pos(FAR)`, `pos(A)` | `[]` |
| 22 | bad accuracy never triggers | `pos(A, 80)` tres veces | `[]` |
| 23 | stale audio events are ignored | `arrive(A)`, `playing('a')`, `ended('b')` | `audio` sigue en `playing a` |
| 24 | unknown point id is ignored | `user-play zzz` | `[]` y el estado es `toEqual` al inicial |
| 25 | step does not mutate | estado congelado en profundidad, todos los eventos del caso 10 | no lanza |
| 26 | a pause event before playing is ignored | `arrive(A)`, `audio-paused a` | `audio` sigue en `{ status: 'requested', pointId: 'a' }` |
| 27 | pausing a requested play can be resumed | `arrive(A)`, `user-pause`, `user-resume` | acciones `play a`, `pause`, `resume`; después de `user-pause`, `audio.status === 'paused'` |
| 28 | resuming from outside lifts a manual pause | `arrive(A)`, `playing('a')`, `user-pause`, `audio-paused a`, `playing('a')`, `arrive(B)`, `ended('a')` | `userPaused === false` desde el segundo `playing('a')`; última acción `play b` |
| 29 | same, over an already paused audio | `arrive(A)`, `playing('a')`, `audio-paused a`, `user-pause`, `playing('a')` | `userPaused === false` |
| 30 | a playing event in flight does not lift the pause | `arrive(A)`, `playing('a')`, `user-pause`, `playing('a')`, `audio-paused a` | `userPaused === true`; `audio.status === 'paused'` |
| 31 | same, right after resuming | `arrive(A)`, `playing('a')`, `audio-paused a`, `user-resume`, `user-pause`, `playing('a')`, `audio-paused a` | `userPaused === true` |
| 32 | resume works after a system pause while loading | `arrive(A)`, `audio-paused a`, `user-resume` | acciones `play a`, `resume` |

- [ ] **Step 2:** `pnpm exec vitest run lib/tour-engine/engine.test.ts`. Esperado: FAIL.
- [ ] **Step 3: implementar `engine.ts` e `index.ts`.** Una función interna `evaluateAutoTrigger(state)` concentra la regla de disparo.
- [ ] **Step 4:** `pnpm exec vitest run lib/tour-engine`. Esperado: PASS en `geofence.test.ts` y `engine.test.ts`.
- [ ] **Step 5:** `grep -rnE "from '(react|next|leaflet|node:)" lib/tour-engine lib/geo`. Esperado: sin resultados.
- [ ] **Step 6: commit** `feat: add playback rules to tour engine`

### Task 006: Adaptadores del navegador

**Files:**
- Create: `lib/browser/audio-player.ts`, `lib/browser/geolocation.ts`, `lib/browser/wake-lock.ts`
- Test: `lib/browser/audio-player.test.ts`, `lib/browser/geolocation.test.ts`, `lib/browser/wake-lock.test.ts`

Los tests corren en Node con objetos falsos. No se agrega jsdom.

**Interfaces:**
- Consumes: de `lib/tour-engine/types.ts`, solo tipos: `PointId`, `PositionFix`, `EngineEvent`. Esta tarea puede empezar sin 005: si `EngineEvent` todavía no existe, declara `AudioPlayerEvent` con la forma de abajo y 005 la deja como `Extract`.
- Produces:

```ts
// lib/browser/audio-player.ts
export type AudioPlayerEvent = Extract<EngineEvent, { type: `audio-${string}` }>
export interface AudioPlayer {
  unlock(): Promise<boolean>                 // se llama dentro del toque de "Empezar"
  play(pointId: PointId, src: string): void
  pause(): void
  resume(): void
  dispose(): void
}
export function createAudioPlayer(el: HTMLAudioElement, onEvent: (e: AudioPlayerEvent) => void): AudioPlayer

// lib/browser/geolocation.ts
export type GeoError = 'denied' | 'unavailable' | 'timeout' | 'unsupported'
export function watchPosition(
  onFix: (fix: PositionFix) => void,
  onError: (error: GeoError) => void,
  geo?: Geolocation,                         // por defecto navigator.geolocation
): () => void                                // corta el seguimiento

// lib/browser/wake-lock.ts
export type WakeLockResult = 'active' | 'unsupported' | 'denied'
export interface ScreenWakeLock { acquire(): Promise<WakeLockResult>; release(): Promise<void> }
export function createScreenWakeLock(nav?: Navigator, doc?: Document): ScreenWakeLock
```

Comportamiento del reproductor:
- Usa solo el elemento que recibe. No crea otros.
- `unlock()`: asigna a `el.src` un WAV silencioso corto en data URI, llama a `el.play()`, y al resolver pausa. Devuelve `true` si resolvió y `false` si rechazó. No emite eventos.
- `play(id, src)`: recuerda `id`, asigna `el.src`, llama a `el.play()`. Si la promesa rechaza con `NotAllowedError` emite `audio-blocked`. Con `AbortError` no emite nada. Con cualquier otro error emite `audio-failed`. Un rechazo que llega cuando el punto actual ya es otro se descarta.
- Eventos del elemento: `playing` emite `audio-playing`; `pause` emite `audio-paused` salvo que `el.ended` sea `true`; `ended` emite `audio-ended`; `error` emite `audio-failed`. Todos con el id actual. Durante `unlock()` no se emite nada.
- `resume()` llama a `el.play()` con el mismo manejo de rechazos. `dispose()` saca los listeners y pausa.

`watchPosition` usa `{ enableHighAccuracy: true, maximumAge: 0, timeout: 30000 }`. Convierte `coords.latitude`, `coords.longitude`, `coords.accuracy` y `timestamp`. Códigos de error: 1 `denied`, 2 `unavailable`, 3 `timeout`. Sin `geo`, llama a `onError('unsupported')` y devuelve una función vacía.

`createScreenWakeLock`: `acquire()` devuelve `unsupported` si no hay `nav.wakeLock`, `denied` si `request('screen')` rechaza, `active` si resuelve. Mientras esté adquirido, en cada `visibilitychange` con `doc.visibilityState === 'visible'` lo vuelve a pedir. `release()` suelta el centinela y saca el listener.

- [ ] **Step 1: tests que fallan.** `FakeAudio` es una clase del test que extiende `EventTarget`, con `src`, `ended`, `pause()` y un `play()` cuyo resultado controla el test.

| Archivo | Test | Aserción |
|---|---|---|
| audio-player | play sets src on the same element | después de dos `play` con distinto `src`, el elemento es el mismo y `el.src` es el segundo |
| audio-player | playing event maps to audio-playing | `el.dispatchEvent(new Event('playing'))` produce `{ type: 'audio-playing', pointId: 'a' }` |
| audio-player | NotAllowedError maps to audio-blocked | `play()` rechaza con `DOMException('', 'NotAllowedError')` y se emite `audio-blocked a` |
| audio-player | AbortError emits nothing | rechazo `AbortError`: `onEvent` no se llama |
| audio-player | other rejections map to audio-failed | rechazo `NotSupportedError`: `audio-failed a` |
| audio-player | a late rejection for an old point is dropped | `play('a')` pendiente, `play('b')`, después rechaza la de `a` con `NotAllowedError`: no hay evento para `a` |
| audio-player | pause at end of track is not audio-paused | `el.ended = true` y evento `pause`: nada. Evento `ended`: `audio-ended a` |
| audio-player | error event maps to audio-failed | evento `error`: `audio-failed a` |
| audio-player | unlock emits no events and reports the result | `unlock()` resuelve `true` y `onEvent` no se llamó, aunque el elemento emita `playing` y `pause` |
| audio-player | unlock reports false when blocked | `play()` rechaza: `unlock()` resuelve `false` |
| audio-player | dispose removes listeners | después de `dispose()`, un evento `playing` no llama a `onEvent` |
| geolocation | maps a position to PositionFix | `{ coords: { latitude: -54.8, longitude: -68.3, accuracy: 12 }, timestamp: 5 }` produce `{ lat: -54.8, lng: -68.3, accuracyM: 12, timestampMs: 5 }` |
| geolocation | maps error codes | 1, 2 y 3 producen `denied`, `unavailable`, `timeout` |
| geolocation | passes high accuracy options | las opciones recibidas son `{ enableHighAccuracy: true, maximumAge: 0, timeout: 30000 }` |
| geolocation | stop clears the watch | la función devuelta llama a `clearWatch` con el id que devolvió `watchPosition` |
| geolocation | unsupported | con `geo` en `undefined`: `onError('unsupported')` |
| wake-lock | unsupported | `nav` sin `wakeLock`: `'unsupported'` |
| wake-lock | denied | `request` rechaza: `'denied'` |
| wake-lock | active | `request` resuelve: `'active'`, llamado con `'screen'` |
| wake-lock | re-acquires when visible again | después de `acquire()`, `visibilitychange` con `visible`: `request` llamado 2 veces |
| wake-lock | does not re-acquire after release | después de `release()`, `visibilitychange`: `request` sigue en 1 llamada |

- [ ] **Step 2:** `pnpm exec vitest run lib/browser`. Esperado: FAIL.
- [ ] **Step 3: implementar los tres archivos.**
- [ ] **Step 4:** `pnpm exec vitest run lib/browser`. Esperado: PASS.
- [ ] **Step 5: commit** `feat: add audio, geolocation and wake lock adapters`

### Task 007: Página de prueba en vivo

**Files:**
- Create: `lib/session/session.ts`, `components/live/useTourSession.ts`, `components/live/LiveTour.tsx`, `components/live/DebugPanel.tsx`, `app/recorridos/[slug]/en-vivo/page.tsx`
- Modify: `app/page.tsx`, `app/layout.tsx` (`lang="es"`, título), `.github/workflows/ci.yml` (build de producción)
- Test: `lib/session/session.test.ts`

**Interfaces:**
- Consumes: `createEngine`, `step`, `isPlaying`, `EngineState`, `EngineEvent`, `EnginePoint`; `AudioPlayer`, `AudioPlayerEvent`, `createAudioPlayer`; `watchPosition`, `GeoError`; `createScreenWakeLock`, `WakeLockResult`; `listVisibleTours`, `Tour`; `distanceM`.
- Produces:

```ts
// lib/session/session.ts (sin React ni DOM)
export interface TourSession {
  getState(): EngineState
  dispatch(event: EngineEvent): void
  subscribe(listener: () => void): () => void
  dispose(): void
}
export function createTourSession(opts: {
  points: readonly EnginePoint[]
  srcFor: (pointId: PointId) => string
  createPlayer: (onEvent: (e: AudioPlayerEvent) => void) => AudioPlayer
}): TourSession
```

`dispatch` llama a `step`, guarda el estado, ejecuta las acciones sobre el reproductor (`play` llama a `player.play(id, srcFor(id))`, `pause` a `player.pause()`, `resume` a `player.resume()`) y avisa a los suscriptores. Los eventos del reproductor entran por `dispatch`.

```ts
// app/recorridos/[slug]/en-vivo/page.tsx (server component)
export const dynamicParams = false
export async function generateStaticParams(): Promise<{ slug: string }[]>   // slugs de listVisibleTours()
// Pasa a <LiveTour> un objeto serializable:
export interface LiveTourData {
  slug: string; title: string; debug: boolean                       // debug = showDrafts()
  points: { id: string; title: string; lat: number; lng: number; radiusM: number; audioSrc: string | null }[]
}
```

`audioSrc` es `'/' + audio[id].file` o `null`. Un punto sin audio aparece en la lista deshabilitado y no entra al motor.

Pantalla (`LiveTour`, client component), con estos textos:
- Antes de empezar: título, aviso `Mantené la pantalla prendida durante el recorrido.` y botón `Empezar`.
- El toque de `Empezar`, en este orden y dentro del mismo handler: `player.unlock()`, `wakeLock.acquire()`, `watchPosition(...)`.
- Si el wake lock devuelve `unsupported` o `denied`: `Tu navegador no puede mantener la pantalla prendida. Tocala cada tanto para que no se bloquee.`
- Error de GPS `denied`, `unavailable` o `unsupported`: `No pudimos usar tu ubicación. Podés reproducir cada punto a mano.` Con `timeout` se muestra `Buscando señal de GPS...` y se sigue esperando.
- Lista de puntos: cada uno con un botón que despacha `user-play`. Marca cuál suena (según `isPlaying`), cuál está pendiente y cuáles ya sonaron.
- Controles: `Pausar` (`user-pause`) y `Seguir` (`user-resume`).
- `audio.status === 'blocked'`: botón grande `Tocá para escuchar`, que despacha `user-play` del punto bloqueado.
- `audio.status === 'failed'`: `No se pudo cargar el audio.` y botón `Reintentar` (`user-play`).
- Un solo `<audio>` en el árbol, con `ref`, `preload="auto"` y `playsInline`.

`DebugPanel` (solo si `debug`): precisión de la última lectura, si fue ignorada (más de 50 m), distancia a cada punto, `audio.status`, `pendingId`, y por punto un botón `Simular llegada` que despacha dos eventos `position` en sus coordenadas con precisión 5.

`app/page.tsx`: lista de `listVisibleTours()` con link a `/recorridos/<slug>/en-vivo`. Si no hay ninguno: `Todavía no hay recorridos publicados.`

- [ ] **Step 1 (Julián): proyecto en Vercel.** Conectar el repo, activar "Enable access to System Environment Variables" y decidir cómo abre los previews desde el teléfono: sesión de Vercel iniciada en el navegador del teléfono, o protección de previews apagada.

- [ ] **Step 2: tests que fallan** en `lib/session/session.test.ts`, con un `AudioPlayer` falso que anota llamadas y guarda `onEvent`.

| Test | Pasos | Aserción |
|---|---|---|
| a play action reaches the player with its src | dos `position` en A | `player.play` llamado una vez con `('a', '/audio/x/a.wav')` |
| player events feed the engine | lo anterior + el player emite `audio-playing a` | `isPlaying(session.getState())` es `true` |
| pause and resume reach the player | `user-pause` sonando; después el player emite `audio-paused a`, y `user-resume` | `player.pause` y `player.resume` llamados una vez cada uno |
| subscribers are notified once per dispatch | suscriptor + un `dispatch` | llamado 1 vez |
| unsubscribe stops notifications | desuscribir + `dispatch` | no se llama |
| dispose disposes the player | `dispose()` | `player.dispose` llamado |

- [ ] **Step 3:** `pnpm exec vitest run lib/session/session.test.ts`. Esperado: FAIL.
- [ ] **Step 4: implementar `lib/session/session.ts`.**
- [ ] **Step 5:** el mismo comando. Esperado: PASS.
- [ ] **Step 6: `useTourSession.ts`**: crea la sesión una vez por montaje con el `<audio>` del `ref`, expone el estado con `useSyncExternalStore` y hace `dispose` al desmontar.
- [ ] **Step 7: `page.tsx`, `LiveTour.tsx`, `DebugPanel.tsx`, `app/page.tsx`** según lo descripto. Estilo mínimo con Tailwind, botones de al menos 48 px de alto.
- [ ] **Step 8: verificar el build en CI, no en la Mac** (`next build` también hace typecheck). El paso `pnpm build` de CI tiene que listar `/recorridos/dev-test/en-vivo` como estática. Agregar a `ci.yml` un segundo paso, `VERCEL_ENV=production pnpm build`: termina bien y esa ruta no aparece.
- [ ] **Step 9: verificar en el navegador.** Pedirle OK a Julián antes de levantar `pnpm dev`, o usar el preview del PR. En `/recorridos/dev-test/en-vivo`: tocar `Empezar`, tocar `Simular llegada` del punto 1 y confirmar que suena un pitido por grupo y la lista lo marca sonando; con ese audio en curso, `Simular llegada` del punto 2 lo marca pendiente y suena al terminar el primero. Apagar el servidor al terminar.
- [ ] **Step 10: commit** `feat: add live test page wired to the tour engine`

### Task 008: Prueba en la calle con el recorrido de prueba (Julián)

**Files:**
- Modify: `content/tours/dev-test/points/*.md` (coordenadas reales)
- Create: `docs/field-tests/2026-MM-DD-dev-test.md` (notas de la caminata)

**Interfaces:**
- Consumes: el preview de Vercel de `main` o de un PR, en `/recorridos/dev-test/en-vivo`.
- Produces: hallazgos escritos, cada uno como tarea `proposed` si pide trabajo. Son entrada de la tarea 010.

- [ ] **Step 1 (Julián): elegir 3 lugares** a no menos de 80 m entre sí, cerca de donde está, y pasar las coordenadas (por ejemplo con clic derecho en OpenStreetMap). El agente las carga en los 3 archivos, corre `pnpm content:validate` y abre el PR.
- [ ] **Step 2 (Julián): caminar** con el teléfono y el debug a la vista. En cada punto anotar: si sonó solo, a cuántos metros según el panel, precisión informada, si la pantalla se mantuvo prendida.
- [ ] **Step 3 (Julián): probar a propósito:** llegar al punto 2 mientras suena el 1; pausar y llegar a un punto; bloquear la pantalla 30 segundos y volver; cambiar de app y volver; reproducir un punto a mano lejos de él. Si puede, repetir en un segundo teléfono (iPhone y Android).
- [ ] **Step 4:** el agente pasa las notas a `docs/field-tests/` (teléfono, sistema, navegador, resultado por punto) y propone tareas para cada falla reproducible.
- [ ] **Step 5: commit** `docs: add dev-test field test notes`

**Aceptación de la fase 1:** los tres tonos sonaron solos al llegar caminando, en al menos un teléfono, sin tocar nada después de `Empezar`. Si no, las fallas quedan escritas como tareas antes de empezar la fase 2.

---

## Fases siguientes

Cada fase se detalla, con pasos y tests, cuando empieza. Acá va lo que no debería cambiar.

### Fase 2: Web completa (009 a 012)

**Objetivo:** las cuatro pantallas del diseño (Inicio, Recorrido, Preparación, En vivo), progreso guardado y funcionamiento sin conexión.

**Alcance:**
- 009: Inicio con mapa y lista; página del recorrido con descripción, puntos, fuentes, aviso de IA, duración y distancia calculadas.
- 010: Preparación (permiso de GPS, aviso de pantalla, `Empezar`) y En vivo con mapa, posición, punto actual, play, pausa y lista. Incluye las respuestas a fallas de GPS, play bloqueado y teselas sin cargar, y lo aprendido en 008.
- 011: progreso en el dispositivo y oferta de continuar.
- 012: service worker, descarga de audios en Preparación, recarga sin conexión, reintento o streaming si la descarga queda incompleta.

**Interfaces en las que se apoya:** `Tour`, `listVisibleTours`, `createTourSession`, `EngineState`, `createAudioPlayer`, `watchPosition`, `createScreenWakeLock`, `distanceM`. Para continuar un recorrido, 011 necesita sembrar `triggeredIds` al crear el motor: se agrega un segundo parámetro opcional a `createEngine`, sin cambiar el resto.

**Decisiones que se toman al empezar:** `@serwist/turbopack` o un service worker escrito a mano (pesa cuánto del precache de assets de Next hay que resolver); forma de la URL de las pantallas; aspecto visual.

**Aceptación:**
- El mapa se crea una sola vez por pantalla y muestra la atribución de OpenStreetMap. No se precargan teselas.
- Con el GPS negado, el recorrido completo se puede escuchar a mano.
- Con el modo avión puesto después de preparar, recargar la página en vivo abre, ofrece continuar y reproduce todos los audios.
- La duración que se muestra sale de `audio.json` y la distancia de las coordenadas.
- Guion y voz de IA están indicados, con las fuentes visibles.

**Apagar el modo sin conexión (emergencia):** poner `IS_OFFLINE_ENABLED` en `false` en `lib/offline/switch.ts` y publicar. Se publica un worker en la misma URL y con el mismo alcance (`/`) que borra las cachés `audioguia:offline:*` y se desregistra; la app deja de ofrecer la descarga y sigue con streaming. Revertir el código no alcanza: cada teléfono conserva el worker que ya tiene. No hay que sacar la llamada a `register` de `lib/browser/offline-worker.ts`: sin ella Next.js no publica el worker. Llega a cada teléfono en su próxima visita con conexión, así que tiene que quedar publicado varios meses.

### Fase 3: Pruebas automáticas y flujo de agentes (013 y 015; 014 se adelanta a la fase 1)

**Objetivo:** que la IA pueda tomar tareas, probar la app y proponer tareas nuevas sin inventarse trabajo.

**Alcance:**
- 013: Playwright en Chromium y WebKit con una caminata simulada por `dev-test`, con recarga sin conexión a mitad de camino, corriendo en CI.
- 014: skill `/tomar-tarea [id]`.
- 015: skill `/probar-recorrido <slug>`.

**Interfaces en las que se apoya:** `pnpm tasks --ready` y `--check`; el formato de `tasks/`; `context.setGeolocation` con `accuracy` explícita (por defecto es 0); `context.setOffline`; la página en vivo con textos estables (`Empezar`, `Tocá para escuchar`).

**Aceptación:**
- CI corre typecheck, lint, tests del motor, validación de contenido y la caminata simulada en cada PR, sin llamar a ElevenLabs.
- La caminata incluye una lectura con precisión 80 m que no dispara y un salto de GPS que no dispara.
- La recarga sin conexión pasa en Chromium. En WebKit pasa o queda documentado por qué no se puede automatizar, con la prueba manual asignada a 022.
- `/tomar-tarea` se niega a tomar una tarea que no esté en `todo` o que tenga dependencias sin `done`, y nunca pasa nada a `todo` ni a `done`.
- `/probar-recorrido` deja cada hallazgo reproducible como tarea `proposed` con pasos y captura.

### Fase 4: Producción de contenido (016 a 020)

**Objetivo:** llevar un tema hasta un recorrido publicable, con datos verificados, aprobación humana y audio generado.

**Alcance:**
- 016: esquemas de `claims.json` y `approvals.json`, hash de aprobación, comando interactivo de aprobación, regla de permisos, reglas completas de `published`.
- 017: skill `/nuevo-recorrido`. El guion es texto plano: sin HTML, Markdown, espacios duros ni emojis compuestos, que la validación rechaza.
- 018: skill `/verificar-guion` con un agente que solo recibe guion y fuentes. Ninguna lista de espejos y acortadores es completa: el verificador juzga la independencia él mismo, abre la URL final y detecta dos medios que copian el mismo cable.
- 019: interfaz de proveedor de voz, script de generación con caché por hash, `--dry-run`, tope de gasto, y skill `/generar-audio`. Se prueba con un proveedor falso.
- 020: cuenta y clave de ElevenLabs, comparación de 2 o 3 voces, elección de Julián.

**Interfaces en las que se apoya:** `Tour`, `TourPoint`, `AudioEntry`, `loadTour`, `validateTour` (016 reemplazó el rechazo de `published` por las reglas reales), el formato de `audio.json`. De 016: `claimsFileSchema` y `hasEnoughSources` (`claims.ts`), `pointApprovalStatus` y `tourApprovalStatus` (`approvals.ts`), `approvalHash`, `tourApprovalHash`, `audioHash` y `reviewHash` (`hashes.ts`), `pointContentIssues` y `publishIssues` (`publish.ts`).

**Formas que se fijan al empezar la fase:** `approvalHash(point, claims)` cubre título, resumen, guion, datos con fuentes y veredictos, y coordenadas. `tourApprovalHash(tour, claims)` cubre título y descripción del recorrido con sus datos. `audioHash(text, voice, model, settings)` cubre solo eso, así una coordenada nueva vence la aprobación sin regenerar audio. Proveedor: `synthesize(text: string, voice: VoiceConfig): Promise<Uint8Array>`.

**`claims.json` (016):** `claims` (`subject`, `statement`, `type`, `sources`, `verdict`), `coordinates` por punto (`lat`, `lng`, `sources`, `verdict`) y `reviews` por punto o `tour` (`hash`, `date`). La 018 escribe los veredictos y después `reviews[subject] = { hash: reviewHash(tour, subject), date }`. `reviewHash` cubre lo mismo que la aprobación, veredictos incluidos: por eso va después de escribirlos, y cambiar uno a mano obliga a verificar de nuevo. Ni `reviewHash` ni `approvalHash` cubren `reviews`: no hay dependencia circular.

**Aceptación:**
- Un `published` sin fuentes suficientes, sin aprobación vigente o sin audio vigente hace fallar `pnpm content:validate` y el build.
- Un `hecho` sin fuente primaria o institucional y sin dos fuentes independientes es un error.
- Claude no puede correr el comando de aprobación ni editar `approvals.json` (regla de permisos del proyecto, probada).
- El script de audio se niega con un guion sin aprobar o cambiado; `--dry-run` muestra caracteres y costo sin llamar a la API; frena y pregunta antes de pasar US$15 acumulados, suscripción incluida; no regenera si el hash no cambió.
- La clave no aparece en ninguna salida ni en el repo.
- La duración de `audio.json` se mide del archivo generado.

### Fase 5: Primer recorrido en Ushuaia (021 y 022)

**Objetivo:** cumplir la sección "Terminado cuando" del diseño.

**Alcance:**
- 021: producir el recorrido de 5 o 6 puntos de punta a punta con las skills, hasta tener audios.
- 022: Julián escucha, camina, se corrigen coordenadas y radios, se pasa a `published` y se mergea.

**Interfaces en las que se apoya:** todo lo anterior. No agrega código salvo correcciones.

**Aceptación:**
- El recorrido está en `published` con todos los datos verificados y los guiones aprobados.
- La caminata simulada del recorrido real pasa en Chromium y WebKit.
- Julián completó el recorrido en Ushuaia con un teléfono y los audios sonaron al llegar a cada punto.
- Al menos una tarea nacida de `/probar-recorrido` llegó a `done`.

---

## Mapa de requisitos del diseño a tareas

| Requisito del diseño | Tareas |
|---|---|
| Recorrido de 5 o 6 puntos, en español, de punta a punta | 021, 022 |
| Skills que llevan un tema a un recorrido publicable | 017, 018, 019 |
| Verificación con fuentes y aprobación humana antes del audio | 016, 018, 019, 021 |
| Tareas como archivos, tablero por script, estados | 002, 014 |
| Detallar cada fase antes de empezarla | 023 |
| Aislamiento | 001, 014, 016, 020 |
| Pruebas por IA con GPS simulado que terminan en tareas | 013, 015 |
| Aviso de pantalla prendida, wake lock | 006, 007, 010 |
| Autoplay habilitado con un toque, un único elemento de audio | 006, 007 |
| Sin conexión después de preparar, service worker | 012 |
| Teselas OSM con atribución, sin descarga masiva | 009, 010 |
| Secretos fuera del repo y de la salida | 019, 020 |
| Sin watchers, typecheck y lint en CI | 001 |
| Motor puro, reusable | 004, 005 |
| Páginas estáticas, deploy en Vercel | 001, 007 |
| Estructura de `content/`, validación según estado, borradores ocultos en producción | 003, 016 |
| Duración y distancia calculadas | 003 (duración de tonos), 009, 019 |
| Radio 35 m por defecto, sin superposición | 003 |
| Guion de 150 a 300 palabras, voseo, texto propio | 016, 017 |
| `claims.json`: tipos, fuentes, veredictos, coordenadas verificadas | 016, 017, 018 |
| Flujo de 8 pasos | 017, 018, 016, 019, 021, 022 |
| Proveedor, comparación de voces, tope de US$15, `--dry-run`, hash, negarse sin aprobación | 019, 020 |
| Pantallas Inicio, Recorrido, Preparación, En vivo | 009, 010 |
| Reproducir cualquier punto a mano, con o sin GPS | 005, 007, 010 |
| Progreso guardado y continuar | 011 |
| Aviso de IA con fuentes a la vista | 009 |
| Reglas del motor (6) | 004, 005 |
| Tabla de fallas (5) | 007, 010, 012 |
| Tests del motor con saltos, mala precisión y puntos salteados | 004, 005 |
| Validación de contenido en CI | 003, 016 |
| Playwright Chromium y WebKit con recarga sin conexión | 013 |
| `/probar-recorrido` | 015 |
| Caminata real y recorrido de prueba solo en desarrollo | 003, 008, 022 |
| CI con typecheck, lint, motor, contenido y recorrido simulado | 001, 002, 003, 013 |
| "Terminado cuando" | 022 |
