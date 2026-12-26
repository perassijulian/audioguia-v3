---
id: "012"
title: Uso sin conexión
status: proposed
depends_on: ["010"]
---

## Contexto

Fase 2. Un turista puede no tener datos. Una vez preparado el recorrido, la app, sus datos y los audios funcionan sin conexión, incluso si se recarga la página. Solo el mapa de fondo puede faltar. Requiere un service worker.

Se detalla al empezar la fase. Primera decisión: `@serwist/turbopack` (9.6.0, sirve el worker desde un route handler) o un service worker escrito a mano. La guía de PWA de Next.js no trae caché offline propia.

## Criterios de aceptación

- Preparación descarga los audios del recorrido y muestra el avance.
- Descarga incompleta: se puede reintentar o empezar igual con streaming.
- Después de preparar, con el dispositivo sin conexión, recargar la página en vivo abre y reproduce todos los audios.
- Las teselas no se guardan en masa. Sin conexión el mapa puede faltar y la lista funciona.
- Publicar una versión nueva no deja a nadie con una app vieja rota: el worker se actualiza.
- Los audios se guardan por nombre con hash, así un audio regenerado no sirve el viejo.

## Cómo verificar

- En Chrome: preparar, activar "Offline" en DevTools, recargar, reproducir los 3 puntos de `dev-test`.
- En un teléfono: preparar, modo avión, recargar.
- Cortar la red durante la descarga y usar `Reintentar`.

## Evidencia

