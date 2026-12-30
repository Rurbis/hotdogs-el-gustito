# ADR 0006 · El movimiento se hace con CSS y Web Animations, sin librerías

- **Estado:** aceptada (cambia la decisión D2 del SPEC, que pedía GSAP y Lenis)
- **Fecha:** 2026-12-07 (escrita el 2026-12-29)

## Contexto

El sitio se mueve mucho: loader, tira de fotos, abanico, contadores, elementos que aparecen al bajar. El SPEC pedía GSAP y Lenis. Al llegar al prototipo aprobado (`design/v2`), todo ese movimiento ya funcionaba solo con lo que trae el navegador.

## Decisión

- **CSS** para lo que se repite o responde al dedo, y **Web Animations API** para lo que se calcula en el momento, como los precios que cuentan o el salto del sello.
- **El scroll es el del navegador.** Nada lo intercepta ni lo suaviza.
- **Con "reducir movimiento" activado, nada se mueve solo.** La tira de fotos se recorre con el dedo o con el teclado.
- **Hay un botón de pausa** para lo que corre sin parar.

## Alternativas

- **GSAP:** útil para secuencias largas atadas al scroll, que aquí no hay.
- **Lenis:** cambia el scroll nativo, que en el celular ya es bueno.

## Consecuencias

- ✅ Todo el JavaScript que carga el inicio pesa 31 KB, unos 13 KB comprimido, contando menú, pedido y cotizador (medido el 2026-12-29).
- ✅ Rendimiento de Lighthouse en celular: 99 o más en las dos páginas (2026-12-29, sitio compilado en local).
- ⚠️ El abanico de fotos hace sus propias cuentas de posición y giro: son unas 170 líneas que hay que mantener.
