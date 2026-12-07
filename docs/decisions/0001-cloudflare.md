# ADR 0001 · Todo en Cloudflare (Workers, D1, R2) con publicación desde GitHub

- **Estado:** aceptada
- **Fecha:** 2026-12-07

## Contexto

El sitio es un regalo para un negocio pequeño, así que debe costar **$0 al mes**. También tiene que actualizarse en cuanto el dueño guarda algo en el panel, y el usuario quiere ir publicando cada avance para compartirlo y dejar historial en GitHub.

## Decisión

- **Hosting:** Cloudflare Workers. El sitio público es Astro con el adaptador `@astrojs/cloudflare` y se renderiza en el servidor (SSR).
- **Datos:** D1. **Fotos y videos:** R2.
- **Publicación:** Workers Builds conectado a `Rurbis/hotdogs-el-gustito`.
  - Cada push a `main` se despliega en el Worker `gustito-web`.
  - Las demás ramas tienen su propia URL de vista previa.
  - La configuración está en [`docs/deploy.md`](../deploy.md).
- **Sin indexar hasta el lanzamiento:** `noindex` por meta y por cabecera `X-Robots-Tag`.

## Límites gratuitos (verificados en la documentación de Cloudflare el 2026-12-07)

| Servicio | Plan gratis | Qué significa aquí |
|---|---|---|
| Workers | 100,000 peticiones al día; **10 ms de CPU por petición** | Sobra para el tráfico de un carrito. El límite de CPU es lo que hay que cuidar: el render del inicio tiene que ser ligero. |
| D1 | 5 M filas leídas y 100 mil escritas al día; 5 GB en total; 10 bases | Cada visita lee el contenido en un solo lote (unas cuantas cientos de filas). Desde el 2026-09-01, si se pasa el límite las consultas fallan hasta la medianoche UTC. |
| R2 | 10 GB al mes; 1 M operaciones de escritura y 10 M de lectura al mes; salida gratis | Las fotos comprimidas pesan ~150 KB; caben decenas de miles. |
| Workers Builds | 3,000 minutos de build al mes; 1 build a la vez | Cada build tarda ~1 minuto. |

Fuentes: [precios de Workers](https://developers.cloudflare.com/workers/platform/pricing/), [precios de R2](https://developers.cloudflare.com/r2/pricing/), [límites de Workers Builds](https://developers.cloudflare.com/workers/ci-cd/builds/limits-and-pricing/).

## Consecuencias

- ✅ Costo $0, sin servidores que mantener, y lo que guarda el dueño se ve al instante.
- ✅ Cada commit en GitHub queda publicado: el historial y la página avanzan juntos.
- ⚠️ **10 ms de CPU por petición.** Se mide con *Observability* desde la T5. Si el render se acerca al límite, se guarda el HTML en caché o se prerenderizan partes.
- ⚠️ **La URL usa el subdominio de la cuenta, compartido por todos sus Workers.** El 2026-12-07 se cambió de `portal-capacitacion-arca.workers.dev` a `rurbis.workers.dev` para que no lleve el nombre de otro proyecto: ahora es <https://gustito-web.rurbis.workers.dev>. Volver a cambiarlo mueve las URLs de todos los proyectos de la cuenta y las viejas dejan de responder al momento. El nombre definitivo llega con el dominio propio (T25).
