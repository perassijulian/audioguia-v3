---
id: "030"
title: Avisar que un audio falló aunque haya otro pendiente
status: proposed
depends_on: ["007"]
---

## Contexto

Si un audio falla o queda bloqueado mientras hay un punto pendiente, el motor pasa al pendiente en el mismo paso. La pantalla en vivo muestra el aviso solo mientras `audio.status` es `failed` o `blocked`, así que en ese caso nunca aparece.

Secuencia: suena el punto 1, la persona llega al 2 (pendiente) y el 1 falla por un corte de red. Arranca el 2 sin ningún aviso, y el 1 figura como "Ya sonó" si había empezado.

Apareció en la revisión de la 007. La página cumple lo que dice el plan, por eso no se cambió ahí.

## Criterios de aceptación

- La lista marca el punto que falló o quedó bloqueado, aunque ya suene otro, y no lo muestra como "Ya sonó".
- Se puede volver a escuchar desde la lista, y la marca se va cuando suena.
- El punto pendiente sigue arrancando solo: las reglas del motor no cambian.

## Cómo verificar

- Un test con la secuencia de arriba: el punto 1 queda marcado como fallido y el 2 suena.
- En el navegador, con la red cortada para el audio del punto 1.

## Evidencia
