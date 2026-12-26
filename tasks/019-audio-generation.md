---
id: "019"
title: Generación de audio
status: proposed
depends_on: ["016"]
---

## Contexto

Fase 4. Script y skill `/generar-audio <slug>` que convierten guiones aprobados en MP3. Una interfaz chica (`texto + voz -> audio`) separa el script del proveedor, así se puede pasar de ElevenLabs a Azure es-AR. Esta tarea se construye y se prueba con un proveedor falso: no necesita cuenta ni clave.

Se detalla al empezar la fase. La documentación de la API de ElevenLabs se consulta en ese momento; no se asume de memoria.

## Criterios de aceptación

- Interfaz de proveedor: `synthesize(text, voice)` devuelve los bytes del audio. Hay una implementación falsa para tests y una de ElevenLabs.
- El script se niega si el guion no está aprobado o cambió después de la aprobación.
- El hash del audio cubre texto, voz, modelo y ajustes. Si no cambió, no se regenera.
- Antes de gastar muestra caracteres y costo estimado. `--dry-run` no llama a la API.
- Lleva la cuenta del gasto acumulado y frena a preguntar antes de superar US$15, con la suscripción incluida. El costo ya pagado de la suscripción se carga a mano en la configuración.
- Escribe `public/audio/<slug>/<punto>.<hash>.mp3` y `audio.json` con la duración medida del archivo, voz y modelo.
- `ELEVENLABS_API_KEY` se toma de la variable de entorno. No se lee el archivo de secretos, no se imprime la clave, ni siquiera en errores.
- CI nunca llama al proveedor real.

## Cómo verificar

- Tests con el proveedor falso: guion sin aprobar (se niega), guion cambiado (se niega), sin cambios (no regenera), `--dry-run` (cero llamadas), tope superado (frena).
- `grep` de la salida de los tests y del repo: la clave no aparece.

## Evidencia

