---
id: "016"
title: Fuentes, aprobaciones y reglas de publicación
status: doing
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

