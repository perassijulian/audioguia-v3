---
id: "050"
title: Recorrido por las casas antiguas del centro de Ushuaia
status: review
depends_on: ["046", "049"]
---

## Contexto

Segundo recorrido de Ushuaia y primera prueba de los guiones de 2 minutos con cierre (046) y de las historias orales (049).

A Julián le interesan las construcciones antiguas del centro y, en especial, los viejos prostíbulos, de los que dice que quedan fachadas abandonadas.

Propuesta: un recorrido de casas antiguas, con los prostíbulos como uno o dos de sus puntos. Una búsqueda rápida del 2026-12-27, sin abrir ni verificar las páginas, mostró:

- **Casas antiguas:** bastante material. Un [artículo académico sobre el traslado de viviendas de pioneros](https://www.redalyc.org/journal/6040/604081846011/604081846011.pdf), una [nota sobre las casas que se mudan para no demolerlas](https://www.lanacion.com.ar/revista-lugares/ushuaia-la-ciudad-donde-mudan-casas-historicas-para-no-demolerlas-nid25092021/) y un [proyecto legislativo de 2025](https://legistdf.gob.ar/lp/secleg/Novedades%20de%20Inf%20Parlamentaria/Asuntos%20Entrados%202025/As.%20243-25.pdf) que menciona un libro sobre veinte casas.
- **Prostíbulos:** menos, y disperso. Una [contratapa sobre "La Escuelita"](https://www.pagina12.com.ar/diario/contratapa/13-173712-2011-08-04.html), de mediados del siglo XX, y [causas recientes por trata](https://www.fiscales.gob.ar/trata/ushuaia-juicio-contra-una-red-de-trata-que-explotaba-mujeres-en-un-historico-prostibulo/). No apareció nada sobre un "barrio rojo" ni sobre las fachadas.

Hay víctimas de trata en causas recientes: el tema se cuenta con respeto, sin pintoresquismo, y sin identificar a ninguna víctima.

## Criterios de aceptación

- Julián pasa la ubicación de las fachadas que conoce y lo que escuchó sobre ellas, si quiere sumarlas.
- `/nuevo-recorrido` propone unos nueve puntos y Julián elige. Si el material sobre los prostíbulos alcanza para un recorrido propio, la propuesta lo dice.
- Recorrido `draft` de 5 o 6 puntos, con guiones de unos 2 minutos y cierre.
- Verificado con `/verificar-guion`, sin pendientes, y aprobado por Julián.
- Audios generados. Unas 2.160 palabras en total, cerca de US$1 a los precios de `content/voice.json`; el script muestra el costo real antes de gastar.
- Julián escucha los audios y dice si la duración y los cierres funcionan.

## Cómo verificar

- `pnpm content:validate`.
- `/probar-recorrido` sobre el borrador.
- La caminata y el pase a `published` van en una tarea aparte.

## Evidencia

El 2026-12-27, sobre el recorrido `casas-de-chapa-y-madera`, en `draft`:

- **Contenido:** seis puntos. `pnpm content:validate`: "4 tours, no problems". `pnpm content:review status`: "Sin revisión vigente: ninguno".
- **Observación aceptada por Julián:** en Casa Ramos, "el techo termina en puntas de madera torneada". La fuente las ubica en las dos mansardas del frente.
- **Aprobación:** Julián aprobó la descripción y los seis puntos.
- **Camino:** 1.730 m a pie. El paso entre el sendero y la calle, en Maipú y General Roca, lo confirmó Julián en el lugar.
- **Audios:** seis, 10,5 minutos en total, de 93 a 118 segundos cada uno. Costo estimado de US$0,87; el gasto acumulado quedó en US$2,43.
- **Imagen del inicio:** generada con el código de `content:map`, 27 KB, con el Chromium ya instalado en la máquina.

**Duración y cierres:** el 2026-12-31 Julián decidió que este recorrido queda como está y que los próximos vuelven a guiones más cortos y sin cierre (056).

Para publicar falta la caminata en el lugar, con la vista desde el punto de la iglesia.
