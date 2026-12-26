---
id: "012"
title: Uso sin conexión
status: review
depends_on: ["010"]
---

## Contexto

Fase 2. Un turista puede no tener datos. Una vez preparado el recorrido, la app, sus datos y los audios funcionan sin conexión, incluso si se recarga la página. Solo el mapa de fondo puede faltar. Requiere un service worker.

Se detalla al empezar la fase. Primera decisión: `@serwist/turbopack` (9.6.0, sirve el worker desde un route handler) o un service worker escrito a mano. La guía de PWA de Next.js no trae caché offline propia.

## Criterios de aceptación

- Preparación descarga los audios del recorrido y muestra el avance.
- Descarga incompleta: se puede reintentar o empezar igual con streaming.
- Después de preparar, con el dispositivo sin conexión, recargar la página en vivo abre y reproduce todos los audios.
- Las teselas no se guardan en masa. Sin conexión el mapa puede faltar y la lista funciona.
- Publicar una versión nueva no deja a nadie con una app vieja rota: el worker se actualiza.
- Los audios se guardan por nombre con hash, así un audio regenerado no sirve el viejo.

## Cómo verificar

- En Chrome: preparar, activar "Offline" en DevTools, recargar, reproducir los 3 puntos de `dev-test`.
- En un teléfono: preparar, modo avión, recargar.
- Cortar la red durante la descarga y usar `Reintentar`.

## Evidencia

**Decisión: service worker escrito a mano, sin dependencia.** Desde Next.js 16.3, Turbopack compila un worker propio a partir de `navigator.serviceWorker.register(new URL(...))` y le pone una URL estable y el encabezado `Service-Worker-Allowed` (guía `migrating/turbopack.md`). Lo frágil era saber qué archivos con hash guardar, y se resuelve sin Serwist: `/recorridos/<slug>/archivos.json` se genera durante `next build`, cuando `.next/static` ya está escrito, y lista todos los archivos del build y los audios del recorrido. Leer solo el HTML no alcanza: nada en él nombra el código del mapa, que se carga después. El worker queda chico: la lógica está en `lib/offline/` y `lib/browser/`, probada con cachés y `fetch` falsos.

**En rojo**, con los módulos vacíos:

```
$ pnpm exec vitest run lib/offline
AssertionError: expected 200 to be 206 // Object.is equality
AssertionError: expected undefined to be 'saved' // Object.is equality
AssertionError: promise resolved "[]" instead of rejecting

$ pnpm exec vitest run <los 5 archivos de lib/browser y lib/session>
AssertionError: expected 'failed' to be 'ready' // Object.is equality
AssertionError: expected 'missing' to be 'stale' // Object.is equality
AssertionError: expected undefined to be 'no-space' // Object.is equality
 Test Files  5 failed (5)
      Tests  48 failed | 16 passed (64)
```

En la primera corrida fallaron 34 tests. Aparte: el worker armado, `3 failed`; navegador sin soporte y control del build, `4 failed | 14 passed (18)`. Sacando a propósito la protección de las otras pestañas:

```
× another open tab keeps its files, which go away once it is closed
      Tests  1 failed | 23 passed (24)
```

**Corrida de la primera entrega** (la final está abajo, después de la revisión):

```
$ pnpm exec vitest run lib/offline lib/browser lib/session scripts/check-offline-build.test.ts
 Test Files  23 passed (23)
      Tests  277 passed (277)
```

**Cómo quedó:**

- Cada recorrido tiene su caché, `audioguia:offline:v1:<slug>`: página, lista, código, estilos, fuentes y audios. El código compartido se repite entre recorridos; a cambio, limpiar uno no toca a los demás.
- Solo se guardan respuestas 200 completas y sin redirección; los audios, además, con el tamaño esperado. La página se guarda al final, así una actualización que falla deja entera la versión anterior. Reintentar baja solo lo que falta.
- "Ya funciona sin conexión" exige releer lo guardado, que esté todo, que la página, la lista y la página abierta sean de la misma versión (archivos y datos del recorrido) y que el worker controle la página. Se vuelve a comprobar en cada visita.
- El worker responde solo la página en vivo, `/_next/static/` y `/audio/`, del mismo origen. Las teselas y todo lo demás siguen directo al navegador. El worker no guarda nada: escribe solo la descarga.
- La página en vivo prefiere la red. Usa la copia si no hay red, si el servidor da 5xx o si tarda más de 5 segundos.
- Versión nueva: el worker se reemplaza sin recargar nada. Cada pestaña abierta marca que usa sus archivos (Web Locks) y no se borra nada mientras haya otra, ni cuando la propia página es de la versión vieja: en ese caso se ofrece `Recargar`.
- La descarga sigue si se toca `Empezar`. El registro ocurre al tocar `Descargar`: quien no descarga no tiene worker.
- Privacidad: sigue siendo cierto que no se guarda ni se envía la posición. Preparación ahora dice qué queda en el dispositivo.

**Desvíos:** se sumó a CI `scripts/check-offline-build.ts`, que compara la lista con el build real, porque acá no se puede correr `next build`.

**Cómo probarlo.** En desarrollo el worker no se registra, se quita el que haya quedado de un build local y Preparación dice que no se puede guardar. Hace falta un build: la preview.

1. En la preview, con Chrome, abrir **Inicio** (`/`). En DevTools, Application > Storage, `Clear site data`, y recargar Inicio. Entrar al recorrido y a `Hacer el recorrido` tocando los enlaces, sin escribir la URL ni recargar.
2. Tocar `Descargar`. Tiene que verse el avance y después "Recorrido descargado. Ya funciona sin conexión.".
3. Application > Service workers: uno activo con alcance `/`. Cache storage: `audioguia:offline:v1:dev-test`, con los 3 `.wav` y sin nada de `openstreetmap.org`.
4. Network > `Offline` y recargar. Tiene que abrir, habilitar `Empezar` y reproducir los 3 puntos con `Escuchar`. El mapa puede quedar sin fondo.
5. Reintento: borrar los datos, poner Network en `Slow 3G`, tocar `Descargar` y pasar a `Offline` a mitad. Tiene que aparecer "La descarga quedó incompleta"; volver a conectar y tocar `Reintentar`.
6. Sin esperar: borrar los datos, tocar `Descargar` y después `Empezar`. Con `Offline` a mitad de la descarga aparece un solo aviso sobre el mapa, que no mueve los botones y se cierra con `Cerrar`.
7. Rangos en Safari: en un iPhone, descargar, activar modo avión, recargar y escuchar los 3 puntos completos, pausando y siguiendo.
8. Versión nueva: con la URL de la rama (no la del commit), descargar, empezar y dejar un audio sonando. Publicar otro commit que cambie código de la app. La pestaña no se recarga y el audio sigue. Al abrir la misma URL en otra pestaña dice "Hay una versión más nueva"; descargarla ahí y comprobar que en la primera los 3 puntos siguen sonando.
9. Solo datos: publicar un commit que cambie únicamente una coordenada o un título. Al entrar con conexión tiene que decir "Hay una versión más nueva". Sin descargarla, recargar en `Offline`: abre la copia anterior y dice que funciona sin conexión.
10. Privado: en una ventana privada de Firefox y otra de Safari, o se descarga o avisa, y `Empezar` funciona igual.

Quien ya descargó en una preview anterior de esta rama tiene que borrar los datos del sitio antes de probar (paso 1): puede quedarle un worker con el alcance viejo `/recorridos/`, que le gana al nuevo.

Si la preview pide iniciar sesión, hay que entrar antes del paso 1. Una sesión vencida hace fallar la descarga, no la rompe.

**Límites conocidos:**

- Sin conexión solo abre la página en vivo. `Volver al recorrido` e Inicio necesitan red.
- El navegador puede borrar lo guardado (Safari, tras unos días sin visitar el sitio). La próxima visita lo detecta y vuelve a ofrecer la descarga.
- Una conexión que se cuelga sin cortarse deja la descarga detenida hasta que el navegador la da por perdida. Se puede empezar igual, o recargar y seguir desde donde quedó.
- Quien no descargó y tiene la pestaña vieja abierta depende de que el servidor siga sirviendo los audios anteriores.
- Señal débil con una versión nueva publicada: la página nueva puede llegar y su código no. Hay que recargar; sin red, o a los 5 segundos, abre la copia guardada.
- Al limpiar hay una carrera angosta: una pestaña que abre la versión anterior justo entre la consulta de Web Locks y el borrado puede perder archivos. Se arregla recargando.
- El tamaño se compara solo en los audios. Para el código, `blob()` ya viene descomprimido y CI prueba que la lista coincide con el disco al terminar el build, pero no que el servidor entregue esos mismos bytes; la preview pide sesión y no se pudo medir. Un falso positivo impediría descargar siempre, y una respuesta cortada ya hace fallar la lectura.
- Un navegador sin Web Locks no borra archivos viejos.
- Un recorrido despublicado queda guardado en el dispositivo hasta que se borren los datos del sitio.

**Cómo se apaga (emergencia).** Poner `IS_OFFLINE_ENABLED` en `false` en `lib/offline/switch.ts` y publicar, sin sacar la llamada a `register`. El worker nuevo ocupa la misma URL y el mismo alcance, borra `audioguia:offline:*` y se desregistra. Revertir el PR no alcanza: cada teléfono conserva el worker que tiene. Está probado con tests y anotado en el plan, fase 2.

**Revisión adversarial:** dos bloqueantes y menores.

1. Bloqueante: entrando por Inicio, el navegador compara el alcance con la URL de la primera página de la visita, y la descarga fallaba siempre. El alcance pasa a `/`. El worker sigue sin responder Inicio, la página del recorrido ni los pedidos `?_rsc=`.
2. Bloqueante: un cambio de coordenadas, radio, títulos u orden no cambia ningún nombre de archivo, y se daba por buena una copia vieja. Ahora los datos que recibe la página en vivo tienen versión, en la página y en `archivos.json`, y se compara al revisar y al guardar. Se compara con la página abierta, no con la red: la que se abrió desde la copia no se da por vieja.
3. Se agregó el apagado de emergencia.
4. En desarrollo se quita el worker que haya quedado de un build local.
5. Si la descarga falla después de `Empezar`, En vivo avisa una sola vez, sobre el mapa.
6. "El recorrido cambió" pasó a "Hay una versión más nueva".
7. Al descargar se pide `navigator.storage.persist()`. No se espera la respuesta ni se promete nada. Firefox puede preguntarle a la persona.

En rojo, antes de los arreglos:

```
× its worker reaches a visit that began in /
× the saved one is stale for a page with the new data
× a page with other data than the list is not saved
× replaces the old worker, deletes the saved tours and unregisters itself
AssertionError: expected false to be true // Object.is equality
AssertionError: expected 'ready' to be 'stale' // Object.is equality
 Test Files  6 failed | 17 passed (23)
      Tests  18 failed | 283 passed (301)
```

**Corrida después de la primera ronda** (la final está abajo):

```
$ pnpm exec vitest run lib/offline lib/browser lib/session lib/content/live-tour.test.ts scripts/check-offline-build.test.ts
 Test Files  24 passed (24)
      Tests  306 passed (306)
```

**Segunda ronda de revisión:** los dos bloqueantes anteriores quedaron resueltos en el código. Hallazgos nuevos:

1. Bloqueante, typecheck: a `lib/content/live-tour.test.ts` le faltaban campos que `AudioEntry` y `Tour` exigen ahora (`settings`, `fileHash`, `claims`, `approvals`). Por eso no hubo build ni preview. Además, `scripts/check-offline-build.test.ts` fallaba desde que se comprueba el contenido de los audios: usaba audios inventados y ahora usa los del repo.
2. Versión y rutas partidas: React junta los datos de la página en bloques de hasta 4096 bytes (`react-server-dom-turbopack-server.node.production.js`, `writeChunk`) y Next.js escribe cada uno en su `<script>` (`use-flight-response.js`). Un corte en medio de una ruta o de la versión hacía fallar siempre la descarga de un recorrido largo. Ahora se leen solo las etiquetas: la versión sale de `data-tour-version`, en el `<audio>`, y los archivos, de `<script src>` y `<link href>`. Los audios ya están cubiertos por la versión. El control de CI usa la misma función y dice qué versión o qué archivo no coincide.
3. Apagado: el worker se desregistra aunque falle leer o borrar las cachés.

En rojo, antes de los arreglos:

```
× cutting the data at any character of the path of an audio is no problem
× says that the page does not have a version
× unregisters itself even if one cache cannot be deleted
× unregisters itself even if the caches cannot be read
× passes when the list has everything the build has
AssertionError: expected [ Array(11) ] to deeply equal []
AssertionError: expected "vi.fn()" to be called 1 times, but got 0 times
 Test Files  3 failed | 5 passed (8)
      Tests  11 failed | 100 passed (111)
```

**Corrida final**, posterior a la última edición de código:

```
$ pnpm exec vitest run lib/offline lib/browser lib/session lib/content/live-tour.test.ts scripts/check-offline-build.test.ts
 Test Files  24 passed (24)
      Tests  315 passed (315)
```

El CI de la primera entrega pasó, con el control contra el build real. El de estos arreglos falta.

**Sin verificar:** nada de esto corrió en un navegador de punta a punta: ni la descarga, ni la recarga sin conexión, ni las pantallas nuevas. Typecheck, lint y build corren en CI.

**Tercera ronda de revisión:** un bloqueante, que aparece al combinar esta tarea con la 019. El nombre del MP3 salía de lo que se pidió (texto, voz, modelo y ajustes). Al borrar un audio y pagarlo de nuevo con el mismo guion, la ruta era la misma con otro sonido: no cambiaba la versión, la descarga lo salteaba y quien ya lo tenía escuchaba la toma vieja con "Ya funciona sin conexión".

Arreglo, en el generador y en la regla de nombres de `lib/content/load.ts`: el nombre sale del contenido del archivo (`fileHash`). Cambian juntas la ruta, la versión y la descarga.

- El generador encuentra lo ya pago por la entrada de `audio.json` y los cargos, no por el nombre. Con tests: cortes entre el cargo, el MP3 y su entrada; un MP3 cambiado a mano; borrar y volver a pagar, que pide confirmación; `--fake`.
- No escribe sobre un archivo distinto que ya tenga ese nombre, ni borra otra toma paga que haya quedado en `.voice-recovery/`.
- Los tonos de `dev-test` no cambian. Los audios del fixture publicado cambian de nombre.
- Un MP3 de `public/` que `audio.json` no nombra no se borra solo. No entra en `archivos.json` (`listOfflineFiles`) ni lo marca `content:validate`, pero se sube con el sitio. La skill `/generar-audio` pide nombrarlo.

En rojo, antes del arreglo. `lib/offline/regenerated-audio.test.ts` usa el generador, la descarga y el worker juntos:

```
× an audio paid again for the same script replaces the one that was downloaded
AssertionError: expected 'ready' to be 'stale' // Object.is equality
× asks before paying, and the new audio has another path
      Tests  38 failed | 180 passed (218)
```

**Corrida final**, posterior a la última edición de código, que reemplaza a las anteriores:

```
$ pnpm exec vitest run lib/audio lib/content lib/offline lib/browser lib/session scripts
 Test Files  43 passed (43)
      Tests  776 passed (776)
$ pnpm content:validate
1 tours, no problems
```

Lo que estaba sin verificar sigue igual: falta un navegador de punta a punta, y el typecheck, el lint y el build de este arreglo.

**Cuarta ronda de revisión:** el arreglo sin conexión funciona y los 46 cortes simulados terminan bien. Dos hallazgos en el generador, consecuencia del cambio de nombre:

1. Bloqueante: con el MP3 en `public/` pero sin su entrada ni su cargo (generar, no commitear y restaurar `content/`), se pagaba de nuevo sin avisar. Ahora, si un punto va a generarse, se buscan sus MP3 cuyo contenido no figure en ninguna entrada con voz real ni en ningún cargo, de cualquier voz. Si hay alguno, el script lo nombra y frena, también con `--dry-run`: se restauran `audio.json` y `voice-spend.json`, o se borra el MP3. Los de `--fake` se reconocen por su contenido, no por lo que diga su entrada: no traban el paso a audios reales, ni uno pago pasa por uno de prueba.
2. Menor: si otro archivo ocupa el nombre de un audio pago que está en `.voice-recovery/`, el mensaje decía que borrarlo era pagarlo de nuevo. Ahora dice que se recupera sin pagar.

En rojo, antes del arreglo:

```
× stops and names it, with ["faro"]
× stops and names it, with ["faro","--dry-run"]
× stops also when it is from another voice
× does not take a paid one for a fake one
× does not write over another file that has the name of the new audio
      Tests  5 failed | 72 passed (77)
```

**Corrida final**, posterior a la última edición de código, que reemplaza a las anteriores (mismo comando):

```
 Test Files  43 passed (43)
      Tests  785 passed (785)
$ pnpm content:validate
1 tours, no problems
```

La reproducción del revisor ahora frena sin pagar. Algunos tests del generador borran antes los audios del fixture: no tienen cargo y, al reemplazar su entrada, el script frena, como corresponde.

**Preview en Chrome de escritorio** (commit `b41ee0b`, antes del cambio de nombre de los audios, que no toca la descarga):

| Prueba | Resultado |
|---|---|
| Inicio, recorrido y En vivo por enlaces, y `Descargar` | Completa en 1,4 s: 42 archivos, 3 audios, ninguno ajeno |
| Pedir un rango de cada audio guardado | 206, con el largo correcto |
| Copia con otra versión (cambiada a mano en la caché) y recarga | "Hay una versión más nueva del recorrido" |
| `Descargar la nueva` | Queda la versión de la página |

Con el código anterior, el primer caso fallaba a los 10 s.

**Última revisión** (nombre de los audios y pago doble): sin hallazgos abiertos.

**Sin verificar:** recarga con la red cortada en un navegador real, que queda para la prueba automática de la 013, y modo avión en un teléfono.
