---
id: "010"
title: Preparación y pantalla en vivo completa
status: review
depends_on: ["007", "009", "027", "028", "029", "030"]
---

## Contexto

Fase 2. Convierte la página de prueba de 007 en las pantallas Preparación y En vivo del diseño: permiso de GPS, aviso de pantalla, mapa con la posición, punto actual, play, pausa y lista. La caminata de 008 quedó para más adelante por decisión de Julián (2026-12-26): lo que aparezca ahí entra como tareas nuevas. En v2 el mapa se reconstruía en cada punto.

Se detalla al empezar la fase. Usa `createTourSession`, `EngineState` y los adaptadores de 006.

## Criterios de aceptación

- Preparación pide el GPS, avisa que hay que mantener la pantalla prendida y tiene el botón `Empezar`.
- En vivo muestra mapa, posición, punto actual, play, pausa y lista.
- El mapa se crea una vez y se actualiza; no se reconstruye al cambiar de punto.
- GPS negado o sin señal: modo manual con aviso.
- Play bloqueado: botón grande `Tocá para escuchar`.
- Teselas sin cargar: la lista sigue funcionando.
- Si el navegador no permite mantener la pantalla despierta, se avisa.
- Atribución de OpenStreetMap visible en el mapa en vivo.

## Cómo verificar

- Con el panel de debug: simular la llegada a cada punto y ver que el mapa no parpadea ni se recrea.
- Negar el permiso de GPS y completar el recorrido a mano.
- Captura de cada estado de falla.

## Evidencia

**Test en rojo**, con funciones provisorias que devolvían valores equivocados (`pnpm exec vitest run` sobre los cuatro archivos de `lib/session/`):

```
AssertionError: expected { label: 'Seguir', …(1) } to deeply equal { label: 'Pausar', …(1) }
AssertionError: expected { label: '', pointId: null } to deeply equal { label: 'Cargando...', pointId: 'b' }
AssertionError: expected '' to contain 'permiso'
 Test Files  4 failed (4)
      Tests  36 failed | 15 passed (51)
```

Los casos de `Seguir` nacieron verdes. Se vieron fallar rompiendo `mainControl` a propósito para que nunca lo ofreciera: `Tests  6 failed | 30 passed (36)`.

**Corrida final**, posterior a la última edición de código:

```
$ pnpm exec vitest run lib/session lib/browser lib/tour-engine
 Test Files  11 passed (11)
      Tests  208 passed (208)
```

**Cómo quedó:**

- Preparación y En vivo son dos estados de la misma ruta. El elemento `<audio>` está fuera de las dos pantallas, así que el cambio no lo recrea.
- Los textos y el botón principal salen de funciones puras en `lib/session/`: `playback`, `headline` y `geo-notice`.
- Sin nada sonando, la pantalla muestra el próximo punto: el que sigue al más avanzado ya escuchado, y al final los que faltan. Uno que falló cuenta como no escuchado. No mide distancias.
- En el mapa, el estado de cada marcador va en un atributo y no en el ícono, para no recrearlo. La posición se muestra siempre, también si el motor la ignora por imprecisa.
- El mapa no sigue a la persona: tiene el botón `Centrar en mí`.
- Los lectores de pantalla reciben los cambios del punto actual y los avisos nuevos. El pendiente y la mala precisión se ven pero no se anuncian, porque en el borde se repetirían.
- Preparación dice que la app no guarda ni envía la posición: en el código no hay ningún pedido de red ni guardado con ella. También aclara que OpenStreetMap puede saber qué zona se mira.

**Desvíos:** `pointStatus` suma "Cargando..." para que la lista diga lo mismo que el punto actual. Se suman avisos para la espera de la primera lectura y para la mala precisión.

**Límites conocidos:**

- Si el sistema pausa el audio mientras carga, el motor no lo registra: la pantalla queda en "Cargando..." y se sale con `Pausar` y `Seguir`.
- Si se pierde el GPS, queda en el mapa la última posición, con el aviso arriba.

**Render de las pantallas** con un test temporal, que no quedó en el repo, sin el mapa: Preparación, audio bloqueado, audio fallido y recorrido en pausa muestran los textos y botones esperados.

**En el navegador** (escritorio, 375 px, GPS y fallas simuladas), antes de los arreglos de la revisión: pasaron la llegada, el pendiente, la pausa, el audio bloqueado y el fallido, la mala precisión, el GPS negado y `Centrar en mí`. El elemento de audio, el mapa y los marcadores son los mismos antes y después, y el mapa no salta con un globo abierto.

**Revisión adversarial:** 3 hallazgos menores, los tres confirmados y arreglados.

1. Durante un reintento la lista decía "No se pudo reproducir" y el encabezado "Cargando...". Ahora los dos dicen "Cargando...".
2. El aviso de mala precisión aparecía y se iba empujando los botones de la lista, y un toque podía caer en otro punto. Ahora va sobre el mapa, sin mover nada ni recibir toques.
3. El próximo punto salía de los puntos disparados, que incluyen los fallidos. Ahora sale de los escuchados.

Tests del 1 y el 3 en rojo, antes del arreglo:

```
× a retry is loading, like the headline says
× does not take a failed point as heard
AssertionError: expected 'No se pudo reproducir' to be 'Cargando...' // Object.is equality
     Tests  2 failed | 76 passed (78)
```

El 2 es de diseño de pantalla y no tiene test automático.

**Sin verificar:** el aviso de precisión en su lugar nuevo, en el navegador. Typecheck, lint y build corren en CI. Audio, GPS y pantalla en un teléfono real.

**Segunda ronda de revisión:** sin hallazgos abiertos. Uno fuera de alcance: tarea 032.

**Segunda mirada en el navegador** (375 px): con una lectura de 120 m aparece el aviso sobre el mapa, los botones de la lista no se mueven (763 px antes y después) y no tapa la atribución, el zoom ni `Centrar en mí`.
