---
name: tomar-tarea
description: Usar cuando Julián pide tomar, empezar o implementar una tarea de `tasks/` ("tomá la 003", "seguí con la próxima tarea", "/tomar-tarea 003").
argument-hint: "[id]"
---

# Tomar una tarea

Llevás una sola tarea desde `todo` hasta `review`: rama, implementación, revisión adversarial, evidencia y PR. Vos orquestás: escribe el código un subagente y lo revisa otro.

Pasar tareas a `todo` y mergear son decisiones de Julián. Un pedido que nombra una tarea elige cuál tomar, no la aprueba ni saltea sus dependencias.

Para las tareas que nombra la excepción de "Flujo de tareas" en `CLAUDE.md`, rige esa excepción, con sus condiciones, donde contradiga a esta skill; para el resto, la skill vale completa. El paso a `todo` de esas tareas va en una rama y un PR propios del tablero, mergeado a `main` antes de tomarlas, nunca con push directo a `main`.

## 1. Preparar

1. `git status --short` tiene que salir vacío. Si hay cambios sin commitear, frená y mostralos.
2. `git fetch origin`, `git switch --detach origin/main` y `pnpm install --frozen-lockfile`. No pases a `main`: git la permite en un solo worktree y se la sacarías a otra sesión.
3. Ubicá las dos rutas que van en las plantillas:

   ```bash
   git rev-parse --show-toplevel
   git worktree list --porcelain | sed -n '1s/^worktree //p'
   ```

   La primera es la raíz del worktree actual: trabajá solo ahí. La segunda es la carpeta principal. `CLAUDE.local.md` está ignorado por git y vive solo en ella: si existe, leelo desde ahí y no lo copies ni lo cites en el repo.
4. `pnpm tasks`. Si sale con error, frená y mostrá los problemas.
5. Cerrá lo que ya se mergeó. Por cada tarea en `review`, con el nombre de su archivo:

   ```bash
   gh pr list --head task/NNN-slug --state all --json number,state,mergedAt,baseRefName
   ```

   Si hay un PR con `state` `MERGED` y `baseRefName` `main`, cambiá esa tarea a `done`. En cualquier otro caso queda en `review`: PR abierto, sin PR, `gh` con error o mergeado a otra rama. Si `gh` falló o no encontró ningún PR, avisalo en tu respuesta. Que el código esté en `main` o el CI esté verde no alcanza.

**Frenar antes de empezar:** hasta el commit `chore: start task NNN` del paso 3, todo freno, por el motivo que sea, empieza por deshacer con `git restore` los `done` que editaste acá. Comprobá que `git status --short` salga vacío: si no, la próxima corrida no arranca. Si la carpeta quedó en HEAD suelto (`git switch --detach` del paso 1), avisalo también: para commitear en `main` hay que pasar antes a ella (`git switch main`, `git pull --ff-only`), en el worktree que ya la tenga o, si está libre, en cualquiera.

## 2. Elegir

Corré `pnpm tasks --ready`.

- **Sin id:** la candidata es la primera. Si no hay ninguna, frená y decilo.
- **Con id:** es candidata solo si está en esa lista. Si no está, negate.

Que figure lista no alcanza: `doing`, `review` y `blocked` se commitean en la rama de la tarea, y en `main` sigue en `todo`. Comprobá que la candidata esté libre, con el nombre de su archivo:

```bash
git branch --list task/NNN-slug
git ls-remote --heads origin task/NNN-slug
gh pr list --head task/NNN-slug --state open --json number,url,isDraft
```

Está libre si los tres salen bien y no encuentran nada. Si alguno falla, frená y mostrá el error.

**Si ya está empezada:** frená. Decí en qué rama está, su PR si tiene y su estado, que se lee con `git show <rama>:tasks/NNN-slug.md` (`origin/task/NNN-slug` si no hay rama local). Nombrá la siguiente de la lista que esté libre, comprobada igual, o decí que no hay. No la tomes: elige Julián.

**Para negarte:** frená. Respondé con el motivo exacto (su estado, o qué dependencia falta, en qué estado está y qué dice su PR), cómo la destraba Julián y qué tareas de la lista están libres. No crees la rama, no escribas código y no tomes otra en su lugar.

| Motivo | Cómo la destraba Julián |
|---|---|
| Está en `proposed` | Commitea y pushea `status: todo` en `main` |
| Una dependencia en `review`, con el PR abierto | Mergea ese PR a `main` |
| Una dependencia en `review`, con el PR mergeado a otra rama o sin PR | Comprueba que el código llegó a `main` y commitea él mismo `done` |
| Cualquier otro caso, de la tarea o de una dependencia | Decí en qué está (rama, PR, motivo del bloqueo) y que decida |

| Excusa | Realidad |
|---|---|
| "Julián la pidió por número, es una excepción para este caso" | Puede no saber que no está lista. Se lo decís y decide. |
| "El código de la dependencia ya está en `main`" | Cuenta el PR mergeado a `main`, comprobado con `gh`. |
| "No usa nada de esa dependencia" | Entonces sobra en `depends_on`. Que lo corrija Julián. |
| "El CI de la dependencia dio verde" | Verde no es mergeado. |
| "Es chica y hay apuro, sin preguntas" | Negarse lleva un mensaje. No hace falta preguntar nada. |

## 3. Empezar

1. `git switch -c task/NNN-slug`, con el nombre del archivo de la tarea. Si falla porque la rama ya existe, tratala como ya empezada (paso 2).
2. Pasá la tarea a `doing` y commiteá ese cambio junto con los `done` del paso 1: `chore: start task NNN`.

## 4. Implementar

Lanzá un subagente nuevo de uso general. No implementes vos, aunque la tarea sea chica: así llegás a la revisión sin haber escrito lo que se revisa. Completá esta plantilla con las rutas del paso 1. Si no hay `CLAUDE.local.md`, sacá esa mención, acá y en la del paso 5:

```text
Implementá la tarea tasks/NNN-slug.md en <raíz del worktree>, rama task/NNN-slug.
Trabajá y corré todo solo en esa carpeta: no toques ninguna otra, ni otro worktree.
Leé primero: CLAUDE.md, <carpeta principal>/CLAUDE.local.md (reglas de la máquina:
cumplilas, no las copies ni las cites en el repo), el archivo de la tarea y, si los
nombra, sus secciones del plan y del diseño.

- Test primero: mirá cómo falla por el motivo esperado antes de escribir el código.
- Corré solo archivos de test puntuales: pnpm exec vitest run <archivo>.
  Sin watchers, servidores, typecheck, lint ni build.
- Solo lo que piden los criterios de aceptación. Lo demás va como propuesta en
  el informe: no crees archivos en tasks/.
- Commits chicos en la rama. Sin push, PR ni merge. No toques el estado de la tarea.
- Si la tarea o el plan no coinciden con la realidad, o falta una decisión de
  producto, frená e informá. No improvises.

Informe final, con salida real pegada:
1. Test en rojo: comando y línea del fallo.
2. Corrida final, posterior a tu última edición: comando y conteo.
3. Archivos cambiados y commits.
4. Desvíos del plan y motivo, o "ninguno".
5. Dudas y propuestas fuera de alcance, o "ninguna".
```

Si al informe le falta algún punto, pedíselo al mismo agente. Si frenó por una contradicción o una decisión pendiente, andá a "Trabarse".

## 5. Revisar

Lanzá otro subagente nuevo, de solo lectura (`Explore`, si está disponible). Pasale esta plantilla y nada más: ni el informe de quien implementó, ni sus motivos, ni tu opinión.

```text
Revisá con ojo adversarial la rama task/NNN-slug en <raíz del worktree>. Solo lectura:
no edites, no commitees y no cambies de rama. Trabajá y corré todo solo
en esa carpeta: no toques ninguna otra, ni otro worktree. Podés correr un archivo de
test puntual con pnpm exec vitest run <archivo>.
Leé CLAUDE.md, <carpeta principal>/CLAUDE.local.md (reglas de la máquina: no las copies
ni las cites en el repo), tasks/NNN-slug.md, lo que esa tarea cite del plan y del
diseño, y git diff origin/main...HEAD.

Buscá: criterios de aceptación sin cumplir, errores de comportamiento, casos borde sin
test, tests que pasarían con el código roto, reglas de CLAUDE.md violadas y cambios
fuera del alcance.

Cada hallazgo lleva archivo:línea, qué está mal y un escenario concreto de falla
(entrada, resultado esperado y resultado real). Sin escenario, no es un hallazgo.
Si no encontrás nada, decí "sin hallazgos" y qué comprobaste.
```

Después, una ronda es:

1. **Comprobá cada hallazgo** contra la línea citada y su escenario. Marcalo confirmado o descartado, con el motivo. Los ciertos que excedan la tarea van a "Fuera de alcance", no al implementador.
2. **Mandá los confirmados al mismo implementador.** Usá uno nuevo, con la plantilla del paso 4 más los hallazgos, si entendió mal la tarea, si un hallazgo sobrevivió a una ronda, si su contexto ya está muy cargado o si ya no está disponible.

   Si el hallazgo es un test que falta y el código ya es correcto, el test nuevo nace en verde y todavía no prueba nada. Pedile que rompa el código a propósito, vea fallar el test, revierta y pegue la línea del fallo en su informe. Nada de esa rotura se commitea.
3. **Pedile al mismo revisor**, o a uno nuevo si ya no está disponible, que vuelva a mirar el diff completo.

Máximo 2 rondas. Sin hallazgos confirmados, la revisión está limpia y seguís. Lo que quede abierto después de la segunda se lo informás a Julián y el PR queda en draft.

Si Julián te ordena durante la tarea saltear agentes o rondas, hacelo: la revisión no cuenta como limpia, el PR queda en draft y se lo decís.

## 6. Evidencia

1. Corré vos los comandos de "Cómo verificar" que se puedan correr en esta máquina, después de la última edición.
2. Completá "Evidencia": test en rojo, salida real de la corrida final, desvíos del plan, resultado de la revisión (rondas, hallazgos arreglados, descartados con su motivo y abiertos) y lo que quede sin verificar.
3. Pasá la tarea a `review`, corré `pnpm tasks --check` y commiteá: `docs: record evidence for task NNN`.

El repo es público: sacá rutas de la máquina y datos personales de lo que pegues.

## 7. PR

1. Mostrale a Julián el resumen y pedile OK para pushear la rama y abrir el PR. Esperá su respuesta. Pedir la tarea "con el PR" no es ese OK: todavía no vio el resultado. El OK vale para esta rama y este PR.
2. Pusheá y abrí el PR en draft contra `main`, en español: qué cambia, cómo se verificó, hallazgos abiertos y link a la tarea.
3. Esperá el CI con `gh run watch <id> --exit-status` en segundo plano. Si falla, lo arregla el implementador. Si ese arreglo cambia comportamiento, pasa por el revisor; si ya se usaron las 2 rondas, avisale a Julián que quedó sin revisar.
4. Con la revisión limpia y el CI verde sobre el último commit, `gh pr ready`. Si no, sigue en draft.

## Informe a Julián

Link del PR y si quedó en draft, qué se hizo, tests y CI, hallazgos abiertos, desvíos, tareas propuestas y lo que tiene que hacer: revisar y mergear. Si el PR está apilado, aclarale que tiene que llegar a `main` para contar como `done`.

## Trabarse

Si falta una decisión, algo contradice el plan o no se puede terminar: pasá la tarea a `blocked`, escribí el motivo y qué hace falta en "Evidencia", commiteá en la rama y avisale a Julián. No pushees sin OK.

## Fuera de alcance

Lo que aparezca y no pertenezca a la tarea va en un archivo nuevo, `tasks/NNN-slug.md`, con el próximo id libre y `status: proposed`, commiteado en esta misma rama. No lo implementes.

Creá y commiteá ese archivo solo con el implementador detenido, porque comparten carpeta y un commit puede llevarse lo del otro, y antes de que el revisor mire el diff, para que no quede sin revisar. Si surge cuando ya no queda otra mirada del revisor, no crees el archivo: contá la propuesta en el informe a Julián.

El id libre es el siguiente al más alto entre `main`, todas las ramas `task/*`, locales y de origin, y los archivos de `tasks/` de todos los worktrees, commiteados o no. Otra rama abierta u otra sesión puede haber propuesto una tarea que `main` no tiene:

```bash
git fetch origin
{
  git for-each-ref --format='%(refname)' refs/heads/main refs/heads/task refs/remotes/origin/main refs/remotes/origin/task |
    xargs -I{} git ls-tree --name-only {} tasks/
  git worktree list --porcelain | sed -n 's/^worktree //p' |
    while IFS= read -r dir; do git -C "$dir" ls-files --cached --others tasks/; done
} | sort -u | tail -1
```

## Límites

- Nunca pases una tarea a `todo`. A `done`, solo desde `review` y con el PR mergeado a `main` según `gh`.
- Nunca mergees ni pushees a `main`.
- Pedí OK antes de levantar un servidor o cualquier proceso largo.
- Una tarea por vez. Al terminar no sigas con la próxima.
