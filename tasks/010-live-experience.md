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
      Tests  205 passed (205)
```

**Cómo quedó:**

- Preparación y En vivo son dos estados de la misma ruta. El elemento `<audio>` está fuera de las dos pantallas, así que el cambio no lo recrea.
- Los textos y el botón principal salen de funciones puras en `lib/session/`: `playback`, `headline` y `geo-notice`.
- Sin nada sonando, la pantalla muestra el próximo punto: el que sigue al último reproducido, y al final los salteados. No mide distancias.
- En el mapa, el estado de cada marcador va en un atributo y no en el ícono, para no recrearlo. La posición se muestra siempre, también si el motor la ignora por imprecisa.
- El mapa no sigue a la persona: tiene el botón `Centrar en mí`.
- Los lectores de pantalla reciben los cambios del punto actual y los avisos nuevos. El pendiente y la mala precisión se ven pero no se anuncian, porque en el borde se repetirían.
- Preparación dice que la app no guarda ni envía la posición: en el código no hay ningún pedido de red ni guardado con ella. También aclara que OpenStreetMap puede saber qué zona se mira.

**Desvíos:** `pointStatus` suma "Cargando..." para que la lista diga lo mismo que el punto actual. Se suman avisos para la espera de la primera lectura y para la mala precisión.

**Límites conocidos:**

- Si el sistema pausa el audio mientras carga, el motor no lo registra: la pantalla queda en "Cargando..." y se sale con `Pausar` y `Seguir`.
- Si se pierde el GPS, queda en el mapa la última posición, con el aviso arriba.

**Render de las pantallas** con un test temporal, que no quedó en el repo, sin el mapa: Preparación, audio bloqueado, audio fallido y recorrido en pausa muestran los textos y botones esperados.

**Sin verificar:** todo lo que pide un navegador: mapa, posición, foco, avisos y capturas de cada falla. Typecheck, lint y build corren en CI. Audio, GPS y pantalla en un teléfono real.
