---
id: "017"
title: Skill /nuevo-recorrido
status: review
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

La tarea agrega solo la skill, sin código ni tests nuevos.

**Probado de verdad** (2026-12-26). La corrió quien la escribió, sobre un borrador temporal de dos puntos de Ushuaia que no se commiteó: la antigua Casa de Gobierno y la iglesia parroquial.

- Investigación en la web con páginas abiertas: el Decreto 64/1999, la Secretaría de Turismo municipal, el Instituto Fueguino de Turismo, Wikipedia y OpenStreetMap para las coordenadas. Las frases centrales del decreto, de Turismo y de Wikipedia se buscaron también en el texto crudo de esas tres páginas.
- Salida final del paso 5 sobre el borrador:

  ```text
  2 tours, no problems
  exit 0
  01-casa-de-gobierno 182 words
  02-iglesia-parroquial 197 words
  ```

- El mismo paso, con el borrador roto a propósito:

  ```text
  prueba-casco: points/02-iglesia-parroquial.md: radii overlap: 01-casa-de-gobierno and 02-iglesia-parroquial are 0.0 m apart, their radii add up to 70 m
  claims.json 01-casa-de-gobierno: "En 1894 era la residencia del gobernador Pedro Godoy." needs a primary or institutional source, or two independent ones
  points/02-iglesia-parroquial.md the script has 3 words, it needs 150 to 300
  points/02-iglesia-parroquial.md the script has Markdown, it must be plain text
  claims.json 02-iglesia-parroquial: the coordinates that were checked are not the ones of the point
  ```

- Los dos guiones se contrastaron contra `claims.json`. La primera versión tenía fallas que los comandos no ven, y se corrigieron:
  - decía que la Legislatura siguió en la casa después de la provincialización, y la fuente no lo dice;
  - daba las ampliaciones como posteriores a 1894, y la fuente no las fecha;
  - usaba `disputado` para un dato con una sola fuente débil (una placa y, después, un incendio);
  - un guion mandaba al otro punto, aunque se pueden escuchar salteados.

**Instrucciones que resultaron ambiguas y se corrigieron en la skill:** cuándo corresponde `disputado` y qué hacer con una estimación; qué cuenta como un solo dato; que el guion no agregue orden ni continuidad; que cada guion se entienda solo; comprobar las frases contra el texto crudo; qué hacer si dos páginas de la misma institución no coinciden.

**Simulado:** la elección de Julián se dio por hecha con esos dos puntos. Esa corrida no armó la propuesta con puntos de más: eso lo cubre la del agente sin contexto, más abajo.

**Sin verificar:** la creación de rama y worktree, el commit y el PR del paso 6; `leyenda`, que no apareció en la prueba; las coordenadas en el lugar.

**Desvíos del plan:** ninguno.

### Segunda vuelta: revisión y agente sin contexto

**Corrida de un agente sin contexto** (la lanzó e informó quien orquesta): etapas 1 y 2 con el tema "barcos y naufragios", sobre la versión anterior a estos arreglos. Frenó bien: 9 candidatos, dudas señaladas, avisó que la 021 está en `proposed` y no dejó archivos en el repo.

**Arreglado:**

- Dos bloqueantes: qué cuenta como elección de Julián, y que sin una tarea en `todo` o `doing` no hay rama ni archivos.
- El punto va donde la persona se puede parar, con el corrimiento declarado y citado.
- `curl` con comillas y User-Agent genérico, Overpass, URL canónica, `git fetch`, dependencias para medir, distancias en línea recta, alternativas, vigencia de lo que se ve, `primaria` respecto del dato, remate, descripción y OK antes del push y el PR.
- El control del paso 5 también marca lo que la skill no puede escribir.

**Control nuevo del paso 5**, copiado de la skill y corrido sobre el mismo borrador temporal. Sano, imprime solo el conteo:

```text
01-casa-de-gobierno 182 words
02-iglesia-parroquial 197 words
```

Con fallas puestas a propósito:

```text
status is published
claims.json has reviews
unexpected file audio.json
verdict respaldado Los dos edificios están sobre la avenida Maipú, en el 465 y el 939.
verdict sin-respaldo No hay acuerdo sobre la fecha de construcción: se estima entre 1886 y 1890, o entre 1886 y 1893.
verdict respaldado 02-iglesia-parroquial
```

`approvals.json` pasa por el mismo control que `audio.json`; no se creó uno para probarlo, porque el proyecto lo prohíbe.

**Punto corrido:** con la iglesia movida a un `node` de OpenStreetMap y las mismas coordenadas en el punto y en `claims.json`, `pnpm content:validate` y el paso 5 pasan. El validador compara esas dos, no la distancia a la fuente. Los comandos de Overpass y de `lookup` se corrieron y devolvieron datos.

**Sin verificar en esta vuelta:** los arreglos no se volvieron a correr con un agente sin contexto.

**Segunda ronda de revisión:** sin bloqueantes. Un menor, corregido por quien orquesta después de esa revisión: la consulta de Overpass para correr un punto devolvía nodos de toda la calle, algunos a cientos de metros; ahora solo los que están a 100 m o menos.

**Sin verificar:** el freno corregido, con el caso "dale", no se volvió a correr con un agente sin contexto. Se mira en el primer uso real.
