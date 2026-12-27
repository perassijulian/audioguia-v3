---
id: "046"
title: Guiones de dos minutos con un cierre que invita a seguir
status: doing
depends_on: ["017", "018"]
---

## Contexto

Dos comentarios de Julián después de escuchar "Barcos y naufragios":

- Los audios quedaron cortos. Duran entre 60 y 80 segundos; quiere unos 2 minutos.
- Terminan de golpe. Quiere un cierre que invite a ir al punto siguiente.

**[Julián]** "Barcos y naufragios" queda como está. Esto se prueba con el próximo recorrido (050).

Ese recorrido tiene 1.208 palabras en unos 405 segundos: unas 180 por minuto. Dos minutos son unas 360 palabras, y la validación admite hoy hasta 300. Sus guiones tienen entre 176 y 241, así que el mínimo de 150 no puede subir: dejaría de poder publicarse.

La skill `/nuevo-recorrido` pide hoy que cada guion se entienda solo y prohíbe "en la próxima parada", porque los puntos se pueden escuchar salteados.

## Criterios de aceptación

- El máximo pasa a 420 palabras y el mínimo sigue en 150, en la validación, sus pruebas, el diseño y `CLAUDE.md`.
- `/nuevo-recorrido` apunta a unas 360 palabras, entre 330 y 390, sin relleno: si las fuentes no alcanzan para esa extensión, el guion queda más corto y se avisa.
- `/nuevo-recorrido` pide un cierre de una o dos frases que despierte curiosidad por el punto siguiente del orden sugerido. No da indicaciones de calle, distancias ni lados, y no supone que se escucharon los anteriores.
- El último punto se despide. Si la 047 está hecha, invita a dejar la opinión.
- Los datos del cierre llevan su entrada en `claims.json`, como cualquier otro.
- `/verificar-guion` controla el cierre: que nombre al punto que sigue en `order`.
- Está comprobado, en la documentación del proveedor, que un guion de 420 palabras entra en un pedido de voz.
- No cambia ningún archivo de `content/tours/barcos-y-naufragios/`.

## Cómo verificar

- `pnpm exec vitest run lib/content/publish.test.ts`, con 420 y 421 palabras.
- `pnpm content:validate`.
- Dos guiones de muestra, fuera del repo, escritos con la skill nueva, para que Julián los lea.

## Evidencia
