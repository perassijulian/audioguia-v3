---
id: "046"
title: Guiones de dos minutos con un cierre que invita a seguir
status: review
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

2026-12-27.

**Test en rojo**, con la prueba cambiada y el código sin tocar:

```
FAIL  lib/content/publish.test.ts > script length > 420 words is valid: true
+   "points/01-faro.md: the script has 420 words, it needs 150 to 300",
     Tests  3 failed | 98 passed (101)
```

**Corrida final:** `pnpm exec vitest run lib/content/publish.test.ts`, 101 pasan. `pnpm content:validate`: `2 tours, no problems`. Ningún archivo de `content/` cambió.

**Límite del proveedor:** la [página de modelos de ElevenLabs](https://elevenlabs.io/docs/overview/models), consultada el 2026-12-27, da 100.000 caracteres por pedido para `eleven_v4`. Un guion de 420 palabras son unos 2.500.

**Muestras:** dos guiones fuera del repo, de 338 y 351 palabras, para que los lea Julián.

**Revisión adversarial:** dos rondas. En la primera, dos hallazgos en `verificar-guion`, corregidos: el recorte de un dato podía dejar viejo el cierre del punto anterior, y la excepción de "Barcos y naufragios" no cubría todas las respuestas del verificador. La segunda, sin hallazgos.

**Desvíos:** `verificar-guion` exceptúa por nombre a "Barcos y naufragios", que queda sin cierres. Se actualizó también el máximo en el plan.

**Sin verificar:** las skills nuevas no corrieron todavía sobre un recorrido real. Eso pasa en la 050. `order` no entra en los hashes, así que ninguna validación automática avisa si un cambio de orden deja viejo un cierre: lo controla la skill.
