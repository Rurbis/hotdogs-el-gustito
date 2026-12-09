# Activar el acceso al panel (Cloudflare Access)

> ✅ **Activado el 2026-12-09.** El panel <https://gustito-admin.rurbis.workers.dev> pide un código por correo. Así quedó:
> - Zero Trust en plan Free ($0).
> - Inicio de sesión con One-time PIN.
> - La política reutilizable **"Panel El Gustito - correos"** se aplicó a todo el tráfico del Worker (pestaña **Access** del Worker).
> - Los dos datos de Access están guardados como secretos.
>
> Los pasos de abajo sirven para rehacerlo o para revisar algo.

Al final, para entrar al panel, Cloudflare pide tu correo, te manda un código y con ese código entras. Sin contraseñas. Por qué se hizo así: [ADR 0002](decisions/0002-access.md).

> Fuente: [Access en Workers](https://developers.cloudflare.com/workers/configuration/cloudflare-access/) y [validar el JWT](https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/authorization-cookie/validating-json/) (revisado el 2026-12-08). Los nombres de los botones pueden cambiar un poco en el dashboard.

## 1. Crear la organización de Zero Trust (solo la primera vez)

1. En [dash.cloudflare.com](https://dash.cloudflare.com) entra a **Zero Trust**.
2. Escoge un **nombre de equipo** (por ejemplo, `elgustito`). Va a formar la dirección `https://elgustito.cloudflareaccess.com`, donde se pide el código.
3. Escoge el plan **Free** (hasta 50 usuarios, $0).

> ⚠️ **Cloudflare pide una tarjeta aunque el plan sea gratis.** Dice que no cobra nada en el plan Free. La decisión es tuya. Si prefieres no ponerla, el panel se queda cerrado y no pasa nada más.

## 2. Activar el código por correo

1. En **Zero Trust → Integrations → Identity providers**, elige **Add new identity provider**.
2. Selecciona **One-time PIN** y guarda.

Así cualquiera de la lista entra con un código que le llega al correo, sin crear cuenta en Cloudflare.

## 3. Proteger el Worker del panel

1. **Crea la lista de correos.** Ve a **Zero Trust → Access controls → Policies → Add a policy**:
   - En **Include**, elige **Emails** y escribe los correos que pueden entrar.
   - Ponle de nombre `Panel El Gustito - correos`, deja **Action: Allow** y guárdala.
   - ❌ **No uses "Email domain" con `gmail.com`**: dejaría entrar a cualquiera que tenga Gmail.
2. **Aplícala al panel.** Ve a **Workers & Pages → `gustito-admin` → pestaña Access → Protect this Worker behind Access**:
   - **Scope:** All traffic.
   - **Authentication policy:** `Panel El Gustito - correos`.
   - **Apply Access.**
3. *(Opcional)* En la misma ventana, cambia **Session duration** de 24 horas a 1 semana. Así el dueño no tiene que pedir un código cada día.

## 4. Copiar los dos datos que el panel necesita

El panel revisa por su cuenta que cada visita venga de Access. Para eso necesita dos datos, que **no son contraseñas** (no dan acceso por sí solos):

| Dato | Dónde está |
|---|---|
| `ACCESS_TEAM_DOMAIN` | **Zero Trust → Settings → Team name and domain**. Es la dirección completa: `https://<tu-equipo>.cloudflareaccess.com` |
| `ACCESS_AUD` | **Workers & Pages → `gustito-admin` → pestaña Access → Application values → AUD tag**. Es una cadena larga de letras y números. |

## 5. Guardarlos en el Worker

Tienes dos opciones:

- **Pásamelos en el chat** y yo los guardo con `wrangler secret put`.
- **Guárdalos tú:**
  1. Ve a **Workers & Pages → `gustito-admin` → Settings → Variables and Secrets → Add**.
  2. Agrega `ACCESS_TEAM_DOMAIN` y `ACCESS_AUD`. En los dos, el tipo debe ser **Secret**: si los pones como texto, se borran en la siguiente publicación.
  3. Guarda con **Deploy**.

## 6. Probar

1. Abre una **ventana de incógnito** en <https://gustito-admin.rurbis.workers.dev>.
2. Cloudflare te pide tu correo. Escríbelo y abre el código que te llega.
3. Al poner el código, ves "¿Qué cambiamos hoy?" y "Entraste como" con tu correo.
4. Haz otra prueba con un correo que **no** esté en la lista: Cloudflare no lo deja pasar.

Si en el paso 3 sale "El panel está cerrado…", el panel no tiene los dos datos del paso 5 o están mal copiados.

## Agregar o quitar a alguien

Ve a **Zero Trust → Access controls → Policies → `Panel El Gustito - correos`** y edita la lista de correos. El cambio aplica al momento.
