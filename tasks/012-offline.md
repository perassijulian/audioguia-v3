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

**Corrida final**, posterior a la última edición de código:

```
$ pnpm exec vitest run lib/offline lib/browser lib/session scripts/check-offline-build.test.ts
 Test Files  23 passed (23)
      Tests  277 passed (277)
```

**Cómo quedó:**

- Cada recorrido tiene su caché, `audioguia:offline:v1:<slug>`: página, lista, código, estilos, fuentes y audios. El código compartido se repite entre recorridos; a cambio, limpiar uno no toca a los demás.
- Solo se guardan respuestas 200 completas y sin redirección; los audios, además, con el tamaño esperado. La página se guarda al final, así una actualización que falla deja entera la versión anterior. Reintentar baja solo lo que falta.
- "Ya funciona sin conexión" exige releer lo guardado, que esté todo, que sea de una misma versión y que el worker controle la página. Se vuelve a comprobar en cada visita.
- El worker responde solo la página en vivo, `/_next/static/` y `/audio/`, del mismo origen. Las teselas y todo lo demás siguen directo al navegador. El worker no guarda nada: escribe solo la descarga.
- La página en vivo prefiere la red. Usa la copia si no hay red, si el servidor da 5xx o si tarda más de 5 segundos.
- Versión nueva: el worker se reemplaza sin recargar nada. Cada pestaña abierta marca que usa sus archivos (Web Locks) y no se borra nada mientras haya otra, ni cuando la propia página es de la versión vieja: en ese caso se ofrece `Recargar`.
- La descarga sigue si se toca `Empezar`. El registro ocurre al tocar `Descargar`: quien no descarga no tiene worker.
- Privacidad: sigue siendo cierto que no se guarda ni se envía la posición. Preparación ahora dice qué queda en el dispositivo.

**Desvíos:** se sumó a CI `scripts/check-offline-build.ts`, que compara la lista con el build real, porque acá no se puede correr `next build`.

**Cómo probarlo.** En desarrollo el worker no se registra y Preparación dice que no se puede guardar. Hace falta un build: la preview.

1. En la preview, con Chrome, abrir `/recorridos/dev-test/en-vivo`. En DevTools, Application > Storage, `Clear site data`, y recargar.
2. Tocar `Descargar`. Tiene que verse el avance y después "Recorrido descargado. Ya funciona sin conexión.".
3. Application > Service workers: uno activo con alcance `/recorridos/`. Cache storage: `audioguia:offline:v1:dev-test`, con los 3 `.wav` y sin nada de `openstreetmap.org`.
4. Network > `Offline` y recargar. Tiene que abrir, habilitar `Empezar` y reproducir los 3 puntos con `Escuchar`. El mapa puede quedar sin fondo.
5. Reintento: borrar los datos, poner Network en `Slow 3G`, tocar `Descargar` y pasar a `Offline` a mitad. Tiene que aparecer "La descarga quedó incompleta"; volver a conectar y tocar `Reintentar`.
6. Sin esperar: con la descarga en curso, tocar `Empezar`.
7. Rangos en Safari: en un iPhone, descargar, activar modo avión, recargar y escuchar los 3 puntos completos, pausando y siguiendo.
8. Versión nueva: con la URL de la rama (no la del commit), descargar, empezar y dejar un audio sonando. Publicar otro commit que cambie código de la app. La pestaña no se recarga y el audio sigue. Al abrir la misma URL en otra pestaña dice que el recorrido cambió; descargarlo ahí y comprobar que en la primera los 3 puntos siguen sonando.
9. Privado: en una ventana privada de Firefox y otra de Safari, o se descarga o avisa, y `Empezar` funciona igual.

Si la preview pide iniciar sesión, hay que entrar antes del paso 1. Una sesión vencida hace fallar la descarga, no la rompe.

**Límites conocidos:**

- Sin conexión solo abre la página en vivo. `Volver al recorrido` e Inicio necesitan red.
- El navegador puede borrar lo guardado (Safari, tras unos días sin visitar el sitio). La próxima visita lo detecta y vuelve a ofrecer la descarga.
- Una conexión que se cuelga sin cortarse deja la descarga detenida hasta que el navegador la da por perdida. Se puede empezar igual, o recargar y seguir desde donde quedó.
- Quien no descargó y tiene la pestaña vieja abierta depende de que el servidor siga sirviendo los audios anteriores.
- Un navegador sin Web Locks no borra archivos viejos.
- Un recorrido despublicado queda guardado en el dispositivo hasta que se borren los datos del sitio.

**Sin verificar:** nada de esto corrió en un navegador ni con un build real: ni que Turbopack compile el worker, ni la lista generada, ni la pantalla. Typecheck, lint y build corren en CI.
