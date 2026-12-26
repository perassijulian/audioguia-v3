---
id: "017"
title: Skill /nuevo-recorrido
status: proposed
depends_on: ["016"]
---

## Contexto

Fase 4. `/nuevo-recorrido "<tema>"` investiga, propone puntos, y cuando Julián elige escribe los guiones y `claims.json`. Pasos 1 y 2 del flujo del diseño.

Se detalla al empezar la fase. Vive en `.claude/skills/nuevo-recorrido/`. Escribe en `content/tours/<slug>/` con el formato de 003 y 016.

## Criterios de aceptación

- Propone más puntos de los necesarios, con ubicación y por qué valen la pena, y espera la elección de Julián.
- Crea el recorrido como `draft`.
- Cada guion: 150 a 300 palabras, español rioplatense neutro con voseo, pensado para escuchar, texto propio sin copiar fuentes.
- Todo dato comprobable del guion tiene su entrada en `claims.json` con tipo y fuentes.
- `leyenda` y `disputado` se cuentan como tales en el guion.
- Las coordenadas llevan fuente y quedan marcadas para que Julián las mire en el mapa.
- Respeta radio por defecto de 35 m y no superpone radios.
- No aprueba, no genera audio y no publica.

## Cómo verificar

- Correrla con un tema de prueba: `pnpm content:validate` pasa para el borrador.
- Revisar a mano un guion contra su `claims.json`: no hay datos sin entrada.

## Evidencia

