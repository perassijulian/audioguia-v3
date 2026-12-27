---
id: "040"
title: Detalles del panel de En vivo
status: proposed
depends_on: ["036"]
---

## Contexto

Salió de la última revisión de la 036. Ninguno rompe un criterio de esa tarea.

- **La lista se corre bajo el dedo.** Con el panel abierto y la pantalla vertical, si la precisión del GPS empeora desaparece "Suena al llegar", y la lista sube unos 28 px. Si se pierde la señal también se va la distancia, y sube unos 73. Un toque en `Escuchar` puede caer en otro punto.
- **Foco escondido.** Con el panel abierto y el aviso de descarga fallida, el tabulador llega al botón que cierra ese aviso, que está detrás del panel.
- **Pantallas bajas.** Con menos de 536 px de alto, el panel ocupa siempre su alto máximo aunque no haya avisos, y casi no queda mapa. Es el costo de que los botones no se muevan. Julián decide si alcanza o si en apaisado conviene otra disposición.

**Después de la 045** (2026-12-27):

- La lista que se corre y el foco escondido quedaron resueltos ahí, con pruebas en `e2e/simulated-walk.spec.ts`. Sigue sin prueba la pérdida total de señal con el panel ampliado.
- Pantallas bajas: el panel compacto ya no se estira a 667 x 375. El ampliado sí ocupa todo su alto máximo, y la atribución del mapa puede quedar en parte detrás del encabezado.
- Con unos 304 px de alto, un teléfono apaisado con las barras del navegador a la vista, el compacto pasa a ocupar todo cuando aparece una segunda fila de botones, por ejemplo si falla un audio. Es una cuenta, sin medir.

## Criterios de aceptación

- Con el panel abierto, a 375 x 667 y 375 x 553, ningún botón se mueve cuando cambia la precisión del GPS o se pierde la señal.
- El foco del teclado nunca queda en un botón tapado por el panel.
- La decisión sobre pantallas bajas queda escrita en la tarea.

## Cómo verificar

- La prueba de `e2e/simulated-walk.spec.ts` que mide la posición de los botones, también con el panel abierto.
- Con el teclado, recorrer el panel abierto con el aviso de descarga a la vista.

## Evidencia
