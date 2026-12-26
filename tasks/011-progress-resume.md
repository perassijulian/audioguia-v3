---
id: "011"
title: Progreso guardado y continuar
status: review
depends_on: ["010"]
---

## Contexto

Fase 2. El diseño pide guardar el progreso en el dispositivo y ofrecer continuar al volver. Sin login ni base de datos.

Se detalla al empezar la fase. Agrega un segundo parámetro opcional a `createEngine` para sembrar `triggeredIds`.

## Criterios de aceptación

- Los puntos ya escuchados se guardan en el dispositivo, por recorrido.
- Al volver a un recorrido empezado se ofrece continuar o empezar de nuevo.
- Al continuar, los puntos ya escuchados no se disparan solos, pero se pueden repetir a mano.
- Datos guardados con formato viejo o roto no rompen la página: se descartan.
- Si cambió la lista de puntos del recorrido, los ids desconocidos se ignoran.

## Cómo verificar

- Tests unitarios de guardado, carga y datos corruptos.
- Escuchar 2 puntos, recargar, aceptar continuar y simular la llegada a uno ya escuchado: no suena solo.

## Evidencia

**En rojo**, con los módulos nuevos vacíos y antes de tocar motor y sesión:

```
$ pnpm exec vitest run lib/session/progress.test.ts lib/browser/progress-storage.test.ts lib/session/session.test.ts lib/tour-engine/engine.test.ts
AssertionError: expected [ { type: 'play', pointId: 'a' } ] to deeply equal [ { type: 'play', pointId: 'b' } ]
AssertionError: expected {} to deeply equal { a: 'heard' }
AssertionError: expected 'stub' to be null
 Test Files  4 failed (4)
      Tests  27 failed | 97 passed (124)
```

La oferta de Preparación, aparte: `Tests  3 failed | 239 passed (242)`.

Dos tests del motor nacieron verdes: repetir a mano y empezar sin puntos disparados. Se vieron fallar rompiendo el motor a propósito:

```
× a point already heard can be repeated by hand
× starts with nothing triggered by default
AssertionError: expected [] to deeply equal [ { type: 'play', pointId: 'a' } ]
AssertionError: expected [ 'x' ] to deeply equal []
```

**Corrida de la primera entrega** (la final está abajo, después de la revisión):

```
$ pnpm exec vitest run lib/session lib/browser lib/tour-engine
 Test Files  14 passed (14)
      Tests  242 passed (242)
```

**Cómo quedó:**

- Se guarda `{"heardIds":[...]}` en `localStorage`, en la clave `audioguia:progress:v1:<slug>`. Nada más: ni posición ni horarios.
- Se guarda cuando un punto empieza a sonar. Si el almacenamiento no existe, está prohibido o está lleno, el recorrido sigue sin guardar.
- Lo leído se valida contra los puntos con audio del recorrido. Un formato roto equivale a no tener progreso, y los ids desconocidos se ignoran.
- La sesión se crea en el toque, cuando ya se sabe qué puntos se escucharon, y en ese mismo toque se desbloquea el audio. El elemento `<audio>` está desde el principio y no se recrea.
- El servidor muestra `Empezar` deshabilitado; el progreso se lee recién en el navegador.
- Con todos los puntos escuchados se sugiere primero `Empezar de nuevo`, y `Continuar` queda segundo. No se saca porque un punto cuenta como escuchado apenas empieza: quien recarga durante el último puede querer repetirlo sin perder lo guardado.

**Desvíos:** la sesión ya no se crea al montar el elemento de audio, sino al empezar.

**Límites conocidos:**

- Dos sesiones en vivo a la vez, en dos pestañas, no se sincronizan: queda lo que guardó la última.
- Solo en desarrollo: Fast Refresh puede dejar la sesión muerta hasta recargar la página.

**Render de las pantallas** con un test temporal, que no quedó en el repo: servidor, sin progreso, con 1 de 3 y con 3 de 3 muestran los textos y botones esperados.

**En el navegador**, probado por quien orquesta antes de los arreglos de la revisión (375 px, GPS simulado): pasaron continuar con 2 de 3, el mismo elemento de audio, el punto ya escuchado que no se dispara, el 3 que suena solo, todo escuchado, empezar de nuevo, id desconocido y JSON roto. Sin avisos de hidratación.

**Revisión adversarial:** un bloqueante y menores.

1. Bloqueante: un punto ya escuchado que fallaba al repetirlo se borraba de lo guardado y al continuar sonaba solo. Ahora lo guardado solo crece, y únicamente `Empezar de nuevo` lo borra. La lista sigue diciendo "No se pudo reproducir", y ese punto tampoco vuelve a ser "Próximo punto".
2. Si otra pestaña guardaba progreso, `Empezar` lo borraba sin haber ofrecido continuar. Ahora Preparación escucha esos cambios y actualiza la oferta.
3. El texto de la oferta usa singular cuando corresponde.
4. Fast Refresh: queda como límite de desarrollo.
5. El cableado de los botones no tiene test automático: se sumó como criterio de la 013.

Tests en rojo, antes de los arreglos:

```
× a saved point stays heard when repeating it ends in audio-failed
× does not go back to a point that sounded and failed when repeated
× speaks of a single point in singular
AssertionError: expected last "vi.fn()" call to have been called with [ [ 'a', 'b' ] ]
AssertionError: expected 'b' to be 'c' // Object.is equality
TypeError: progress.subscribe is not a function
 Test Files  5 failed | 7 passed (12)
      Tests  13 failed | 140 passed (153)
```

La marca de la lista, aparte: `Tests  1 failed | 9 passed (10)`.

**Corrida final**, posterior a la última edición de código:

```
$ pnpm exec vitest run lib/session lib/browser lib/tour-engine
 Test Files  14 passed (14)
      Tests  253 passed (253)
```

**Sin verificar:** en el navegador, los arreglos de la revisión, el almacenamiento bloqueado y dos pestañas. Typecheck, lint y build corren en CI.

**Segunda ronda de revisión:** sin hallazgos abiertos.

**Segunda prueba en el navegador** (375 px, fallas simuladas): cuando otro documento del mismo sitio guarda progreso, la oferta pasa de `Empezar` a `Continuar` y `Empezar de nuevo` sin recargar; un punto escuchado que falla al repetirlo dice "No se pudo reproducir", sigue guardado, y al recargar se ofrece continuar.

**Sin verificar:** almacenamiento bloqueado en un navegador real y desbloqueo del audio con `Continuar` en iOS.
