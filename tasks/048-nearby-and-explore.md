---
id: "048"
title: Recorridos cerca tuyo y para explorar
status: review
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

2026-12-27.

**Test en rojo**, antes de escribir el código:

```
FAIL  lib/browser/geolocation.test.ts > readPosition > maps the errors
TypeError: readPosition is not a function
FAIL  lib/content/validate.test.ts > malformed content > needs the city
     Tests  5 failed | 57 passed (62)
```

**CI sobre `bea22e4`:** 1.170 pruebas unitarias y 48 de Playwright, en Chromium y WebKit, todas pasan. Incluye `e2e/home.spec.ts` con la ubicación en Ushuaia, en Puerto Natales, lejos de todo, con el permiso negado y con doble toque.

**Aprobaciones de "Barcos y naufragios":** siguen vigentes. El hash cubre título, descripción y datos, no ciudad ni país.

**Preview:** visto en Chrome de escritorio, con la ubicación simulada en Ushuaia. Los grupos, el mapa y sus números coinciden.

**Revisión adversarial:** dos rondas. En la primera, tres hallazgos corregidos: un error de tipos en una prueba, una respuesta de GPS que se perdía con doble toque y la prueba que faltaba. Dos descartados: que el mapa vuelva a la ciudad del primer recorrido al ubicarte, porque lo pide el diseño, y las ciudades con el mismo nombre en un mismo país, porque hoy no hay ninguna. La segunda, sin hallazgos que frenen.

**Agregado:** `dev-test-natales`, un borrador de un punto para probar con dos ciudades. No llega a producción.

**Sin verificar o por confirmar:**

- Julián confirma el título "Historias a pie" y los textos nuevos.
- Falta verlo en un teléfono.
- Si un navegador no contesta nada al cerrar el pedido de permiso, queda "Buscando tu ubicación..." hasta recargar. La lista por ciudad sigue usable.
- La posición no se envía, pero el mapa pide el fondo de la ciudad que muestra, y ese servicio podría deducir la zona.
