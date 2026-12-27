---
id: "021"
title: Producir el recorrido de Ushuaia
status: review
depends_on: ["017", "018", "019", "020"]
---

## Contexto

Fase 5. Usar las skills para producir el primer recorrido real, de 5 o 6 puntos, hasta tener los audios. Pasos 1 a 6 del flujo del diseño. Lo que falle en las skills durante este uso se corrige o se anota como tarea.

Decisiones de Julián: el tema, los puntos, y la aprobación de cada guion con el comando interactivo en su terminal.

## Criterios de aceptación

- Recorrido `draft` de 5 o 6 puntos en Ushuaia, en español.
- `/verificar-guion` no deja pendientes. Lo que no tuvo respaldo tras dos vueltas se eliminó.
- Julián miró cada coordenada en el mapa.
- Julián leyó y aprobó todos los guiones. Las aprobaciones están vigentes.
- Los audios están generados con la voz elegida y el gasto total quedó dentro de US$15.
- `pnpm content:validate` pasa para el borrador.

## Cómo verificar

- `pnpm content:validate`.
- Abrir el preview: el borrador aparece con sus fuentes y los audios suenan a mano.
- Revisar el gasto registrado por el script.

## Evidencia

**2026-12-26:** Julián pidió empezarla y eligió los 6 puntos: Towora, Saint Christopher desde la costa, Plaza 25 de Mayo, Antigua Casa de Gobierno (Monte Cervantes), Museo del Fin del Mundo y ARA Fournier. La 020 sigue abierta: alcanza para escribir y verificar, y el audio la espera.

**Guiones, 2026-12-27:** 6 guiones escritos, verificados contra sus fuentes por agentes que no los escribieron, y registrados. Todos los datos y las 6 ubicaciones quedaron respaldados. Decisiones de Julián sobre las observaciones que quedaban:

- Título del recorrido: queda. La descripción aclara "contadas en Ushuaia".
- 04: se sacó la frase sobre cuántos habitantes tenía Ushuaia, porque la cifra de 1.400 venía de un derrotero sin fecha.
- 05: se reescribió el párrafo de los náufragos. La verificación no sostuvo la frase sobre el rescate del vapor Amadeo y se sacó.

El test `check-offline-build` fallaba con cualquier recorrido nuevo: ahora usa solo `dev-test`. Las skills de recorridos piden Sonnet.

**Julián, 2026-12-27:** miró las 6 ubicaciones y están bien. Confirmó que el mascarón sigue en la sala principal del museo.

Los 6 guiones suman 7.003 caracteres. Entran una vez en los 10.000 créditos del plan gratis, si cada carácter gasta un crédito, y no alcanza para rehacerlos todos en el mismo mes.

El mismo día aprobó la presentación y los 6 guiones con `pnpm content:approve`, en su terminal.

**Audios, 2026-12-27:** los 6 generados con la voz elegida y `eleven_v4`, 7.003 caracteres. Gasto contado: US$1 de la suscripción más US$0,56 estimado a precio de API, de un tope de US$15.

El mismo día Julián escuchó los 6 en el preview y dio el visto bueno.
