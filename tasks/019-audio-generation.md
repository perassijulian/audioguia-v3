---
id: "019"
title: Generación de audio
status: review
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

**Rojo.** Hash del contenido, antes de tocar el esquema: fallaron, entre otras, `reports a file replaced under the same name` y `needs the hash of the file`. Medidor, adaptador, generación y comando fallaron porque sus módulos no existían (`Cannot find module './elevenlabs'`, `'./fake'`, `'./generate'`). Como ese rojo dice poco, después se rompió el código a propósito, sin commitearlo:

```
sin exigir aprobación:    × refuses a script without approval, with ["faro"]            5 failed | 70 passed
sin el freno de CI:       × refuses the real provider with CI=true                      2 failed | 73 passed
sin el tope:              × refuses to exceed it without a terminal                     6 failed | 69 passed
sin tapar la clave:       × hides the key when the provider sends it back complete      4 failed | 71 passed
sin contar lo dudoso:     × keeps what was paid and counts the attempt that may ...     2 failed | 73 passed
```

**Corrida final** (`pnpm exec vitest run lib/audio lib/content scripts`):

```
 Test Files  18 passed (18)
      Tests  435 passed (435)
```

`pnpm content:validate`: `1 tours, no problems`. La clave inventada de los tests no aparece en su salida, y en el repo está solo en esos tests.

**Otras comprobaciones**

- Pregunta del tope, en una pseudoterminal, sobre una copia temporal del fixture y con la red bloqueada: "no" no generó nada; "si" siguió, falló por la red y dejó el intento contado.
- Duración: el medidor coincide con la cuenta de cuadros de `afinfo` en un MP3 del sistema (1253 cuadros, 32,73 s) y en el del proveedor falso (3828 cuadros).

**Decisiones y desvíos**

- `audio.json` suma `fileHash`. `content:validate` lo comprueba en todos los recorridos, también en borradores.
- Se exige aprobación y verificación vigentes de todos los puntos: con uno pendiente no se genera ninguno. La aprobación del título y la descripción no se exige, porque no se leen en el audio.
- Configuración en `content/voice.json`, con voz, modelo y suscripción en `null`: el proveedor real se niega hasta completarlos. Registro en `content/voice-spend.json`; si falta, el script se niega en vez de contar desde cero.
- El gasto se anota antes de pedir el audio. Se descuenta solo si el proveedor rechazó el pedido con un 4xx, salvo 408.
- Se suma el precio de lista de cada audio y además la suscripción, aunque ella incluya caracteres: el acumulado queda por encima de lo real.
- Un MP3 ya pagado que quedó sin su entrada se anota sin volver a pagarlo. Uno que no coincide con lo registrado frena el script.
- Los MP3 de una voz o un guion anterior no se borran.
- `--fake` usa el proveedor falso, exige las mismas aprobaciones y no reemplaza audios con voz real.
- Sin dependencias nuevas: la duración se mide sumando los cuadros del MP3.

**Documentación de ElevenLabs**, consultada el 2026-12-26: pedido, formatos y ajustes ([API](https://elevenlabs.io/docs/api-reference/text-to-speech/convert)), forma de los errores ([errores](https://elevenlabs.io/docs/eleven-api/resources/errors)), modelos ([modelos](https://elevenlabs.io/docs/overview/models)) y precios ([precios](https://elevenlabs.io/pricing/api)).

**Sin verificar**

- Nunca se llamó a la API real: falta comprobar un MP3 suyo.
- La documentación no dice si un pedido fallido se cobra, ni si un 4xx nunca se cobra. Tampoco si los caracteres se cuentan como en JavaScript.
- Los precios no incluyen impuestos. La página nombra los modelos por su nombre comercial; la correspondencia con los identificadores de `voice.json` es una lectura propia. Los confirma la 020.
- La skill no se probó en una sesión.
- Typecheck, lint y build: corren en CI.

**Revisión: hallazgos y arreglos.** CI había frenado en typecheck: faltaba `fileHash` en `route-stats.test.ts` (TS2741). Tests antes del arreglo: `14 failed | 43 passed (57)` en `generate.test.ts`.

| Hallazgo | Arreglo |
|---|---|
| Dos corridas simultáneas pagaban dos veces y pasaban el tope | Bloqueo exclusivo `content/.voice-spend.lock`, desde antes de leer el registro hasta terminar o fallar. Uno huérfano se explica y no se borra solo. Registro y tope se leen de nuevo antes de cada punto. Temporales con nombre único |
| Si fallaba el guardado después de pagar, se perdía el audio y se pagaba otra vez sin aviso | Los bytes se guardan en `.voice-recovery/`, ignorada por git, antes de medirlos y de confirmar el cargo. La próxima corrida los usa sin pagar. Si esa carpeta no se puede escribir, no se pide nada |
| Repetir un pedido con cargos anteriores no avisaba | El plan lo muestra, también con `--dry-run`, y exige confirmación en una terminal aunque no supere el tope |
| Los errores de archivos mostraban rutas absolutas | Se muestra la ruta relativa y el código |
| Una respuesta 200 cortada se aceptaba con 0,05 s | Mínimo de 1 s cada 25 caracteres. Lo que no llega o no se puede medir queda aparte, en `.voice-recovery/`, y se cuenta como gasto |
| La skill no decía de quién es el OK | Lo escribe Julián en la conversación, después de ver el costo. Un subagente solo corre `--dry-run` |

Corrida final (`pnpm exec vitest run lib/audio lib/content scripts`), que reemplaza a la de arriba:

```
 Test Files  18 passed (18)
      Tests  449 passed (449)
```

`pnpm content:validate`: `1 tours, no problems`. Las reproducciones del revisor, repetidas: las corridas simultáneas pagan 2 audios y no 4; con la carpeta sin permiso de escritura, dos corridas hacen un solo pedido.

**Límites conocidos**

- Por debajo del tope y sin cargos repetidos, el OK de Julián depende solo de la skill: no hay una regla de permisos para `content:audio`. Lo decide Julián.
- El bloqueo y el registro son de cada carpeta de trabajo: dos worktrees no se ven entre sí.
- Un corte que deja más de un segundo cada 25 caracteres no se detecta: hay que escuchar los audios.
- `.voice-recovery/` no está en git: si se borra, lo que no se llegó a guardar se pierde.

Se propone la 033, un modo de muestra para la 020, que ahora depende de ella.

**Segunda ronda.** Sin bloqueantes y con CI verde. El revisor simuló 46 cortes a mitad de camino y ninguno llevó a pagar de nuevo sin avisar; las corridas simultáneas no pagaron dos veces. Quedó un hallazgo menor:

| Hallazgo | Arreglo |
|---|---|
| Un audio de `.voice-recovery/` reemplazado por otro MP3 válido se usaba y pisaba el `fileHash` del cargo | Si no coincide con el cargo, queda aparte como `.descartado`, el registro no cambia y el script frena |

Rojo: `× does not use a kept audio that is not the one of its charge`, `1 failed | 57 passed (58)`. Corrida final, que reemplaza a las anteriores:

```
 Test Files  18 passed (18)
      Tests  450 passed (450)
```

La reproducción del revisor (`replaced-valid`) ahora sale con error, sin un segundo pago. Un audio reemplazado antes de que el cargo tenga su `fileHash` no se puede detectar.

**Después del merge**, desde la 012: el nombre del MP3 pasa a salir de su contenido (`fileHash`) y no de lo que se pidió. El motivo y las pruebas están en la evidencia de la 012.
