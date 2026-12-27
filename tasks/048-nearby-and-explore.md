---
id: "048"
title: Recorridos cerca tuyo y para explorar
status: doing
depends_on: ["037"]
---

## Contexto

Va a haber recorridos fuera de Ushuaia: Puerto Natales y las islas Gili. Julián quiere que el inicio separe los que están cerca de los que se pueden explorar en otros lugares, con un radio de 100 a 150 km.

Hoy el inicio se llama "Ushuaia a pie", numera los recorridos en una sola lista y muestra todos los comienzos en un mapa.

## Criterios de aceptación

- Cada recorrido declara su ciudad y su país en `tour.json`, y la validación los exige.
- Sin permiso de ubicación, el inicio muestra todos los recorridos agrupados por ciudad. Es también lo que entrega el servidor.
- La ubicación se pide solo al tocar un botón, con una frase que explica para qué. Si se niega o falla, queda la lista por ciudad con un aviso.
- Con ubicación aparecen "Cerca tuyo", hasta 150 km del primer punto y ordenados por distancia, y "Explorar", con el resto.
- Si no hay ninguno cerca, lo dice y muestra "Explorar".
- La posición no sale del teléfono ni se guarda.
- El mapa del inicio se entiende con recorridos en dos continentes.
- El título y los metadatos de la app dejan de hablar solo de Ushuaia.
- El cálculo vive fuera de React y usa `lib/geo/`.
- El diseño queda actualizado: otras ciudades ya no están fuera de alcance. Los idiomas, sí.

## Cómo verificar

- Pruebas del agrupado: cerca, lejos, justo en el límite, sin posición y sin recorridos.
- Playwright con la ubicación simulada en Ushuaia, en Puerto Natales y con el permiso negado. Usa recorridos de prueba.

## Notas

Sumar ciudad y país a `tour.json` no puede vencer la aprobación de "Barcos y naufragios": comprobar qué cubre el hash. Los textos nuevos del inicio los confirma Julián.

## Evidencia
