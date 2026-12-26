---
id: "025"
title: Skill /tomar-tarea en un worktree
status: proposed
depends_on: ["014"]
---

## Contexto

`/tomar-tarea` supone una sola carpeta. Al tomar la 004 desde un worktree, con otra sesión trabajando en la carpeta principal, hubo que apartarse de la skill en estos puntos:

- **Paso 1, `git switch main` y `git pull --ff-only`.** Git permite cada rama en un solo worktree. Si `main` está en otro, el comando falla. Si no lo está, funciona y deja a la otra sesión sin poder pasar a `main`.
- **Pasos 4 y 5, `CLAUDE.local.md` "si existe".** Está ignorado por git, así que no aparece en el worktree y el subagente se saltea las reglas locales sin avisar.
- **Pasos 4 y 5, `<ruta del repo>`.** No aclara que es la ruta del worktree. Un subagente podría trabajar en la carpeta principal.
- **"Fuera de alcance", id libre.** El comando mira ramas y los archivos propios sin commitear. No ve una tarea que otra sesión todavía no commiteó en su worktree, y dos sesiones pueden elegir el mismo id.

## Criterios de aceptación

- El paso 1 parte de `git fetch origin` y `git switch --detach origin/main`, y la rama se crea desde ahí. Sirve igual en la carpeta principal y en un worktree, y nunca ocupa `main`.
- El paso 1 ubica `CLAUDE.local.md` en la carpeta principal (la primera de `git worktree list`) y las plantillas pasan esa ruta, con la indicación de no copiarlo ni citarlo en el repo.
- Las plantillas piden la raíz del worktree actual (`git rev-parse --show-toplevel`) y prohíben tocar otras carpetas.
- El cálculo del id libre incluye los archivos de `tasks/` de todos los worktrees, commiteados o no.
- El resto del flujo no cambia: mismos frenos, mismas aprobaciones.

## Cómo verificar

- Con `main` en la carpeta principal, correr la skill en un worktree: crea la rama sin errores y la carpeta principal sigue en `main`.
- Con otra rama en la carpeta principal, correrla en un worktree: después, `git switch main` funciona en la carpeta principal.
- Con un archivo `tasks/` sin commitear en otro worktree, el id propuesto es el siguiente a ese.

## Evidencia
