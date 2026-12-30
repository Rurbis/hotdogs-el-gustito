# ADR 0004 · El sitio lee D1 en cada visita, sin caché de la página

- **Estado:** aceptada
- **Fecha:** 2026-12-07 (escrita el 2026-12-29)

## Contexto

El dueño cambia un precio o pone "Hoy no abrimos" desde su celular y espera verlo en la página de inmediato. Además, el sitio arrancó con datos provisionales que él mismo tiene que corregir (SPEC D11), así que casi todo lo que se lee en la página puede cambiar en cualquier momento.

## Decisión

- **El sitio se renderiza en el servidor (SSR) en cada visita** y lee todo de D1.
- **Un solo viaje a la base:** [`getSiteContent`](../../packages/shared/src/content.ts) manda sus 11 consultas en un `batch`.
- **El sitio solo lee.** El único que escribe es el panel, que es otro Worker ([ADR 0002](0002-access.md)).
- **Los datos se validan al escribir**, con los esquemas Zod de [`schema.ts`](../../packages/shared/src/schema.ts). Los usan el panel y el seed, y las restricciones de la base repiten lo principal.

## Alternativas

- **Sitio estático que se recompila al guardar.** Cada cambio tardaría cerca de un minuto en verse y el panel necesitaría permiso para lanzar compilaciones.
- **Guardar el HTML en caché y borrarlo al guardar.** Es más rápido, pero agrega algo que puede fallar en silencio: el dueño guarda, la página no cambia y él cree que no funcionó. Además, "Abierto ahora" depende de la hora.

## Consecuencias

- ✅ Lo que se guarda sale en la siguiente recarga. La prueba "cambiar un precio y verlo en la página" lo revisa en cada cambio.
- ✅ No hay caché que borrar ni compilaciones que esperar.
- ⚠️ **Si D1 no responde, la página da error:** no hay una copia guardada que mostrar.
- ⚠️ Cada visita gasta lecturas de D1 y CPU del Worker. Los límites gratis y qué hacer si se acercan están en el [ADR 0001](0001-cloudflare.md).
