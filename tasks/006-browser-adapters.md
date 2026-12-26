---
id: "006"
title: Adaptadores del navegador
status: proposed
depends_on: ["001"]
---

## Contexto

Fase 1. Tres piezas chicas que aíslan al resto del navegador: reproductor sobre un único `<audio>`, seguimiento de GPS y wake lock de pantalla. En v2 se creaba un `Audio` nuevo por punto y iOS bloqueaba la reproducción.

Pasos detallados: `docs/superpowers/plans/2026-12-26-audioguia-v3.md`, sección "Task 006: Adaptadores del navegador".

Puede hacerse en paralelo con 004 y 005. Sin verificar en documentación: la técnica de desbloqueo de audio en iOS. La confirma la tarea 008.

## Criterios de aceptación

- El reproductor usa un solo elemento y cambia `src`.
- `NotAllowedError` se informa como `audio-blocked`; `AbortError` no se informa; el resto como `audio-failed`.
- El `pause` de fin de pista no se informa como pausa.
- `unlock()` no emite eventos.
- `watchPosition` entrega `PositionFix` y traduce los errores.
- El wake lock se vuelve a pedir cuando la página vuelve a estar visible y avisa si no está soportado o fue negado.
- Los tests corren en Node, sin jsdom.

## Cómo verificar

- `pnpm exec vitest run lib/browser`: pasan los 21 casos.

## Evidencia

