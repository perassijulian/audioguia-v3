---
id: "049"
title: Historias orales con reglas propias
status: doing
depends_on: ["046"]
---

## Contexto

Julián siente que las reglas de fuentes dejan afuera lo más rico de algunos lugares: el boca en boca.

El tipo `leyenda` ya permite contar algo sin documento, pero exige una fuente web que lo haya recogido. Lo que cuenta un vecino y nadie publicó no tiene cómo entrar.

El diseño considera un fracaso "un audio que afirma algo falso o sin fuente". Eso sigue: la app puede afirmar que algo **se cuenta**, no que pasó.

## Criterios de aceptación

- `claims.json` admite un testimonio como fuente de una `leyenda`: qué se cuenta, cuándo se escuchó y una descripción general de quién lo cuenta ("una vecina del centro"). Sin nombre ni datos que la identifiquen, porque el repo es público.
- Los testimonios los aporta Julián. Una IA no los inventa, no los completa y no los deduce.
- Un testimonio nunca respalda un `hecho` ni un `disputado`.
- El guion lo dice como relato: "cuentan que", "en el barrio se dice". La persona que escucha distingue siempre lo documentado de lo contado.
- No se cuenta como rumor un delito, ni la vida privada de alguien identificable. Tampoco se señala una casa particular como prostíbulo solo por un testimonio.
- La sección de fuentes de la app muestra el testimonio como relato oral.
- `/nuevo-recorrido` y `/verificar-guion` conocen la regla. El verificador controla cómo se cuenta, no si es cierto.
- El diseño queda actualizado.

## Cómo verificar

- Pruebas del esquema y de la publicación: `leyenda` con testimonio pasa; `hecho` y `disputado` con testimonio, no.
- Las aprobaciones de "Barcos y naufragios" siguen vigentes.
- Un guion de muestra con un relato contado como hecho: `/verificar-guion` lo marca.

## Evidencia
