---
id: "056"
title: Volver a guiones de hasta 300 palabras y sin cierre
status: review
depends_on: ["046", "050"]
---

## Contexto

**[Julián]** 2026-12-31: a una oyente los audios de dos minutos le parecieron muy largos, y a él no le gustó cómo quedaron los cierres que presentan el punto siguiente. Deshace las dos decisiones de la 046 para los recorridos próximos. "Casas de chapa y madera", ya grabado, queda como está.

## Criterios de aceptación

- El máximo vuelve a 300 palabras y el mínimo sigue en 150, en la validación, sus pruebas, el diseño, el plan y `CLAUDE.md`.
- `/nuevo-recorrido` apunta a unas 200 palabras y no pide cierre.
- `/verificar-guion` no controla cierres.
- Lo que sumaron las tareas 049 y 054 a esas skills se conserva.
- No cambia ningún archivo de `content/`. "Casas de chapa y madera" conserva el máximo de 420, como excepción por nombre, para que se pueda publicar.

## Cómo verificar

- `pnpm exec vitest run lib/content/publish.test.ts`, con 300 y 301 palabras, y con el recorrido exceptuado.
- `pnpm content:validate`.

## Evidencia

2026-12-31.

- `pnpm exec vitest run lib/content/publish.test.ts`: 108 pasan. La prueba del recorrido exceptuado se vio fallar sin la excepción.
- `pnpm content:validate`: `4 tours, no problems`.
- En el código, las skills, `CLAUDE.md`, el diseño y el plan, las únicas menciones que quedan a los cierres y al máximo anterior son las de la excepción.

**Revisión adversarial:** una ronda, cuatro hallazgos corregidos. La prueba de la excepción dependía de un borrador real y no fijaba el límite de 420; la excepción de `/verificar-guion` era demasiado amplia y no cubría las correcciones; una frase de esta evidencia era inexacta; y la 050 seguía pidiendo una respuesta que Julián ya dio.
