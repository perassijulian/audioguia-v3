---
id: "033"
title: Muestras de voz
status: proposed
depends_on: ["019"]
---

## Contexto

La 020 compara 2 o 3 voces con un mismo texto corto. El script de la 019 no sirve para eso: exige un guion aprobado de 150 a 300 palabras, genera todos los puntos de un recorrido y usa una sola voz.

Hace falta un modo de muestra que reutilice de la 019 el proveedor, el registro de gasto, el tope, el bloqueo y la recuperación de audios pagos.

## Criterios de aceptación

- Un comando genera un texto corto con 2 o 3 voces, indicadas al correrlo, con el mismo modelo y los mismos ajustes. No exige un recorrido ni una aprobación.
- El texto tiene un largo máximo, para que una muestra no sirva para generar un guion sin aprobar.
- Usa el mismo registro de gasto y el mismo tope que la 019, con las mismas confirmaciones. `--dry-run` muestra caracteres y costo por voz sin llamar a la API.
- Una muestra ya pagada no se paga de nuevo si no cambiaron texto, voz, modelo ni ajustes.
- Las muestras no se pueden publicar: quedan fuera de `public/` y de `content/tours/`, y ningún `audio.json` puede apuntar a ellas.
- En CI se niega con el proveedor real. La clave no aparece en ninguna salida.
- La skill `/generar-audio` explica el modo de muestra, con el mismo OK de Julián antes de gastar.

## Cómo verificar

- Tests con el proveedor falso: dos voces, repetición sin costo, tope superado (frena), `--dry-run` (cero llamadas), texto demasiado largo (se niega).
- `git status` después de generar muestras: nada en `public/` ni en `content/tours/`.

## Evidencia
