---
id: "016"
title: Fuentes, aprobaciones y reglas de publicación
status: done
depends_on: ["003", "009"]
---

## Contexto

Fase 4. Completa el esquema con `claims.json` y `approvals.json` y reemplaza el rechazo provisorio de `published` por las reglas reales. El diseño marca como fracaso un audio que afirma algo falso o sin fuente.

Se detalla al empezar la fase. Define `approvalHash`, que cubre título, resumen, guion, datos con fuentes y veredictos, y coordenadas; `tourApprovalHash`, que cubre título y descripción del recorrido con sus datos; y el comando interactivo que Julián corre en su terminal. No cubre los ajustes de voz: cambiar una coordenada vence la aprobación sin obligar a regenerar audio.

## Criterios de aceptación

- `claims.json`: punto (o el recorrido, para su título y descripción), afirmación, tipo (`hecho`, `leyenda`, `disputado`), fuentes (URL, título, fecha de consulta, en qué se apoya) y veredicto del verificador.
- Un `hecho` necesita una fuente primaria o institucional, o dos independientes. Si no, es un error.
- `approvals.json` guarda hash y fecha del recorrido y de cada punto. Si cambia título, descripción, resumen, guion, datos o coordenadas, la aprobación correspondiente queda vencida.
- El comando de aprobación muestra qué se aprueba y pide confirmación interactiva. No tiene modo sin confirmación.
- Una regla de permisos del proyecto impide que Claude corra ese comando o edite `approvals.json`.
- Un `published` exige: todos los puntos con guion de 150 a 300 palabras, datos con fuentes suficientes y veredicto favorable, aprobación vigente, audio vigente y archivo presente. Si falta algo, `pnpm content:validate` y el build fallan.
- Un `draft` sigue pudiendo estar incompleto.
- La página del recorrido (`app/recorridos/[slug]/page.tsx`) muestra las fuentes de cada punto, con link, y las del recorrido. Un punto sin datos cargados no muestra una sección vacía.
- La imagen del recorrido se valida: `src` es una ruta relativa dentro de `public/`, el archivo existe y lleva texto alternativo propio, que usa la página.

## Cómo verificar

- Tests unitarios por regla, con un fixture publicado válido y una variante rota por cada regla.
- Cambiar una palabra de un guion aprobado: la validación informa aprobación vencida.
- Desde Claude Code, intentar editar `approvals.json`: la regla lo bloquea.

## Evidencia

**Rojo.** Reglas de `published`, con el rechazo provisorio todavía puesto (36 fallas, 24 en verde):

```
× reports an expired approval when one word of the script changes
-   "approvals.json: 01-faro: the approval expired, the content changed",
+   "tour.json: published tours are not supported until task 016",
Tests  36 failed | 24 passed (60)
```

Hashes, datos, revisión y comando fallaron antes porque sus módulos no existían (`Cannot find module './hashes'`).

**Corrida final**, después de la segunda ronda (`pnpm exec vitest run lib/content scripts/approve-content.test.ts scripts/prompt.test.ts scripts/validate-content.test.ts scripts/make-test-tones.test.ts`):

```
 Test Files  13 passed (13)
      Tests  343 passed (343)
```

`pnpm content:validate`: `1 tours, no problems`.

**Comando interactivo**, en una pseudoterminal y sobre una copia temporal del fixture: "si" aprobó y guardó, "no" no guardó, Ctrl+D cortó con código 1 y conservó lo ya aprobado; una segunda corrida ofreció solo lo pendiente y salió con 0. No se corrió sobre contenido real.

**Decisiones y desvíos**

- En un `draft`, un `hecho` con fuentes insuficientes no es un error: puede estar incompleto. Impide aprobar y publicar.
- Un `published` exige al menos un dato por punto. El recorrido puede no tener datos propios.
- `claims.json` guarda las coordenadas verificadas. Si el punto se mueve, hay que verificarlas de nuevo.
- El comando tampoco aprueba un punto con el guion fuera de largo, sin datos, con un veredicto pendiente o con las coordenadas sin verificar.
- El hash de `audio.json` pasa a ser el SHA-256 completo, también en `dev-test`. Los WAV no cambiaron.
- La regla para archivos usa `Edit(...)`: según la documentación de Claude Code, cubre todas las herramientas de edición, y `Write(ruta)` no se compara con ninguna ruta.
- El radio y la imagen quedan fuera de la aprobación, como fija el diseño.

**Sin verificar**

- Regla de permisos: quien orquesta intentó crear `content/tours/dev-test/approvals.json` con la herramienta de escritura de Claude Code y la regla lo bloqueó; no se creó nada. No se probó escribirlo desde la terminal.
- Typecheck, lint y build: corren en CI.

**Revisión: hallazgos y arreglos.** Los tests se escribieron antes del arreglo, uno por variante: `106 failed | 182 passed (288)`. Muchas de las de `publish.test.ts` son tests anteriores, cuya preparación ahora también calcula la verificación.

| Hallazgo | Arreglo |
|---|---|
| Una copia archivada o un espejo contaba como fuente independiente | `source-site.ts` abre las variantes de Wayback; los espejos sin original conocido no suman. La clase de la fuente sigue valiendo |
| Una URL archivada con interior inválido lanzaba una excepción | Se informa como problema de `claims.json` |
| Sitios distintos contados como uno (`gub.uy`, blogs en plataformas) | Sufijo `gub` y plataformas con un sitio por subdominio |
| Un veredicto viejo seguía valiendo para un dato cambiado | `reviews` en `claims.json` y `reviewHash`; aprobar y publicar exigen una verificación vigente |
| Guion con HTML o caracteres invisibles, que además sumaban palabras | Error, y no cuentan como palabras |
| Lo tecleado antes del texto aprobaba el primer ítem | `scripts/prompt.ts` descarta la entrada pendiente antes de cada pregunta |
| Los problemas se imprimían sin escapar | `visible.ts`, usado por `formatIssue` y por la pantalla de aprobación |
| Fechas futuras; imágenes que `next/image` no optimiza | Error en `consultedOn`, veredictos y verificaciones; solo avif, gif, jpg, png y webp |
| La regla de permisos no cubría otro worktree | `Edit(//**/content/tours/**/approvals.json)` |

- `approvalHash` no cubre `reviews`: las dos cosas se exigen vigentes por separado, y repetir una verificación con el mismo resultado no vence la aprobación.
- En una pseudoterminal, sobre una copia temporal del fixture: `si` tecleado cuatro veces antes del texto no aprobó nada; se guardó solo el punto respondido con "si" después de la pregunta.
- Queda para la 019: detectar que se reemplazaron los bytes de un MP3 sin cambiar su nombre.

**Segunda ronda.** Tests antes del arreglo: `41 failed | 287 passed (328)` en `lib/content`. CI había frenado en typecheck por un test de `hashes.test.ts` (TS2353), sin llegar a lint, tests ni build.

| Hallazgo | Arreglo |
|---|---|
| Error de tipos con `radiusM` en un test | El punto con otro radio es una variable tipada `TourPoint` |
| Acortadores, redirecciones y traductor de Google, arquivo.pt y wikiwand sumaban independencia | No suman. Otras páginas de Google sí, y todos sus países cuentan como un solo sitio |
| Cambiar un veredicto a mano no vencía la verificación | `reviewHash` cubre los veredictos; solo deja afuera `reviews`. Reemplaza lo dicho arriba: se calcula después de escribirlos |
| Caracteres invisibles en títulos, resúmenes, descripción y afirmaciones | Error, con la misma función que el guion |
| Markdown y entidades HTML en el guion; `<<Faro>>` y `a <b` ocultaban palabras al conteo | Se rechazan, y esas palabras se cuentan |
| Sitios de wixsite.com contados como uno | Agregado a las plataformas |

**Navegador** (lo probó quien orquesta, a 375 px, con datos de ejemplo sin commitear): las fuentes se despliegan, los links abren en otra pestaña, la leyenda está marcada, no hay desborde y cada elemento para tocar mide 48 px de alto.

**Límites conocidos**

- Una URL de Wayback codificada en latin-1 se rechaza aunque sea válida: falla cerrado.
- Ninguna lista de espejos y acortadores es completa: el verificador de la 018 juzga la independencia.
- `R&B;` (un `&` seguido de letras y punto y coma) se rechaza como entidad HTML: falla cerrado y el mensaje orienta.

**Confirmación final.** El revisor repitió los ataques de todas las rondas: sin bloqueantes ni regresiones. Quedaban dos menores: la cursiva de Markdown (`*muy*`, `_faro_`) pasaba, y ahora se rechaza, con test; `R&B;` queda como límite. El arreglo de la cursiva lo hizo quien orquesta, después de esa revisión.
