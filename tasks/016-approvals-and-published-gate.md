---
id: "016"
title: Fuentes, aprobaciones y reglas de publicación
status: review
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

**Corrida final** (`pnpm exec vitest run lib/content scripts/approve-content.test.ts scripts/validate-content.test.ts scripts/make-test-tones.test.ts`):

```
RUN  v5.1.2 .
 Test Files  11 passed (11)
      Tests  207 passed (207)
   Start at  17:27:51
   Duration  1.01s (tests 80%, import 15%, transform 4%, worker 1%)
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

- Que la regla de permisos bloquee desde Claude Code: lo comprueba quien orquesta.
- Typecheck, lint y build: corren en CI.
- La página en un navegador.
