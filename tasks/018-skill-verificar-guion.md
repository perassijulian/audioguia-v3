---
id: "018"
title: Skill /verificar-guion
status: review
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

La tarea agrega la skill y el comando `pnpm content:review`: `open` arma la copia para el verificador, `record` escribe `reviews` para los sujetos limpios que se le nombran y `status` lista lo que falta y las aprobaciones vencidas. Lo que sigue hasta "Correcciones de la revisión" es de la primera versión, que tenía una sola forma, `pnpm content:review <slug>`.

**Test en rojo**, antes de escribir el comando: `scripts/record-review.test.ts (12 tests | 12 failed)`, con `ERR_MODULE_NOT_FOUND ... scripts/record-review.ts`.

**Corrida final:** `pnpm exec vitest run` sobre `record-review`, `approve-content`, `publish` y `approval-review`:

```text
Test Files  4 passed (4)
     Tests  127 passed (127)
```

**Probado de verdad** (2026-12-26), sobre una copia del borrador de la 017 que no se commiteó, con tres errores plantados: un dato falso citando un decreto real que no lo dice, un dato sin declarar y un hecho con una sola fuente floja marcado `disputado`. Cuatro pasadas, cada una con un agente nuevo que recibió solo la carpeta copiada y la plantilla, sin aviso de los errores:

1. Marcó los tres. También que la iglesia ya no es la parroquia actual y que el decreto conmemora, no cumple, los cien años.
2. Encontró una fecha de apertura discutible y una frase del punto que decía de más.
3. Objetó la corrección anterior. Agotadas las dos vueltas, se sacó sin reemplazo.
4. Confirmó un punto corrido a propósito a un `node` peatonal, a 26 m del edificio. Encontró otra fuente que da 1896 para la casa: ese punto quedó sin registrar, para que decida una persona.

```text
$ pnpm content:review prueba-casco
Revisiones registradas: tour, 02-iglesia-parroquial
Aprobaciones vencidas: ninguna
Sin registrar:
prueba-casco: claims.json: 01-casa-de-gobierno: "No hay acuerdo sobre la fecha de construcción: ..." has the verdict "sin-respaldo"
prueba-casco: claims.json: 01-casa-de-gobierno: "En 1894 era la residencia del gobernador Pedro Godoy." has the verdict "sin-respaldo"
exit 1
```

El dato falso y los otros dos plantados ya no están en los guiones ni en `claims.json`. Un cambio posterior en el guion registrado dio `changed after it was verified, verify it again`.

**Instrucciones que se corrigieron por la prueba:** no presentarse como navegador, porque OpenStreetMap contesta 403; sumar `tour` cuando se corrige un punto, porque la descripción lo resume; contar lo que el informe marque de un sujeto que no estaba en la lista; la clase de la fuente; qué cuenta como redacción copiada.

**Desvíos:** el dato falso se sacó en la primera vuelta, no después de la segunda, porque ninguna fuente lo sostenía. El paso de eliminar tras dos vueltas se probó con otro dato. En esa misma etapa se corrió un punto a propósito, solo para probar la regla.

**Límites:** cada pasada puede encontrar algo que la anterior no vio, y dos verificadores pueden juzgar distinto el mismo dato. `content:review` ve los veredictos, no el informe: nombrar solo los sujetos limpios queda en manos de quien orquesta.

**Sin verificar:** que otro agente siga la skill completa como orquestador (la corrió quien la escribió); el freno cuando no se pueden lanzar agentes; un fallo pasajero de red y una fuente muerta; el aviso de aprobaciones vencidas sobre un recorrido real, probado solo con tests; el commit y el PR del paso 7. Typecheck, lint y build corren en CI.

### Correcciones de la revisión

- **Sujeto mal escrito u olvidado:** `record` compara cada sujeto con la copia que leyó el verificador y exige que esa pasada lo haya incluido. Cada pasada registra sus sujetos limpios con su propia copia. `open` falla antes de escribir si no hay sujetos o alguno no existe.
- **`tour` sin entradas:** solo se registra lo que se nombra. Se sacó el truco de volver una entrada a `pendiente`.
- **Fuentes que fallan:** el informe lleva una línea por cada fuente citada. Si una no abre, no dice el dato o tiene la clase mal, la entrada queda en `sin-respaldo` hasta corregirla.
- Menores: `claims.json` sin `claims` o sin `coordinates`, cómo retomar una corrida cortada, tolerancia de 2 m en el corrimiento, coordenadas en los dos archivos a la vez y qué cuenta como vuelta.

**Tests:** en rojo antes de escribir el código, `22 failed (22)`, porque el módulo todavía no existía. Como ese rojo no distingue los casos, después se rompió el código a propósito, sin commitearlo:

```text
sin comparar con la copia           Tests  4 failed | 18 passed (22)
sin mirar los sujetos abiertos      Tests  1 failed | 21 passed (22)
sin exigir sujetos conocidos        Tests  3 failed | 19 passed (22)
registra todos, nombrados o no      Tests  2 failed | 20 passed (22)
aprobaciones vencidas sin tour      Tests  1 failed | 21 passed (22)
fecha fija                          Tests  1 failed | 21 passed (22)
```

Corrida final de `review-content`, `approve-content`, `publish` y `approval-review`:

```text
Test Files  4 passed (4)
Tests  139 passed (139)
```

**Comando probado sobre el borrador temporal**, con veredictos puestos a mano y sin lanzar verificadores:

```text
$ pnpm content:review open prueba-casco tour 02-iglesia-paroquial
No existe: 02-iglesia-paroquial
$ pnpm content:review record prueba-casco <copia 2> tour 01-casa-de-gobierno   # la casa cambió y no se abrió
Revisiones registradas: tour
01-casa-de-gobierno: was not part of this verification
$ pnpm content:review record prueba-casco <copia 1> 01-casa-de-gobierno
01-casa-de-gobierno: is not what the verifier read, verify it again
$ pnpm content:review record prueba-casco <copia 3> 01-casa-de-gobierno        # tour sin entradas, sin nombrar
Revisiones registradas: 01-casa-de-gobierno
$ pnpm content:review status prueba-casco
Sin revisión vigente: tour
```

**Sin verificar:** la plantilla nueva, con una línea por fuente, no se probó con un verificador real; tampoco retomar una corrida cortada.

### Segunda ronda de la revisión

- **Un sujeto registrado que un informe posterior observa** se reabre con `open` apenas llega el informe, aunque no queden vueltas. Las objeciones abiertas van en el informe a Julián y en el commit que cierra la corrida.
- **`open` con un punto suma `tour`** e imprime los sujetos que abrió.
- **Retomar:** los commits llevan número de corrida, un mensaje fijo para lo que quedó cortado y `final` en el que cierra. Con `final` se va directo al paso 7, sin reabrir nada.

Test en rojo antes del cambio: `expected '...guion-...' to match /^Sujetos: tour, 01-faro\n.../`, con `2 failed | 22 passed (24)`. Corrida final de los mismos cuatro archivos:

```text
Test Files  4 passed (4)
Tests  141 passed (141)
```

**Sin verificar:** reabrir un sujeto observado y retomar una corrida se probaron como comandos sueltos, no con un agente siguiendo la skill.

**Tercera ronda:** sin bloqueantes. Dos menores de texto, corregidos por quien orquesta después de esa revisión: una repetición por fallo de red no borra una objeción anterior, y una corrida nueva cortada antes de su primer commit no se confunde con la anterior.

Sigue sin probarse la skill completa seguida por otro agente: se mira en el primer uso real.
