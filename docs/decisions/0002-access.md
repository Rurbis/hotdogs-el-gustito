# ADR 0002 · El panel se protege con Cloudflare Access y, además, verifica el JWT en cada petición

- **Estado:** aceptada
- **Fecha:** 2026-12-08

## Contexto

El panel (`apps/admin`) es lo único que escribe en D1 y R2: menú, precios, fotos, horario y avisos. Si alguien ajeno entra, puede cambiar la página del negocio. El dueño lo usa desde el celular y no debe tener que recordar contraseñas. Todo tiene que costar $0 (SPEC D4).

## Decisión

1. **Worker aparte:** `gustito-admin`, en `gustito-admin.rurbis.workers.dev`. Es el único con permiso de escritura. Se publica sin URLs de vista previa (`preview_urls: false`), así que la única puerta es la que protege Access.
2. **Cloudflare Access en la URL de workers.dev:**
   - Cloudflare manda un código al correo (*One-time PIN*) y pide ese código antes de abrir el panel.
   - La política lista **correos exactos**: el del usuario y el del dueño. No se usa la regla de "dominio de correo", porque con `gmail.com` entraría cualquiera.
   - La guía para activarlo está en [`docs/acceso-panel.md`](../acceso-panel.md).
3. **Defensa en el código** ([`apps/admin/src/middleware.ts`](../../apps/admin/src/middleware.ts) y [`src/lib/acceso.ts`](../../apps/admin/src/lib/acceso.ts)). Toda petición que llega al Worker pasa por estas reglas, en orden:
   - **Sin configuración, cerrado:** si faltan los secretos `ACCESS_TEAM_DOMAIN` o `ACCESS_AUD`, o tienen otra forma, responde **403 a todo**.
   - **JWT obligatorio:** se verifica el JWT de la cabecera `Cf-Access-Jwt-Assertion` con `jose`. Se revisan la firma (RS256, con las llaves que publica el equipo en `/cdn-cgi/access/certs`), el emisor, la audiencia (AUD), la vigencia (30 s de tolerancia) y que traiga `sub` y `email`. Si no pasa: **401** en la API y **403** en las páginas.
   - **Escrituras solo desde el panel:** POST, PUT, PATCH y DELETE exigen que la cabecera `Origin` sea la del panel. Si no lo es: **403**.
   - **Cabeceras de panel privado** en todas las respuestas: `no-store`, `noindex`, `frame-ancestors 'none'`, `nosniff` y `same-origin`.
4. **Atajo solo para desarrollo:**
   - `ACCESS_BYPASS=local` en `apps/admin/.dev.vars` (que no va al repo) deja entrar como `desarrollo@local`.
   - Solo funciona con `import.meta.env.DEV`. Al compilar, ese valor es `false` y el bloque **se elimina del Worker**. La prueba de integración revisa ambas cosas: el bundle no trae `ACCESS_BYPASS` y el Worker compilado responde 401 aunque la variable esté puesta.
5. **Secretos, no variables:**
   - `ACCESS_TEAM_DOMAIN` y `ACCESS_AUD` se guardan como **secretos del Worker**. No van en el repo, que es público, y no se borran en cada `wrangler deploy`, a diferencia de las variables puestas en el dashboard.
   - Ninguno de los dos da acceso por sí solo: identifican al equipo y a la aplicación.

## Por qué así

- **`jose` y no `ctx.access`.** Cloudflare ya ofrece `ctx.access` para leer la identidad sin verificar el JWT. Pero los Workers con *Static Assets* no lo reciben, y el adaptador de Astro siempre agrega assets (CSS, JS y fuentes). Por eso se sigue la verificación manual que recomienda la misma documentación. El bloque `access.dev` de Wrangler tampoco sirve, por la misma razón.
- **Dos capas.** Access por sí solo ya bloquea, pero se puede apagar por error en el dashboard. Si eso pasa, el Worker sigue cerrado: Cloudflare pide validar el JWT "para asegurar la aplicación por completo".
- **Una sola revisión de `Origin`.** Se apagó `security.checkOrigin` de Astro, que solo revisa formularios. El middleware revisa todas las escrituras con cualquier tipo de contenido y responde con el mismo formato que el resto de la API.
- **Sin contraseñas propias.** No hay tabla de usuarios, hashes ni recuperación de cuenta que mantener. Para agregar o quitar a alguien basta con editar la lista de correos en Access.

## Pruebas

- **Unitarias** ([`acceso.test.ts`](../../apps/admin/src/lib/acceso.test.ts), 27 casos):
  - La configuración se lee bien y queda cerrada si falta algo o tiene otra forma.
  - Un token válido entra.
  - Se rechazan: la falta de token, basura, otra llave, otra AUD, otro emisor, un token vencido, uno sin correo y uno sin firma (`alg: none`).
  - `Origin` se revisa en cada método.
  - Las cabeceras se ponen bien, también en redirecciones con cabeceras inmutables.
- **Integración** ([`test/acceso.test.ts`](../../apps/admin/test/acceso.test.ts), 11 casos):
  - Corre el **Worker compilado** en Miniflare con `unstable_startWorker`. Access se simula con un par de llaves propio, servido por `outboundService`.
  - Sin JWT, la API responde **401** (criterio de aceptación de la T11) y las páginas y las fotos responden 403.
  - Con un JWT válido abre el panel y `/api/yo` dice quién entró.
  - Rechaza escrituras desde otro origen y responde 403 si Access no está configurado.
  - El bundle no trae el atajo.

`npm test -w apps/admin` compila el panel y corre las dos.

## Consecuencias

- ✅ Sin contraseñas, $0 y con el código por correo que pide el SPEC. El panel no se abre aunque Access falle o se apague.
- ⚠️ **Zero Trust pide tarjeta aunque el plan sea gratis.** Al crear la organización, Cloudflare pide un método de pago incluso en el plan Free (hasta 50 usuarios, sin cobro). Esa decisión es del usuario. Mientras no lo active, el panel está publicado pero responde 403 a todo.
- ⚠️ **Los assets compilados no pasan por el middleware** (CSS, JS y fuentes en `/_astro/`). Con Access encendido también quedan protegidos. Sin Access serían públicos, pero no traen datos: es el mismo código que ya está en el repo público.
- ⚠️ **El build copia `apps/admin/.dev.vars` a `dist/server/`.** Lo hace el plugin de Vite de Cloudflare. `wrangler deploy` no sube ese archivo, y aunque lo hiciera, el atajo ya no existe en el código compilado.
- ⚠️ **La sesión de Access dura 24 horas por defecto.** Al dueño le va a pedir el código una vez al día. Se puede alargar en la aplicación de Access (ver la guía).

## Fuentes (revisadas el 2026-12-08)

- [Cloudflare Access en Workers](https://developers.cloudflare.com/workers/configuration/cloudflare-access/), incluidas las limitaciones de `ctx.access` con Static Assets.
- [Validar el JWT de Access](https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/authorization-cookie/validating-json/).
- [Access en workers.dev con un clic](https://developers.cloudflare.com/changelog/post/2025-10-03-one-click-access-for-workers/) y [políticas reutilizables](https://developers.cloudflare.com/changelog/post/2025-12-03-reusable-access-policies/).
- [Crear la organización de Zero Trust](https://developers.cloudflare.com/cloudflare-one/setup/) y [código por correo (One-time PIN)](https://developers.cloudflare.com/cloudflare-one/integrations/identity-providers/one-time-pin/).
