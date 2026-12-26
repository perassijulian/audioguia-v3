---
id: "018"
title: Skill /verificar-guion
status: proposed
depends_on: ["017"]
---

## Contexto

Fase 4. `/verificar-guion <slug>` lanza un agente que recibe solo guion y fuentes, sin el contexto de quien escribió. Abre cada fuente, marca lo que no se sostiene y busca datos sin declarar. Pasos 3 y 4 del flujo del diseño.

Se detalla al empezar la fase. Vive en `.claude/skills/verificar-guion/`.

## Criterios de aceptación

- El agente verificador no recibe la conversación ni las notas de investigación: solo guiones y `claims.json`.
- Abre cada URL. Una fuente que no abre o no dice lo que se le atribuye deja el dato sin respaldo.
- Detecta datos comprobables del guion que no están en `claims.json`.
- Revisa todas las afirmaciones, sin tope de objeciones. Si no puede señalar la evidencia, lo dice.
- Escribe el veredicto de cada entrada en `claims.json`.
- Verifica las coordenadas contra una fuente.
- Tras dos vueltas de corrección, lo que siga sin respaldo se elimina del guion.
- No toca `approvals.json`.
- Cambiar un guion después de la verificación deja la aprobación vencida (regla de 016).

## Cómo verificar

- Plantar en un guion de prueba un dato falso con una fuente real que no lo dice, y un dato sin declarar: el informe marca los dos.
- Después de dos vueltas, el dato falso ya no está en el guion.

## Evidencia

