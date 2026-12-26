---
id: "021"
title: Producir el recorrido de Ushuaia
status: doing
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
