---
id: "032"
title: Volver a un punto cuyo audio falló
status: proposed
depends_on: ["010"]
---

## Contexto

Cada punto se dispara solo una vez, y un audio que falló o quedó bloqueado cuenta como disparado. Desde la 010, "Próximo punto" sale de los puntos escuchados, así que puede señalar uno que falló.

Secuencia: suena el punto 1, falla el 2 por un corte de red, suena el 3. La pantalla dice "Próximo punto: 2", la persona vuelve al 2 y no suena nada. Tiene que tocar `Escuchar`.

## Decisión de Julián

Un punto cuyo audio falló se vuelve a disparar solo al llegar de nuevo? Recomendación: sí, una vez por visita: hay que salir del radio y volver a entrar. El diseño dice que cada punto se dispara una sola vez y que repetir es manual, pero no aclara qué pasa si nunca llegó a sonar.

## Criterios de aceptación

- Si se aprueba: un punto que falló o quedó bloqueado, y nunca sonó, se vuelve a disparar cuando la persona sale de su radio y vuelve a entrar.
- Mientras la persona sigue dentro del radio no se reintenta solo.
- Un punto que sonó, aunque sea en parte, no se repite solo.
- Si no se aprueba: la pantalla aclara que ese punto se escucha a mano.

## Cómo verificar

- `pnpm exec vitest run lib/tour-engine/engine.test.ts`: un test por criterio.

## Evidencia
