# Casos

Los camina `e2e/tourist.ts`, con los puntos, radios y audios del recorrido. No se cambian durante una corrida. Si uno está mal escrito, queda sin veredicto, se informa y se corrige en otra tarea.

Un botón que solo tiene un ícono se nombra por su nombre accesible, que no se ve en la captura: `Escuchar`, `Pausar`, `Seguir`, `Centrar en mí`. `Tocá para escuchar` y `Reintentar` sí llevan su texto. El título del recorrido, en la barra de arriba de la pantalla en vivo, se corta con puntos suspensivos si no entra: está pensado así y no es un hallazgo.

"Suena" es `playing` en el registro, con el archivo de ese punto. "Llega" son dos lecturas seguidas dentro del radio.

## En todas las capturas

Incumplir algo de acá alcanza para que el caso sea FAIL, aunque su propio PASS se cumpla.

- **PASS:** la pastilla de arriba, el panel, la lista y el mapa cuentan lo mismo, y es lo que dice el registro en ese momento. Los textos se leen completos y los botones se pueden tocar.
- **FAIL:** dos partes de la pantalla se contradicen, un dato no es el del contenido, algo se corta, se pisa o queda tapado sin poder desplazarlo (el mapa bajo el panel abierto no cuenta), aparece un error o un texto técnico (salvo el panel `Debug`), o hay un `error de la página` en el registro.
- **No es un hallazgo:** en Inicio, la descripción cortada a dos renglones y la fila de filtros que sigue fuera de la pantalla, porque se desliza.

## 1-camino (los de audio, 1 o más)

- **Acción:** mira Inicio, el recorrido y Preparación. Empieza lejos y va a cada punto, en orden, esperando que termine cada audio. Después del primero camina hacia el segundo, fuera de los radios. Al final vuelve ahí y acerca el mapa.
- **PASS:** cada pantalla muestra los datos esperados. Lejos no suena nada y el próximo es el primer punto. Cada punto suena solo al llegar, y al terminar se anuncia el siguiente. En `entre-puntos` no suena nada y la persona está camino al segundo; en un recorrido largo la puede tapar un marcador. En `cerca-en-el-mapa` se ve a la persona, y los puntos pueden quedar fuera de cuadro. Al final, ya pasó por todos.
- **FAIL:** algo suena lejos o con una sola lectura; suena otro punto, o el mismo dos veces; la persona no está en el mapa o está en otro lado; hay que tocar algo para que suene.

## 2-gps-negado (1 con audio)

- **Acción:** empieza sin dar permiso de ubicación y toca `Escuchar` en el primer punto.
- **PASS:** avisa que no hay permiso y que se puede escuchar a mano. El punto suena al tocarlo.
- **FAIL:** no avisa, se queda buscando la ubicación, muestra una posición en el mapa, algo suena solo, o a mano no suena.

## 3-play-bloqueado (1 con audio)

- **Acción:** el navegador rechaza el audio que no nace de un toque (`play-refused`). Llega al primer punto y toca `Tocá para escuchar`.
- **PASS:** aparece el botón y el punto no figura como sonando ni escuchado. Al tocarlo, suena y en su lugar queda `Pausar`.
- **FAIL:** la pantalla dice que suena cuando no suena, no hay botón, o hay que tocarlo dos veces.

## 4-otro-sonando (2 con audio; la parte del tercero, 3)

- **Acción:** llega al segundo con el primero sonando y se queda. Después llega al tercero con el segundo sonando y se va antes de que termine.
- **PASS:** el primero sigue hasta su final, el segundo figura pendiente y suena después. El tercero no suena y queda disponible en la lista.
- **FAIL:** un audio se corta o se superpone, el segundo se pierde, o el tercero suena con la persona lejos.

## 5-pausa (2 con audio)

- **Acción:** pausa el primero, llega al segundo en pausa y toca `Seguir`.
- **PASS:** el audio se detiene y se avisa que nada arranca solo. En pausa no suena nada y el segundo queda pendiente. `Seguir` retoma el primero donde estaba (`time` en el registro) y después suena el segundo.
- **FAIL:** algo suena en pausa, el primero empieza de cero o se pierde, o el segundo no suena.

## 6-recarga (2 con audio)

- **Acción:** recarga con el primero sonando, toca `Continuar`, sigue en el primero y llega al segundo.
- **PASS:** dice cuántos puntos escuchó y ofrece continuar o empezar de nuevo. El primero figura escuchado y no vuelve a sonar solo. El segundo suena.
- **FAIL:** se pierde el progreso, algo suena antes de `Continuar`, el primero se repite solo, o el segundo no suena.

## 7-sin-conexion (2 con audio)

- **Acción:** descarga el recorrido, llega al primero, se queda sin conexión, recarga, toca `Continuar` y llega al segundo.
- **PASS:** confirma la descarga. Sin conexión abre, se ve igual que con conexión, conserva el progreso y el segundo suena.
- **FAIL:** no abre, faltan estilos, letras o el mapa entero (no solo su fondo), se pierde el progreso, o el segundo no suena.

## 8-salteados (3 con audio)

- **Acción:** va del primero al tercero y después vuelve al segundo.
- **PASS:** el tercero suena sin pedir el segundo, que no figura escuchado. Al volver, el segundo suena.
- **FAIL:** el tercero no suena, el segundo se da por escuchado, o al volver no suena.

## 9-inverso (2 con audio)

- **Acción:** camina todos los puntos del último al primero.
- **PASS:** cada uno suena una vez, al llegar. Al final, ya pasó por todos.
- **FAIL:** suena un punto al que no llegó, uno se repite, o la app da por escuchado o terminado algo que falta.
