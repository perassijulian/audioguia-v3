---
id: "010"
title: Preparación y pantalla en vivo completa
status: proposed
depends_on: ["007", "008", "009"]
---

## Contexto

Fase 2. Convierte la página de prueba de 007 en las pantallas Preparación y En vivo del diseño: permiso de GPS, aviso de pantalla, mapa con la posición, punto actual, play, pausa y lista. Incorpora lo aprendido en la caminata de 008. En v2 el mapa se reconstruía en cada punto.

Se detalla al empezar la fase. Usa `createTourSession`, `EngineState` y los adaptadores de 006.

## Criterios de aceptación

- Preparación pide el GPS, avisa que hay que mantener la pantalla prendida y tiene el botón `Empezar`.
- En vivo muestra mapa, posición, punto actual, play, pausa y lista.
- El mapa se crea una vez y se actualiza; no se reconstruye al cambiar de punto.
- GPS negado o sin señal: modo manual con aviso.
- Play bloqueado: botón grande `Tocá para escuchar`.
- Teselas sin cargar: la lista sigue funcionando.
- Si el navegador no permite mantener la pantalla despierta, se avisa.
- Atribución de OpenStreetMap visible en el mapa en vivo.
- Las tareas nacidas de 008 que Julián pasó a `todo` están resueltas o enlazadas.

## Cómo verificar

- Con el panel de debug: simular la llegada a cada punto y ver que el mapa no parpadea ni se recrea.
- Negar el permiso de GPS y completar el recorrido a mano.
- Captura de cada estado de falla.

## Evidencia

