# ADR 0003 · El video se convierte en el navegador y pasa directo a R2

- **Estado:** aceptada
- **Fecha:** 2026-12-28

## Contexto

El dueño quiere subir videos cortos desde el celular y que salgan en el carrusel del inicio, en bucle y sin sonido. Hay tres problemas:

- **El formato.** Los iPhone graban por defecto en HEVC, que no se ve en todos los celulares y compus.
- **El peso.** Un minuto de cámara son decenas o cientos de MB. Eso no lo puede bajar quien visita la página con datos.
- **El costo.** Todo tiene que ser gratis (SPEC D4), y el plan gratis de Workers da 10 ms de CPU y 128 MB de memoria ([límites](https://developers.cloudflare.com/workers/platform/limits/)). Ahí no se puede convertir video, y juntar uno de 50 MB en memoria es arriesgado.

## Decisión

1. **Se convierte en el navegador del panel** ([`convertir-video.ts`](../../apps/admin/src/lib/convertir-video.ts)) con [Mediabunny](https://mediabunny.dev) sobre WebCodecs, lo que el navegador ya trae para leer y hacer video.
   - Queda en MP4 con H.264, 720p y 30 cuadros como mucho, y hasta 2 Mbps según su tamaño. Sin sonido, sin metadatos (la ubicación del GPS va ahí), ya girado y con los datos al principio.
   - Si ya viene así de ligero, solo se le quitan el sonido y los metadatos.
   - La librería se carga hasta que se escoge un video: son 109 KB comprimidos, solo en el panel.
2. **Una sola petición, sin juntarla en memoria** ([`leerSubidaDeVideo`](../../apps/admin/src/lib/api.ts)). El cuerpo trae un formulario chico (lo escrito y la miniatura) y, pegado, el video. El Worker lee el formulario y pasa el resto directo a R2 con `FixedLengthStream`.
3. **El servidor no le cree al navegador.** Ya guardado, lee el principio del archivo ([`mp4.ts`](../../apps/admin/src/lib/mp4.ts)) y revisa que sea MP4 con H.264, sus medidas y su duración. Si no pasa, lo borra.
4. **La miniatura es una foto más:** mismo proceso y mismos tamaños. En la página se ve primero ella, y el video se enciende encima solo cuando está en pantalla ([`carousel-videos.ts`](../../apps/web/src/scripts/carousel-videos.ts)).
5. **`/media/*` acepta Range** ([`serve-media.ts`](../../packages/shared/src/serve-media.ts)), porque Safari pide los videos por pedazos.

## Por qué así

- **Mediabunny y no ffmpeg.wasm.** Usa el convertidor del propio aparato en vez de cargar uno completo en WebAssembly. No tiene dependencias en ejecución y su licencia (MPL-2.0) permite usarla en cualquier proyecto. Pide decir de dónde sale su código: está en [`licencias.txt`](../../apps/admin/public/licencias.txt), que se publica con el panel.
- **Una petición y no dos** (primero el archivo y luego sus datos). Con dos, si se va la señal en medio queda en R2 un video que el panel no ve y que ocupa espacio. Con una, o queda todo o no queda nada.
- **No se usó Cloudflare Stream:** es de paga.

## Lo que no cubre

- **Navegadores sin WebCodecs** (según [caniuse](https://caniuse.com/webcodecs), Firefox en Android; Safari de iPhone solo en parte antes de iOS 26). Ahí se acepta un MP4 que ya venga en H.264 y para lo demás se explica qué hacer.
- **Probado en Chrome de escritorio**, con videos sintéticos en los formatos de iPhone, Android y WhatsApp. Falta con celulares de verdad.
