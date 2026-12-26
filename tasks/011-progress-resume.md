---
id: "011"
title: Progreso guardado y continuar
status: proposed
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

