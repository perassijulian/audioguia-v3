---
id: "008"
title: Prueba en la calle con el recorrido de prueba
status: proposed
depends_on: ["007"]
---

## Contexto

Fase 1. Tarea de Julián. El diseño marca como fracaso una app que solo anda en el simulador. Esta caminata prueba GPS, autoplay y wake lock en un teléfono real antes de construir el resto.

Pasos detallados: `docs/superpowers/plans/2026-12-26-audioguia-v3.md`, sección "Task 008: Prueba en la calle con el recorrido de prueba (Julián)".

## Criterios de aceptación

- `dev-test` tiene 3 coordenadas reales elegidas por Julián, a no menos de 80 m entre sí.
- Julián caminó el recorrido con un teléfono sobre un preview de Vercel.
- Quedó escrito, por punto: si sonó solo, a qué distancia, con qué precisión, y si la pantalla siguió prendida.
- Se probó: llegar a un punto con otro sonando, pausar, bloquear la pantalla y volver, cambiar de app y volver.
- Cada falla reproducible es una tarea `proposed`.

## Cómo verificar

- Existe `docs/field-tests/<fecha>-dev-test.md` con teléfono, sistema, navegador y resultado por punto.
- `pnpm content:validate` pasa con las coordenadas nuevas.

## Evidencia

