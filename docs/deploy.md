# Publicar el sitio con Cloudflare Workers Builds

Cada push a `main` se publica solo en `https://gustito-web.<tu-subdominio>.workers.dev`. Las demás ramas generan una URL de vista previa propia.

Esto se configura **una sola vez** desde el panel de Cloudflare. No hace falta crear tokens: Cloudflare los genera.

> ✅ **Ya está configurado** (2026-12-07): Worker `gustito-web`, conectado a `Rurbis/hotdogs-el-gustito`, publicado en <https://gustito-web.portal-capacitacion-arca.workers.dev>. Los pasos quedan como referencia para el panel (`gustito-admin`) o para rehacerlo.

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

## Cómo saber que quedó

- El link `https://gustito-web.<tu-subdominio>.workers.dev` abre la página "¡Date un Gustito!".
- La respuesta trae `X-Robots-Tag: noindex`, así que Google no la indexa todavía.
- Al hacer push a `main`, en **Deployments** aparece un build nuevo y la página se actualiza.

## Límites del plan gratis (2026-12-07)

| Qué | Gratis |
|---|---|
| Minutos de build | 3,000 al mes (cada build tarda ~2 min) |
| Builds a la vez | 1 (los demás esperan en fila) |
| Vistas previas por Worker | 100 |

## Panel del dueño (`gustito-admin`), más adelante

El panel **no se conecta a Workers Builds hasta que Cloudflare Access lo proteja** (tarea T11). Se agregará aquí con sus propios pasos.
