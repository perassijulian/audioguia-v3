---
id: "007"
title: Página de prueba en vivo
status: proposed
depends_on: ["003", "005", "006"]
---

## Contexto

Fase 1. La página mínima que une motor, GPS y audio para salir a probar a la calle: `/recorridos/<slug>/en-vivo`, sin mapa todavía. Incluye un panel de debug con simulador de llegada.

Pasos detallados: `docs/superpowers/plans/2026-12-26-audioguia-v3.md`, sección "Task 007: Página de prueba en vivo".

Necesita de Julián: proyecto en Vercel con las variables de sistema activadas, y decidir cómo abre los previews desde el teléfono. Antes de levantar `pnpm dev` se le pide OK.

## Criterios de aceptación

- `createTourSession` conecta motor y reproductor, con tests.
- `Empezar` desbloquea el audio, pide el wake lock y arranca el GPS dentro del mismo toque.
- Hay un solo `<audio>` en la página.
- La lista permite reproducir cualquier punto a mano; se ve cuál suena, cuál está pendiente y cuáles ya sonaron.
- Se muestran los avisos de GPS negado, wake lock no disponible, play bloqueado (`Tocá para escuchar`) y audio que no cargó.
- La ruta es estática y con `VERCEL_ENV=production` `dev-test` no se genera.

## Cómo verificar

- `pnpm exec vitest run lib/session/session.test.ts`: pasan los 6 casos.
- En CI, no en la Mac: `pnpm build` lista `/recorridos/dev-test/en-vivo`; `VERCEL_ENV=production pnpm build` no.
- En el navegador: `Empezar`, `Simular llegada` del punto 1 (suena), del punto 2 mientras suena el 1 (queda pendiente y suena después).

## Evidencia

