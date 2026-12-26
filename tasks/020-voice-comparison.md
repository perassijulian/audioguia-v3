---
id: "020"
title: Cuenta de ElevenLabs y elección de voz
status: proposed
depends_on: ["019", "033"]
---

## Contexto

Fase 4. Tarea con pasos de Julián. El diseño pide que la primera tarea de audio real sea comparar 2 o 3 voces con el mismo guion. Los términos de uso no se pudieron abrir durante la investigación.

Requisitos previos, todos de Julián: crear la cuenta, leer los términos, contratar el plan más barato con licencia comercial (el diseño supone Starter, US$6 por mes al 2026-12-26, sin verificar) y cargar `ELEVENLABS_API_KEY` en el archivo de secretos, fuera del repo.

## Criterios de aceptación

- Julián confirmó que los términos permiten el uso público de los audios. Si no, o si la calidad no sirve, se pasa a Azure es-AR y se anota acá.
- Precio y cuota del plan quedaron anotados con fecha.
- Hay 2 o 3 muestras con el mismo guion corto y voces argentinas distintas, generadas con el modo de muestra de 033.
- Julián eligió una voz. Voz, modelo y ajustes quedaron en la configuración del proyecto.
- El gasto de la comparación quedó registrado contra el tope de US$15.
- La clave no aparece en el repo ni en ninguna salida.

## Cómo verificar

- `--dry-run` antes de generar: muestra caracteres y costo.
- Julián escucha las muestras y deja escrita la elección.

## Evidencia

