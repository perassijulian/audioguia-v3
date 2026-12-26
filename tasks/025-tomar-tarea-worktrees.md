---
id: "025"
title: Skill /tomar-tarea en un worktree
status: review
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

No hay código con tests: se corrieron los comandos de la skill, extraídos del archivo, en un clon descartable del repo con worktrees propios. Las rutas de la máquina se reemplazaron por `<principal>`.

**Antes del cambio** (con `main` en la carpeta principal, desde un worktree):

```text
$ git switch main
fatal: 'main' is already used by worktree at '<principal>'
```

**Caso 1: `main` en la principal**, atrasada respecto de `origin/main`, y un worktree con un espacio en la ruta. La rama nace de `origin/main` y la principal sigue en `main`:

```text
$ git status --short
$ git fetch origin
$ git switch --detach origin/main
HEAD is now at 060c7ff Merge pull request #9 from perassijulian/chore/board-waves-0-4
-- rutas
<principal>/.claude/worktrees/uno a
<principal>
CLAUDE.local.md: encontrado
CLAUDE.local.md: no está en el worktree
$ git switch -c task/090-prueba
Switched to a new branch 'task/090-prueba'
HEAD = origin/main
$ git -C <principal> branch --show-current
main
$ git -C <principal> status --short
```

**Caso 2: otra rama en la principal.** Después de correr los pasos en el worktree, `main` sigue libre:

```text
$ git switch --detach origin/main
HEAD is now at 060c7ff Merge pull request #9 from perassijulian/chore/board-waves-0-4
$ git switch -c task/091-prueba
Switched to a new branch 'task/091-prueba'
$ git -C <principal> switch main
Switched to branch 'main'
$ git -C <principal> branch --show-current
main
```

**Caso 3: tarea sin commitear en otro worktree.** El próximo id pasa a ser 096:

```text
$ git -C <principal>/.claude/worktrees/dos status --short
?? tasks/095-sin-commitear.md
-- comando viejo
tasks/030-failed-audio-with-pending-point.md
-- comando nuevo, bash
tasks/095-sin-commitear.md
-- comando nuevo, zsh
tasks/095-sin-commitear.md
```

Además: los pasos funcionan igual en la carpeta principal; si la carpeta de un worktree registrado ya no existe, el comando del id muestra el error de esa carpeta y sigue con las demás; `pnpm install --frozen-lockfile` y `pnpm tasks` corrieron bien en el worktree. Las salidas de arriba omiten las líneas de `git fetch` y los avisos de git sobre la posición anterior.

Desvíos: en el mismo PR se agregó una línea que remite a la excepción de merges delegados de `CLAUDE.md`. La plantilla del revisor también recibe la ruta de `CLAUDE.local.md`; antes no lo mencionaba.

**Revisión:** dos hallazgos menores confirmados y arreglados en la skill.

1. Al frenar antes de crear la rama, la carpeta queda en HEAD suelto y la skill le pedía a Julián commitear en `main` sin avisarlo: ese commit no llega a `main`. Ahora "Frenar antes de empezar" pide avisarlo y dice cómo pasar a `main`. Reproducido en el clon:

   ```text
   $ git switch -q --detach origin/main
   $ git status -sb
   ## HEAD (no branch)
   commit en HEAD suelto: main no se movió
   -- con el aviso
   $ git switch main
   Switched to branch 'main'
   $ git pull -q --ff-only
   $ git log --format=%s -1 main
   chore: prueba en main
   -- desde un worktree, con main en la principal
   $ git switch main
   fatal: 'main' is already used by worktree at '<principal>'
   $ git -C <principal> pull --ff-only
   Already up to date.
   ```

2. La línea que remite a la excepción de `CLAUDE.md` no decía por dónde entra el cambio a `todo`. Ahora dice que va en una rama y un PR propios del tablero, mergeado a `main` antes de tomar la tarea, nunca con push directo a `main`. Es un cambio de texto, sin comando que probar.

Sin verificar: una corrida completa de la skill con agentes, `gh` y PR desde un worktree. Se probaron los comandos de git, no a un agente siguiéndola.
