---
id: "039"
title: Mapa base sobrio
status: review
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

### Comparación de opciones

Leído el 2026-12-27 en las páginas oficiales enlazadas. "No dice" es que esas páginas no lo aclaran. El aspecto de los proveedores y del mapa propio no se probó.

| | Aspecto | Costo y límites | Privacidad | Atribución | Sin conexión |
|---|---|---|---|---|---|
| **Teselas actuales con CSS** (elegida) | Claro, con agua celeste. Los íconos y textos de OpenStreetMap siguen ahí, más apagados | Gratis y sin clave. [Sin garantía de servicio](https://operations.osmfoundation.org/policies/tiles/), y pueden bloquear sin aviso | Las sirve una [red mundial de servidores de caché](https://osmfoundation.org/wiki/Privacy_Policy). No da un plazo de guardado para esos pedidos | [OpenStreetMap](https://www.openstreetmap.org/copyright), a la vista | [No permitido](https://operations.osmfoundation.org/policies/tiles/) |
| **CARTO** (Positron) | Estilo claro ya hecho | [Con clave gratuita](https://carto.com/basemaps): 5 millones de pedidos por mes sin fines comerciales, 1 millón con ellos. Después, desde USD 500 por mes | [Recorta la IP y guarda registros 30 días](https://carto.com/legal/basemap-terms/), en Estados Unidos | OpenStreetMap y CARTO | [No lo nombra](https://carto.com/legal/basemap-terms/). Limita la caché del navegador a 30 días y prohíbe bajar en masa |
| **Stadia Maps** (Alidade Smooth) | Estilo claro ya hecho | [Gratis hasta 200.000 créditos por mes](https://stadiamaps.com/pricing/), uno por tesela y sin uso comercial. Después, desde USD 20 por mes | [Registros del servidor: 7 a 14 días](https://stadiamaps.com/privacy-policy/). Sobre los pedidos de teselas remite a otro documento, que no se leyó | [Stadia Maps, OpenMapTiles y OpenStreetMap](https://docs.stadiamaps.com/attribution/) | [Hasta 100 MB por dispositivo, en apps móviles](https://stadiamaps.com/terms-of-service/). Para una web no dice |
| **MapTiler** | Estilos propios | [Gratis hasta 100.000 pedidos y 5.000 sesiones por mes](https://www.maptiler.com/cloud/pricing/), sin uso comercial. Después, desde USD 30 por mes | [Puede usar la IP de quien mira el mapa para controles de seguridad, hasta 2 meses](https://www.maptiler.com/privacy-policy/) | [MapTiler y OpenStreetMap](https://www.maptiler.com/copyright/), más su logo en el plan gratis | [No lo nombra](https://www.maptiler.com/terms/cloud/). Permite la caché de una sola persona y prohíbe bajar en masa |
| **Mapa vectorial propio** (Protomaps) | Control total del estilo | Datos sin costo; se paga el alojamiento, sin precio en lo leído. [Se recorta la zona de un archivo mundial de unos 120 GB](https://docs.protomaps.com/basemaps/downloads). No se midió cuánto pesa Ushuaia | Solo recibe pedidos quien aloja el archivo | [OpenStreetMap](https://docs.protomaps.com/basemaps/downloads) | Posible, porque el archivo es propio, pero hay que programarlo. Con Leaflet, el complemento está [solo en mantenimiento](https://docs.protomaps.com/pmtiles/leaflet) y recomiendan MapLibre |

**Qué dice OpenStreetMap sobre nuestro caso** ([política de teselas](https://operations.osmfoundation.org/policies/tiles/)): acepta que una persona mire el mapa y se pidan solo las teselas de esa vista. Pide atribución a la vista, la dirección exacta de las teselas, el `Referer` real y respetar la caché. Prohíbe precargar zonas y ofrecerlas sin conexión. No menciona cambiarles el aspecto: ni lo permite ni lo prohíbe. La app cumple lo obligatorio: usa la dirección indicada, no precarga y su modo sin conexión deja afuera el mapa. No sigue dos recomendaciones, y tampoco las seguía antes: poder cambiar la dirección de las teselas sin publicar otra versión, y un enlace para reportar errores del mapa.

### Filtro elegido

`saturate(0.55) brightness(1.12)` sobre el panel de teselas de Leaflet, en `components/map/map.css`. Es el mismo en inicio, ficha y En vivo. Entre las combinaciones probadas es la más suave que deja el borde de un punto escuchado a 3:1 sobre el agua. Con más brillo las manzanas se confunden más con las calles; bajar el contraste u opacar las teselas empeora los nombres.

| Filtro | Borde del escuchado, color frecuente más difícil | Avenida San Martín | 9 de Julio |
|---|---|---|---|
| sin filtro | 2,45 | 6,9 | 6,0 |
| `saturate(0.6) brightness(1.08)` | 2,84 | 7,5 | 6,4 |
| `grayscale(0.4) brightness(1.1)` | 2,98 | 7,7 | 6,6 |
| **`saturate(0.55) brightness(1.12)`** | **3,07** | **7,9** | **6,6** |
| `saturate(0.5) brightness(1.15)` | 3,26 | 8,1 | 6,8 |
| `saturate(0.7) brightness(1.15)` | 3,27 | 8,1 | 6,8 |
| `saturate(0.55) contrast(0.85) brightness(1.18)` | 3,05 | 6,1 | 5,2 |
| `opacity(0.6) saturate(0.7)` | 2,97 | 2,7 | 2,5 |

**Lo que se pierde:** el suelo más claro de OpenStreetMap ya queda casi blanco con este filtro. Donde no hay edificios, una calle menor se reconoce por su borde gris y su nombre, no por el color. Hay que mirarlo en la prueba al aire libre.

### Contraste medido

Fórmula WCAG, en Chrome, sobre las 12 teselas del centro de Ushuaia (zoom 16) que pidió la app. "Frecuente" es el peor de los 11 colores que ocupan 1 % o más; antes y después, el agua. "Peor 5 %" es el valor que supera el 95 % de los píxeles. Los píxeles sueltos más difíciles (letras, íconos) dan cerca de 1, con filtro y sin él.

| Elemento | Frecuente, antes | después | Peor 5 %, antes | después | Área bajo 3:1, antes | después |
|---|---|---|---|---|---|---|
| Camino y punto pendiente `#0f3d4f` | 7,27 | 9,14 | 5,85 | 7,37 | 1,2 % | 1,0 % |
| Punto actual `#b4231a` | 4,10 | 5,15 | 3,30 | 4,15 | 3,3 % | 2,2 % |
| Punto escuchado, borde `#6d8490` | 2,45 | 3,07 | 2,00 | 2,48 | 81,6 % | 9,2 % |
| Anillo del destacado `#0b2230` | 10,18 | 12,80 | 8,20 | 10,32 | 0,9 % | 0,8 % |
| Posición `#0b63ce` | 3,55 | 4,46 | 2,86 | 3,60 | 6,3 % | 2,7 % |

El borde blanco de los puntos y de la posición no llega a 3:1 sobre un fondo claro, ni antes ni después: ahí los distingue el relleno. Sirve sobre lo oscuro, como las letras del mapa. El camino y la posición pasan 3:1 en todos los colores frecuentes, así que no se les agregó otro borde.

| Nombre | Antes | Después |
|---|---|---|
| Avenida San Martín | 6,9 | 7,9 |
| Juana Fadul | 6,0 | 6,6 |
| 9 de Julio | 6,0 | 6,6 |
| 25 de Mayo | 7,3 | 7,9 |
| Intendente Jorge Garramuño | 7,2 | 8,0 |
| Gobernador Deloqui | 7,4 | 8,3 |
| Costa Centro (barrio, letra gris) | 3,4 | 3,5 |

### Comprobado en Chrome, 2026-12-27

- **Capas:** el filtro está solo en el panel de teselas. Camino, puntos, globos, controles y atribución quedan sin filtro y en el mismo orden, en las tres pantallas.
- **Arrastre en En vivo:** con la CPU 6 veces más lenta, mediana de 16,7 ms por cuadro con filtro y sin él. Mide el hilo principal, no la placa de video de un teléfono.
- **Teselas bloqueadas:** los tres puntos se escuchan desde la lista y el mapa no se recrea al cambiar de punto.
- **Privacidad:** la preparación ya decía que el mapa se descarga de OpenStreetMap. No se tocó.
- **Capturas a 375 x 667**, antes y después: inicio, ficha y En vivo caminando y sonando. No están en el repo.
- No se agregaron tests: el cambio es una regla de CSS.

**Revisión adversarial.** 1 mirada, sin errores de comportamiento. Contrastó la comparación con las páginas enlazadas y no encontró datos falsos. Se corrigió esta evidencia: la pérdida de color entre calles y suelo, y las recomendaciones de OpenStreetMap.

**CI.** Typecheck, lint, tests, build y caminata simulada en Chromium y WebKit, con la recarga sin conexión, corren sobre el PR. Se mergea solo con CI verde en el último commit.

**Sin comprobar:** un teléfono real, afuera y de día, así que falta confirmar que se distingue a pleno sol; la fluidez al acercar y alejar; Safari.
