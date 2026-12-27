# Audioguía v3: diseño

Fecha: 2026-12-26. Estado: aprobado, con caminata obligatoria en Ushuaia.

Marcas: **[Julián]** = decidido por Julián. **[Propuesta]** = decisión de Claude, corregible.

## Intención

Audioguía web para turistas, que empieza en Ushuaia y suma otras ciudades. La persona camina con el teléfono y, al llegar a cada punto, escucha su historia. La IA investiga, escribe y pone la voz. **[Julián]**

Es un side project para experimentar con skills, agentes y herramientas nuevas. El proceso importa tanto como la app. **[Julián]**

## Objetivos de la primera entrega

1. Un recorrido de 5 o 6 puntos en Ushuaia, en español, completo de punta a punta.
2. Skills en el repo que llevan un tema hasta un recorrido publicable.
3. Verificación de datos con fuentes y aprobación humana antes del audio.
4. Tareas de desarrollo como archivos dentro del repo.
5. Pruebas hechas por IA con GPS simulado, que terminan en tareas nuevas.

## Fuera de alcance

- App nativa: segunda etapa. **[Julián]**
- Programa propio sobre la API de Claude y panel web. **[Julián]**
- Login, base de datos, pagos, comentarios de usuarios.
- Audio generado en vivo.
- Otros idiomas. El formato los permite, no se construyen ahora.
- Mapa offline y audio con la pantalla bloqueada.

## Qué sería un fracaso

- Un audio que afirma algo falso o sin fuente. Puede contar que algo se dice, no que pasó.
- Una app que solo anda en el simulador y no caminando.
- Tanta infraestructura de agentes que nunca se publica un recorrido.

## Restricciones

- **Pantalla prendida:** el navegador puede cortar el GPS con la pantalla bloqueada. Se avisa antes de empezar.
- **Autoplay:** el audio se habilita con un toque del usuario.
- **Datos móviles:** un turista puede no tener. Una vez preparado el recorrido, la app, sus datos y los audios funcionan sin conexión, incluso si se recarga la página. Solo el mapa de fondo puede faltar. Requiere un service worker. **[Propuesta]**
- **Mapa:** fondo vectorial de OpenFreeMap, con datos de OpenStreetMap y un estilo propio, dibujado por MapLibre dentro de Leaflet. Los créditos se ven al aparecer el mapa y después quedan detrás de una "i", como permiten las licencias. Sin descarga masiva. OpenFreeMap no garantiza el servicio: el recorrido tiene que funcionar sin el fondo.
- **Secretos:** `ELEVENLABS_API_KEY` llega por variable de entorno desde un archivo de secretos fuera del repo. Nunca al repo ni a la salida de un script.
- **Máquina:** sin watchers. Typecheck y lint corren en CI, no en la Mac.

## Aislamiento

- Todo vive en este repo. No se edita ninguna configuración global de la máquina. **[Julián]**
- Las skills están en `.claude/skills/`, con nombres que no pisan ninguna global. Las reglas de permisos, en `.claude/settings.json` del repo.
- La identidad de git se configura solo en este repo.
- El repo es público: no se suben datos personales ni referencias a otros proyectos. Las reglas propias de la máquina van en `CLAUDE.local.md`, ignorado por git.
- `pnpm` y puerto local 4310.

## Enfoques considerados

| Enfoque | A favor | En contra |
|---|---|---|
| **A. Skills en el repo (elegido por Julián)** | Practica skills y agentes, poco código, todo en git | Lo dispara una persona desde Claude Code |
| B. Pipeline con la API de Claude | Más automático y repetible | Más código, costo de API, prompts más difíciles de ajustar |
| C. Panel web | Cómodo, usable por otra persona | Login, base de datos y almacenamiento: dos apps |

Los formatos de A se eligen para poder pasar a B más adelante.

## Arquitectura

Cuatro partes con límites claros: **[Propuesta]**

1. **Contenido** (`content/`): archivos, sin dependencia de la UI.
2. **Motor de recorrido** (`lib/tour-engine/`): TypeScript puro, sin React, DOM ni Leaflet. Recibe posiciones y eventos, devuelve estado y acciones. Reusable en la app nativa.
3. **Web** (`app/`, `components/`): Next.js, TypeScript, Tailwind, Leaflet. Conecta el motor con GPS, audio y mapa. Páginas estáticas, deploy en Vercel.
4. **Producción** (`.claude/skills/`, `scripts/`): crea, valida y convierte contenido en audio.

Repo nuevo, sin copiar código de v2. De v2 quedan como referencia el modelo recorrido/punto y sus errores conocidos.

## Contenido

```
content/tours/<slug>/
  tour.json            estado (draft o published), título, descripción, ciudad, país, idioma, orden sugerido, imagen y su licencia
  points/01-<slug>.md  frontmatter: título, resumen, lat, lng, radio; cuerpo: guion
  claims.json          datos y coordenadas con fuentes y veredicto, y hash de lo que se verificó
  approvals.json       hash de lo aprobado en el recorrido y en cada punto, fecha
  walkways.json        opcional: pasos confirmados por una persona: de qué punto a cuál, trazado, motivo, quién y cuándo
  route.json           generado: camino a pie y distancia de cada tramo, y los puntos y pasos con los que se calculó
  map.json             generado: hash del camino con el que se hizo la imagen del inicio, y del archivo
  audio.json           generado: archivo, hash de lo pedido, hash del contenido, duración real, voz, modelo
public/audio/<slug>/<punto>.<hash del contenido>.mp3
public/images/<slug>/map.webp  generada: la ciudad detrás del camino, para el inicio
content/voice.json     voz, modelo, ajustes, precios con fuente y fecha, tope, suscripción pagada
content/voice-spend.json  registro de cada gasto en voz
```

- Un esquema valida todo según el estado. Un `draft` puede estar incompleto, se puede mergear y no aparece en producción. Un `published` exige fuentes, aprobaciones, camino a pie, imagen del camino y audios vigentes; si falta algo, el build falla. **[Propuesta]**
- Duración y distancia se calculan, no se escriben a mano. Salen del camino a pie; un `draft` sin camino usa la línea recta entre puntos.
- `pnpm content:route <slug>` pide el camino una vez a routing.openstreetmap.de (OSRM de FOSSGIS, datos de OpenStreetMap) y lo guarda. La app y CI nunca llaman a ese servicio. Si cambian los puntos, su orden o los pasos de `walkways.json`, el camino vence y la validación falla. No es parte de lo que se aprueba, y el motor no lo usa: los puntos se disparan por cercanía. Un paso que se camina y el servicio esquiva se declara en `walkways.json`: solo lo declara una persona que lo confirmó en el lugar, nunca la IA por su cuenta.
- `pnpm content:map <slug>` dibuja una vez, con el Chromium de Playwright y el estilo del mapa sin nombres, la ciudad encuadrada en el camino, y la guarda como imagen. El camino y las paradas no están en la imagen: el inicio los dibuja encima, con el mismo encuadre (`lib/map/route-drawing.ts`). Si cambian los puntos, el camino o el encuadre, la imagen vence y la validación falla. Un cambio de estilo no la vence: hay que rehacerla a mano. CI nunca llama al servidor de mapas.
- Radio por defecto: 35 m. Dos puntos del mismo recorrido no pueden superponer sus radios.
- Guion: 150 a 420 palabras, unas 360 si las fuentes alcanzan (dos minutos), español rioplatense neutro con voseo, para escuchar y no para leer. Texto propio, sin copiar fuentes. Texto plano: sin HTML, Markdown ni caracteres invisibles.
- Cada guion cierra con una o dos frases que invitan al punto que sigue en `order`; el último se despide. El resto del guion se entiende solo, porque los puntos se pueden escuchar salteados. Si cambia el orden, hay que revisar los cierres. **[Julián]** "Barcos y naufragios" queda sin cierres.

### Datos y fuentes

Cada entrada de `claims.json` tiene: punto, afirmación, tipo (`hecho`, `leyenda`, `disputado`), fuentes (URL, título, fecha de consulta, clase, en qué se apoya) y veredicto del verificador.

- Todo dato comprobable del guion, los títulos, los resúmenes o la descripción necesita una entrada.
- Un `hecho` requiere una fuente primaria o institucional, o dos independientes.
- `leyenda` y `disputado` se cuentan como tales en el guion.
- Una `leyenda` se apoya en una página que la recoge o en un testimonio: algo que se cuenta y nadie publicó. En vez de URL tiene qué se cuenta, el mes o el año en que se escuchó y una descripción general de quién lo cuenta. **[Julián]**
  - Solo lo aporta Julián, y ve la entrada antes de que se use. Una IA no lo inventa, no lo completa ni lo deduce.
  - Nunca respalda un `hecho`, un `disputado` ni unas coordenadas, tampoco junto a otras fuentes: el esquema lo rechaza.
  - No identifica a quien lo cuenta ni a nadie del relato, porque el repo es público.
  - El verificador controla cómo se cuenta, no si es cierto: que suene a relato, que no diga más que lo contado y lo que sostienen las páginas citadas, y que cumpla estas reglas. Ahí, `respaldado` quiere decir bien contado.
  - Una rama con testimonios no se pushea ni tiene PR hasta que `/verificar-guion` los da por buenos: un push ya publica.
  - La app lo muestra entre las fuentes como relato oral, sin link.
- Ninguna `leyenda` cuenta un delito ni la vida privada de alguien identificable. Una casa particular no se señala como prostíbulo solo por un testimonio.
- Dos fuentes son independientes si las publican sitios distintos. Una copia archivada cuenta como el sitio original; un espejo o un acortador que no dice qué hay detrás no suma.
- El verificador deja, por punto y para el recorrido, el hash y la fecha de lo que leyó, con sus veredictos. Si después cambia un texto, un dato, una fuente, un veredicto o una coordenada, hay que verificar de nuevo antes de aprobar o publicar.
- Sin respaldo: se saca del guion.
- Las coordenadas también se verifican, y Julián las mira en el mapa.

## Flujo para producir un recorrido

1. `/nuevo-recorrido "<tema>"` investiga y propone los puntos. Julián elige.
2. La skill escribe guiones y `claims.json`, y genera el camino a pie. Julián mira el trazado.
3. `/verificar-guion <slug>` lanza un agente que recibe solo guion y fuentes. Abre cada fuente, marca lo que no se sostiene, controla cómo se cuentan los testimonios y busca datos sin declarar.
4. Se corrige y se repite hasta no tener pendientes. Tras dos vueltas, lo que siga sin respaldo se elimina.
5. Julián lee los guiones y los aprueba con un comando que corre él en su terminal y pide confirmación interactiva. El hash de cada punto cubre título, resumen, guion, datos con fuentes y veredictos, y coordenadas. El título y la descripción del recorrido se aprueban aparte. Si algo cambia, esa aprobación se vence. Una regla de permisos del proyecto bloquea que Claude corra ese comando o edite `approvals.json`. No es una barrera absoluta; el segundo control es la revisión del PR. **[Propuesta]**
6. `/generar-audio <slug>` genera los MP3.
7. Julián escucha los audios y camina el recorrido en Ushuaia con su teléfono, sobre una versión preview donde los borradores sí se ven. Se corrigen coordenadas y radios. Cambiar una coordenada vence el camino a pie y la aprobación de ese punto, pero no obliga a regenerar el audio.
8. El recorrido pasa a `published` y Julián mergea el PR.

### Generación de audio

- Proveedor inicial: ElevenLabs con una voz argentina. Alternativa: Azure es-AR. **[Propuesta]**
- La primera tarea de audio es comparar 2 o 3 voces con el mismo guion. Julián elige.
- Requisito previo: Julián crea la cuenta, carga la clave y lee los términos de uso, que no se pudieron abrir durante la investigación. El plan supone el pago más barato con licencia comercial (Starter, US$6/mes al 2026-12-26), aunque la app sea gratis, porque es pública.
- Tope de gasto en voz para la primera entrega: US$15 en total, suscripción incluida. El script frena y consulta si se va a superar. Si los términos o la calidad no sirven, se pasa a Azure. **[Propuesta]**
- Nada de esto bloquea el motor ni la web, que avanzan con un recorrido de prueba.
- Una interfaz chica (`texto + voz -> audio`) separa el script del proveedor.
- El hash de lo pedido cubre texto, voz, modelo y ajustes. Si no cambió, no se regenera. El nombre del MP3 lleva el hash de su contenido: si se vuelve a pagar el mismo guion, la ruta cambia y quien ya lo había descargado recibe el nuevo.
- El script se niega si el guion no está aprobado o cambió después de la aprobación.
- Antes de gastar muestra caracteres y costo estimado; `--dry-run` no llama a la API.

## Experiencia

```
Inicio            Recorrido            Preparación           En vivo
filtros+lista ->  descripción,     ->  permiso de GPS,   ->  mapa, tu posición,
                  puntos, fuentes      descarga, aviso       punto actual,
                                       de pantalla           play / pausa / lista
                                       [Empezar]
```

- El inicio agrupa los recorridos por ciudad: primero la que más tiene y después por orden alfabético. Es lo que entrega el servidor.
- Cada recorrido se muestra con su camino: la línea y las paradas dibujadas sobre una imagen de la ciudad o, si no la tiene, sobre un color liso. El inicio no carga el mapa ni le pide nada a su servidor, y muestra la atribución. **[Julián]**
- Arriba, los filtros: `Cerca de mí`, `Todos`, que es el inicial, y cada ciudad si hay más de una. **[Julián]**
- La ubicación se pide solo al tocar `Cerca de mí`, que deja los recorridos a 150 km o menos de su primer punto, por distancia. **[Julián]** La posición se lee una vez, no se guarda ni se envía. Mientras se busca, si se niega, si falla o si no hay ninguno cerca, queda la lista completa por ciudad, con un aviso.
- "Empezar" habilita el audio y pide mantener la pantalla despierta. Si el navegador no lo permite, se avisa.
- Un único elemento de audio para todo el recorrido.
- Todo punto se puede reproducir a mano, en cualquier orden, con o sin GPS.
- El progreso se guarda en el dispositivo. Al volver se ofrece continuar.
- Se indica que guion y voz son de IA, con las fuentes a la vista.
- Interfaz en español.

### Reglas del motor

- Ignora lecturas con precisión peor que 50 m.
- Entrar a un punto requiere dos lecturas seguidas dentro del radio.
- Cada punto se dispara solo una vez; repetir es manual.
- Si ya suena un audio, no se interrumpe. El punto nuevo queda pendiente y suena al terminar si la persona sigue dentro del radio; si no, queda disponible en la lista.
- Una pausa manual frena los disparos automáticos hasta que la persona retome.
- El estado "sonando" sale del elemento de audio, no de la intención de reproducir.

### Fallas

| Falla | Respuesta |
|---|---|
| GPS negado o sin señal | Modo manual, con aviso |
| Play bloqueado | Botón grande "Tocá para escuchar" |
| Descarga incompleta | Reintentar, o empezar con streaming |
| Recarga sin conexión | Abre desde el dispositivo y ofrece continuar |
| Sin fondo del mapa (sin WebGL, sin su código o sin respuesta del servidor) | Siguen los puntos, la posición, la lista y el audio, sobre un color liso |

## Tareas en el repo

`tasks/NNN-<slug>.md`, un archivo por tarea. Frontmatter: `id`, `title`, `status`, `depends_on`. Cuerpo: contexto, criterios de aceptación, cómo verificar, evidencia.

- Estados: `proposed`, `todo`, `doing`, `review`, `done`, `blocked`.
- La IA crea tareas en `proposed`; Julián las pasa a `todo`. Evita que el agente se invente trabajo sin fin.
- `/tomar-tarea [id]` toma una `todo` sin dependencias pendientes, la implementa en una rama, corre las pruebas, anota evidencia y la deja en `review`.
- `done` llega con el merge, que hace Julián.
- Un script lista el tablero desde los archivos. No hay un índice a mano.
- `/planificar-fase <n>` detalla una fase antes de empezarla: planifica un subagente, las dudas vuelven a Julián como preguntas y no implementa nada.

## Pruebas

1. **Motor:** tests unitarios con secuencias de posiciones, incluidos saltos de GPS, mala precisión y puntos salteados.
2. **Contenido:** validación de esquema, fuentes, aprobaciones, radios y archivos de audio.
3. **Recorrido completo:** Playwright en Chromium y WebKit, con ubicación simulada que camina la ruta. Incluye una recarga sin conexión a mitad de camino.
4. **Exploración con IA:** `/probar-recorrido <slug>` recorre la app como un turista, mira capturas y prueba casos raros. Cada hallazgo reproducible termina en una tarea `proposed`.
5. **Calle:** Julián camina el recorrido real en Ushuaia con un teléfono antes de publicarlo. **[Julián]** Un recorrido de prueba, solo en desarrollo, permite probar GPS y audio en la calle antes de tener el contenido final.

CI corre typecheck, lint, 1, 2 y 3 en cada PR. No llama a ElevenLabs, al servicio de rutas ni al servidor de mapas.

## Terminado cuando

- El recorrido está publicado, con todos los datos verificados y los guiones aprobados.
- El recorrido simulado pasa en Chromium y WebKit.
- Julián completó el recorrido real en Ushuaia con un teléfono y los audios sonaron al llegar a cada punto. **[Julián]**
- Al menos una tarea nacida de `/probar-recorrido` pasó por todo el ciclo hasta `done`.

## Queda a criterio de quien construye

Aspecto visual, librería de validación, detalles del esquema, estructura interna de componentes y textos de la interfaz.
