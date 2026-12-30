# ADR 0005 · Las fotos se achican en el celular del dueño, viven en R2 y nunca entran al repo

- **Estado:** aceptada
- **Fecha:** 2026-12-07 (escrita el 2026-12-29)

## Contexto

Una foto de celular pesa de 5 a 25 MB. Quien visita la página casi siempre lo hace con datos, y el dueño no va a editar imágenes antes de subirlas. El plan gratis de Workers da 10 ms de CPU por petición, que no alcanzan para procesar una foto. Y el repositorio es público, pero las fotos son del negocio.

## Decisión

1. **El navegador del panel achica la foto antes de subirla** ([`comprimir.ts`](../../apps/admin/src/lib/comprimir.ts)). El tamaño grande cabe en 1080 × 1350 y se busca que pese 250 KB como mucho. Salen también copias de 360, 540 y 720 px de ancho.
2. **WebP si el navegador sabe hacerlo.** Safari no, y ahí se usa JPEG, o PNG si la imagen tiene transparencia.
3. **Al redibujarla se le quitan los metadatos**, con la ubicación del GPS incluida.
4. **El servidor no le cree al navegador:** lee el principio de cada archivo ([`imagen.ts`](../../apps/admin/src/lib/imagen.ts)) para confirmar el tipo y las medidas.
5. **Se guardan en R2 con un nombre nuevo cada vez** y el sitio las sirve en `/media/<clave>@<ancho>` ([`serve-media.ts`](../../packages/shared/src/serve-media.ts)).
6. **Al repo solo entran dibujos.** El seed usa las fotos reales si existe la carpeta `design/_ref/` (ignorada por git). Si no, dibuja hot dogs con los colores de la marca ([`demo.ts`](../../db/seed/demo.ts)). Por eso las capturas del README traen dibujos.

## Alternativas

- **Cloudflare Images:** agrega un servicio más para algo que el navegador ya hace gratis.
- **Achicarlas en el Worker:** no cabe en 10 ms de CPU.
- **Subir la foto original y servirla así:** una sola foto pesaría más que el resto de la página.

## Consecuencias

- ✅ Subir una foto gasta pocos datos del dueño y nada de CPU del servidor.
- ✅ Cualquiera puede clonar el repo y ver el sitio completo, sin fotos ajenas.
- ⚠️ La calidad depende del navegador: la misma foto pesa más subida desde un iPhone.
- ⚠️ No se guarda la original. Si algún día hacen falta fotos más grandes, hay que volver a subirlas.
