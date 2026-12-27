---
id: "039"
title: Mapa base sobrio
status: doing
depends_on: ["035"]
---

## Contexto

Las teselas estándar de OpenStreetMap tienen colores cargados que compiten con el camino y los puntos. El mockup usa un mapa claro, con calles blancas, agua celeste y pocos textos.

Ese aspecto necesita otra fuente de teselas u otro estilo. Hoy `CLAUDE.md` y el diseño fijan teselas de OpenStreetMap, así que **Julián decide antes de implementar**. La tarea empieza por una comparación corta, con condiciones y precios leídos en la página oficial de cada opción:

- **Quedarse con las teselas actuales y suavizarlas con CSS.** Sin proveedor nuevo ni costo, pero los textos y los íconos del mapa también se apagan.
- **Teselas claras de un proveedor.** Poco código, a cambio de una cuenta, límites de uso y otro tercero que recibe la zona que se mira.
- **Mapa vectorial propio de Ushuaia.** Control total del estilo y posible uso sin conexión, a cambio de más código y de reemplazar o complementar Leaflet.

**Decisión de Julián, 2026-12-27:** quedarse con las teselas de OpenStreetMap y suavizarlas con CSS. La comparación se escribe igual en "Evidencia".

## Criterios de aceptación

- La comparación cubre aspecto, costo, límites, privacidad, atribución y uso sin conexión, con enlaces y fecha. La decisión de Julián queda escrita en la tarea.
- `CLAUDE.md` y el diseño describen la opción elegida.
- El camino, los puntos y la posición se distinguen del fondo a pleno sol.
- Se leen los nombres de las calles por las que pasa el recorrido.
- La atribución que exige la opción elegida está visible en todos los mapas, y los datos de OpenStreetMap siguen acreditados.
- No hay descarga masiva de teselas, salvo que la opción elegida la permita y la decisión lo diga.
- Ninguna clave secreta llega al navegador ni al repo. Si el proveedor usa una clave pública, está limitada al dominio de la app.
- El texto de privacidad de la preparación nombra al proveedor que recibe los pedidos.
- Si el mapa no carga, las listas siguen funcionando.
- El mapa no se recrea al cambiar de punto.

## Cómo verificar

- Capturas a 375 px del mismo lugar con el mapa actual y el nuevo, en el inicio, la ficha y En vivo.
- Con los pedidos del mapa bloqueados en el navegador, hacer el recorrido desde la lista.
- La caminata simulada pasa en CI, incluida la recarga sin conexión.
- Mirarlo en un teléfono, afuera y de día. Lo hace Julián.

## Evidencia
