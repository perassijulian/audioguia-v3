---
id: "026"
title: Rondas de revisión más claras en /tomar-tarea
status: review
depends_on: ["014"]
---

## Contexto

La 003 fue la primera corrida completa de `/tomar-tarea`. El flujo funcionó de punta a punta, pero hubo que resolver dos cosas que la skill no dice:

- **Cuándo crear una tarea propuesta.** Quien orquesta y quien implementa comparten carpeta. Si la tarea se crea durante una ronda, un commit puede llevarse el archivo del otro. Y si se crea después de la última mirada del revisor, queda sin revisar.
- **Cómo ver en rojo un test que faltaba.** Cuando el hallazgo es "este test pasaría con el código roto", el código ya es correcto y el test nuevo nace en verde. No prueba nada hasta verlo fallar.

La 025 también cambia esta skill, por otro motivo (worktrees). Conviene hacerlas una después de la otra.

## Criterios de aceptación

- "Fuera de alcance" dice que el archivo se crea y se commitea solo con el implementador detenido, y antes de que el revisor mire el diff.
- El paso 5 pide, para un hallazgo de test faltante con código correcto: romper el código a propósito, ver fallar el test, revertir y pegar la línea del fallo. Nada de eso se commitea.
- El resto del flujo no cambia: mismos frenos, mismas aprobaciones, máximo 2 rondas.

## Cómo verificar

- Leer la skill y seguirla en la próxima tarea que tenga un hallazgo de test faltante: la evidencia muestra el fallo provocado.
- `git log --stat` de esa rama: ningún commit del implementador incluye un archivo de `tasks/`.

## Evidencia

Cambio de texto, sin código con tests. Se releyó la skill completa contra los criterios:

- "Fuera de alcance" pide crear y commitear el archivo con el implementador detenido y antes de que el revisor mire el diff.
- El paso 5 pide romper el código, ver fallar el test, revertir y pegar la línea del fallo, sin commitear la rotura.
- Los frenos, las aprobaciones y el máximo de 2 rondas quedaron como estaban.

Desvíos:

- La skill no decía qué hacer con una propuesta que surge en la última mirada del revisor. Ahora no se crea el archivo: se cuenta en el informe a Julián, para no sumar una ronda ni dejar algo sin revisar.
- La plantilla del implementador aclara que no cree archivos en `tasks/`, que es lo que comprueba "Cómo verificar".

Sin verificar: las dos comprobaciones de "Cómo verificar" necesitan la próxima tarea que tenga un hallazgo de test faltante.
