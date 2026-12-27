---
id: "049"
title: Historias orales con reglas propias
status: review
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

2026-12-27.

**Pruebas** (`claims`, `publish`, `hashes`, `approval-review`, `labels` y `review-content`):

```
Test Files  6 passed (6)
     Tests  320 passed (320)
```

La prueba de que un testimonio no alcanza para un `hecho` se vio fallar al sacar el filtro: `expected true to be false`.

**"Barcos y naufragios":** `pnpm content:review status barcos-y-naufragios` no muestra revisiones ni aprobaciones vencidas.

**Verificador con un guion de muestra**, inventado y fuera del repo. Lo corrió un agente aparte, dos veces: la segunda, con la plantilla ya corregida. El resultado fue el mismo:

- `01-muelle`, que cuenta el relato como hecho ("De noche, un marinero canta en la punta"): `sin respaldo`, y sus tres frases en "DICE DE MÁS".
- `02-farol`, que lo cuenta como relato: `respaldado`.
- Además marcó una frase sin declarar: "Nadie dejó un registro de eso".

**Revisión adversarial:** dos rondas y una verificación de los últimos arreglos, sin hallazgos abiertos. Se corrigieron un error de tipos en una prueba, el alcance de una leyenda con página y testimonio, una contradicción de la plantilla, una prueba que faltaba y tres casos en los que un dato que identifica a alguien podía llegar al repo público.

**Límites:**

- Ningún script impide pushear una rama con testimonios sin verificar: depende de seguir las skills.
- Los pasos de push se revisaron leyendo la skill, sin una corrida completa. La primera va a ser la de un recorrido real.
- La app muestra quién lo contó y cuándo, no el texto del testimonio. No se vio en un navegador: ningún recorrido tiene uno todavía.
