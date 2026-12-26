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

El de "un punto que sonó y después falló deja de contar" se agregó junto con el código y no se vio en rojo.

**Corrida final**, posterior a la última edición de código:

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

- Un punto que ya sonó y falla al repetirlo deja de contar como escuchado, igual que en la pantalla. Al continuar se dispara de nuevo.
- Dos pestañas del mismo recorrido no se sincronizan: queda lo que guardó la última.

**Render de las pantallas** con un test temporal, que no quedó en el repo: servidor, sin progreso, con 1 de 3 y con 3 de 3 muestran los textos y botones esperados.

**Sin verificar:** nada de esto se probó en un navegador: ni la recarga, ni la hidratación, ni el desbloqueo del audio con `Continuar`. Typecheck, lint y build corren en CI.
