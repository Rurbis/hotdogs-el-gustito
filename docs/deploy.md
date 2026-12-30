# Publicar el sitio con Cloudflare Workers Builds

Cada push a `main` se publica solo en `https://gustito-web.<tu-subdominio>.workers.dev`. Las demás ramas generan una URL de vista previa propia.

Esto se configura **una sola vez** desde el panel de Cloudflare. No hace falta crear tokens: Cloudflare los genera.

> ✅ **Ya está configurado** (2026-12-07): Worker `gustito-web`, conectado a `Rurbis/hotdogs-el-gustito`, publicado en <https://gustito-web.rurbis.workers.dev>. Los pasos quedan como referencia para el panel (`gustito-admin`) o para rehacerlo.

> Fuente: [Workers Builds](https://developers.cloudflare.com/workers/ci-cd/builds/) y [configuración](https://developers.cloudflare.com/workers/ci-cd/builds/configuration/) (revisado el 2026-12-07).

## Pasos (sitio público `gustito-web`)

1. Entra a [dash.cloudflare.com](https://dash.cloudflare.com) con tu cuenta y ve a **Workers & Pages**.
2. Si es la primera vez, Cloudflare te pide un **subdominio de workers.dev** para tu cuenta. Elige uno corto (por ejemplo, `elgustito`). Va a formar parte del link que compartes.
3. Selecciona **Create application** → **GitHub**.
4. Autoriza la app de Cloudflare en GitHub. Lo más seguro es elegir **Only select repositories** y marcar solo `hotdogs-el-gustito`.
5. Escoge el repo `Rurbis/hotdogs-el-gustito` y llena la configuración **exactamente así**:

   | Campo | Valor |
   |---|---|
   | Project name / Worker name | `gustito-web` *(debe ser igual al `name` de `apps/web/wrangler.jsonc`, o falla)* |
   | Production branch | `main` |
   | Root directory (Path) | `apps/web` |
   | Build command | `cd ../.. && npm ci && cd apps/web && npm run build` |
   | Deploy command | `npx wrangler deploy` *(el que viene por defecto)* |
   | Build variables | `SKIP_DEPENDENCY_INSTALL` = `1` |

   *Por qué ese build command:* el proyecto es un monorepo y el `package-lock.json` está en la raíz. Con `SKIP_DEPENDENCY_INSTALL` evitamos que Cloudflare instale en la carpeta equivocada: el comando instala desde la raíz con `npm ci` y luego compila el sitio.

6. **Save and Deploy.** El primer build tarda unos 2 minutos.
7. En **Settings → Build → Branch control**, activa **Enable Preview Builds** para que las ramas tengan su propia URL de vista previa.

> La CI de GitHub ([`ci.yml`](../.github/workflows/ci.yml)) corre en cada push, pero **no detiene la publicación**: Cloudflare publica `main` aunque algo falle. Si la CI sale en rojo, corrige y vuelve a subir.

## Cómo saber que quedó

- El link `https://gustito-web.<tu-subdominio>.workers.dev` abre la página "¡Date un Gustito!".
- La respuesta trae `X-Robots-Tag: noindex`, así que Google no la indexa todavía.
- Al hacer push a `main`, en **Deployments** aparece un build nuevo y la página se actualiza.

## Abrir el sitio a los buscadores (T25)

Dos variables de `apps/web/wrangler.jsonc` lo controlan todo:

| Variable | Hoy | Al lanzar |
|---|---|---|
| `INDEXAR` | `"no"`: todas las páginas llevan `noindex` | `"si"` |
| `SITIO_URL` | `https://gustito-web.rurbis.workers.dev` | El dominio propio, si lo hay. También se cambia en `apps/admin/wrangler.jsonc` |

- Con `INDEXAR` en `"si"`, **solo la dirección de `SITIO_URL` se indexa**. Las vistas previas por rama, y el `workers.dev` cuando haya dominio propio, siguen con `noindex`.
- `robots.txt` nunca bloquea nada: si lo hiciera, Google no podría entrar a leer el `noindex`. La línea del sitemap aparece sola al abrir el sitio.
- Lighthouse marca menos en SEO mientras el sitio esté cerrado: es por el `noindex`. Para medirlo como quedará, después de compilar:

  ```bash
  cd apps/web
  npx wrangler dev -c dist/server/wrangler.json --port 4330 --persist-to .wrangler/state --var INDEXAR:si --var SITIO_URL:http://localhost:4330
  npx lighthouse http://localhost:4330 --only-categories=seo
  ```

### Pasos, cuando el dueño dé el visto bueno

1. **Abrir:** `INDEXAR` a `"si"` en `apps/web/wrangler.jsonc`, commit y push. En unos 2 minutos está publicado.
2. **Comprobar:** `curl -sI https://gustito-web.rurbis.workers.dev/` ya no trae `X-Robots-Tag`, y `/robots.txt` trae la línea del sitemap.
3. **Search Console** (con la cuenta de Google de quien cuide el sitio): agrega una propiedad del tipo **Prefijo de la URL** con la dirección de `SITIO_URL` y verifica con la opción **Etiqueta HTML**. La etiqueta que da Google va en el `<head>` de `apps/web/src/layouts/Base.astro`. Ya verificada, manda `sitemap.xml` en **Sitemaps** y pide la indexación de `/` y `/eventos` en **Inspección de URLs**. Google puede tardar días en mostrarla.
4. **Ficha de Google Maps:** la edita quien la administra (el dueño), poniendo la dirección del sitio en el campo del sitio web.

### Si algo sale mal

- **La página falla después de un cambio:** `npx wrangler rollback --name gustito-web` regresa a la versión anterior. Luego se corrige en `main`, porque el siguiente push vuelve a publicar lo que haya ahí. Las fallas se ven en **Workers & Pages → `gustito-web` → Observability**.
- **No debía salir en Google todavía:** `INDEXAR` de regreso a `"no"`. Lo que Google ya haya registrado tarda en quitarse; para apurarlo está **Retiradas** en Search Console.

### Si después hay dominio propio

`hotdogselgustito.com` aparecía libre el 2026-12-29 (un .com cuesta alrededor de 11 dólares al año). Al conectarlo se cambia `SITIO_URL` en los dos Workers: la dirección de `workers.dev` pasa sola a `noindex` y Google registra la nueva desde cero, así que hay que repetir los pasos 3 y 4.

## Límites del plan gratis (2026-12-07)

| Qué | Gratis |
|---|---|
| Minutos de build | 3,000 al mes (cada build tarda ~2 min) |
| Builds a la vez | 1 (los demás esperan en fila) |
| Vistas previas por Worker | 100 |

## Panel del dueño (`gustito-admin`)

El panel vive en <https://gustito-admin.rurbis.workers.dev>.

- **Publicado y protegido con Cloudflare Access** desde el 2026-12-09. Para entrar se pide un código por correo, y solo pueden pedirlo los correos de la política "Panel El Gustito - correos".
- **Se publica desde la terminal** con `npm run deploy -w apps/admin`. Sin los secretos `ACCESS_TEAM_DOMAIN` y `ACCESS_AUD` responde 403 a todo: así lo exige el código, no es un ajuste del dashboard.
- **Cómo se activó y cómo agregar a alguien:** [`docs/acceso-panel.md`](acceso-panel.md).

### Publicación automática (después de activar Access)

Cuando Access ya proteja el panel, conéctalo a Workers Builds igual que el sitio. Ve a **Workers & Pages → `gustito-admin` → Settings → Build → Connect** y llena:

| Campo | Valor |
|---|---|
| Repositorio | `Rurbis/hotdogs-el-gustito` |
| Production branch | `main` |
| Root directory (Path) | `apps/admin` |
| Build command | `cd ../.. && npm ci && cd apps/admin && npm run build` |
| Deploy command | `npx wrangler deploy` |
| Build variables | `SKIP_DEPENDENCY_INSTALL` = `1` |

**No actives los Preview Builds** del panel. Su `wrangler.jsonc` ya apaga las URLs de vista previa (`preview_urls: false`), para que la única puerta sea la que protege Access.
