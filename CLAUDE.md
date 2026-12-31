@AGENTS.md

# Audioguía v3

Audioguía web para caminar, que empieza en Ushuaia y suma otras ciudades: al llegar a cada punto, suena su historia.

- Diseño (fuente de verdad): `docs/superpowers/specs/2026-12-26-audioguia-v3-design.md`
- Plan: `docs/superpowers/plans/2026-12-26-audioguia-v3.md`
- Tareas: `tasks/NNN-<slug>.md`

Si existe `CLAUDE.local.md`, leelo también: tiene reglas de la máquina y no se sube.

## Flujo de tareas

- Estados: `proposed`, `todo`, `doing`, `review`, `done`, `blocked`.
- La IA crea tareas en `proposed`. Solo Julián las pasa a `todo`.
- Una rama `task/NNN-slug` y un PR por tarea. Solo Julián mergea; `done` llega con el merge.
- Excepción, delegada por Julián el 2026-12-26 para las tareas 009 a 013, 015 a 019 y 024 a 030, y el 2026-12-27 para las tareas 035 a 039, 045, 046, 048 y 049: quien orquesta las pasa a `todo`, pushea sus ramas y mergea sus PRs. Condiciones: revisión adversarial sin hallazgos abiertos, CI verde sobre el último commit y diff leído por quien orquesta. Si algo no cierra, el PR queda en draft y decide Julián. Quien implementa o revisa no mergea nunca.
- Al terminar, la tarea queda en `review` con la salida real de las pruebas en "Evidencia".
- Lo que quede fuera del alcance de una tarea se propone como tarea nueva.

## Comandos

- Gestor de paquetes: `pnpm`. Nunca `npx`. Los argumentos de un script van sin `--`: `pnpm tasks --check`.
- Una prueba: `pnpm exec vitest run <archivo>`. Sin watchers: `pnpm test` corre `vitest run`.
- Typecheck, lint y `pnpm build` corren en CI, no en la máquina local.
- Antes de levantar `pnpm dev` (puerto 4310) o cualquier proceso largo, se le pide OK a Julián.

## Código

- Interfaz y contenido en español rioplatense neutro con voseo. Código e identificadores en inglés.
- Dependencias: solo las que una tarea usa. Nada "por las dudas".
- `lib/tour-engine/` y `lib/geo/` no importan React, DOM, Leaflet ni Node.
- Un único elemento de audio para todo el recorrido. El estado "sonando" sale de los eventos del elemento, no de la intención de reproducir.
- Motor: ignora lecturas con precisión peor que 50 m; entrar a un punto requiere 2 lecturas seguidas dentro del radio; cada punto se dispara solo una vez.

## Contenido

- Radio por defecto: 35 m. Dos puntos del mismo recorrido no superponen radios.
- Guion de 150 a 300 palabras (se exige al publicar).
- Un recorrido `draft` no aparece en producción. Un `published` incompleto hace fallar el build.
- `pnpm content:approve <slug>` aprueba lo pendiente y escribe `approvals.json`. Lo corre solo Julián, en su terminal.
- `pnpm content:route <slug>` guarda en `route.json` el camino a pie entre los puntos. Se corre a mano, y de nuevo si cambian de lugar o de orden: ni la app ni CI llaman al servicio de rutas. Un `published` lo exige vigente. Un paso que se camina y el servicio esquiva se declara en `walkways.json`: solo lo declara una persona que lo confirmó en el lugar, nunca la IA por su cuenta.
- `pnpm content:map <slug>` guarda la imagen del mapa que el inicio muestra detrás del camino, en `public/images/<slug>/map.webp`, y sus datos en `map.json`. Se corre a mano después de `content:route`, y de nuevo si cambian los puntos, el camino o el estilo del mapa: ni el inicio ni CI llaman al servidor de mapas. Un `published` la exige vigente; la validación no nota un cambio de estilo.
- Mapa: fondo vectorial de OpenFreeMap, con datos de OpenStreetMap, dibujado por MapLibre dentro de Leaflet. El estilo es propio (`lib/map/base-style.ts`). Los créditos se ven al aparecer el mapa y después quedan detrás de una "i", como permiten las licencias. Sin descarga masiva.

## Secretos y aislamiento

- `ELEVENLABS_API_KEY` llega por variable de entorno desde un archivo de secretos fuera del repo. No se lee ese archivo ni se imprime la clave, y nunca va al repo ni a la salida de un script.
- CI no llama a ElevenLabs.
- No se edita nada fuera de este repo.
- El repo es público: sin datos personales, rutas de la máquina ni referencias a otros proyectos.
