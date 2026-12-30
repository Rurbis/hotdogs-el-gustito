# Spec: Hot Dog's El Gustito — sitio web + panel de administración

> Estado: **v1.1 — APROBADO** (2026-12-07). Fase actual: **plan de construcción** ([`tasks/plan.md`](tasks/plan.md)). La dirección visual ya está elegida: `design/v2`, documentada en [`DESIGN.md`](DESIGN.md).
> Última actualización: 2026-12-07.
> Este documento es la fuente de verdad del proyecto. Si una decisión cambia, se actualiza aquí primero.

---

## 1. Objetivo

Regalarle a Hot Dog's El Gustito (carrito de dogos sonorenses en Hermosillo, Sonora) una página web **llamativa, rápida y que no se vea genérica ni hecha con IA**, donde:

- Los clientes vean **qué venden, cuánto cuesta, dónde están y si están abiertos ahora**.
- Quien organiza una fiesta pueda **cotizar la renta del carrito para eventos** y mandar la solicitud por WhatsApp.
- El dueño pueda **actualizar fotos, videos, menú, precios, horarios y avisos desde su celular**, sin depender de nadie.

Objetivo secundario: que el proyecto sea una **pieza fuerte de portafolio en GitHub** (full-stack, edge, diseño y animación).

### Usuarios
| Usuario | Qué necesita |
|---|---|
| Cliente de paso (celular, de noche, con hambre) | Ver el menú, los precios, cuál sucursal le queda y si está abierta. Pedir por WhatsApp. |
| Organizador de evento | Ver paquetes, qué incluyen, cotizar y apartar fecha. |
| El dueño (admin) | Cambiar precios, subir fotos y videos y poner avisos ("hoy no abrimos") en menos de 2 minutos desde el cel. |
| Reclutador o cliente potencial tuyo | Ver el sitio en vivo, el código limpio y las decisiones técnicas en el README. |

---

## 2. Lo que encontramos (análisis 2026-12-07)

**Instagram [@hotdogselgustito_](https://www.instagram.com/hotdogselgustito_/)**: 31 publicaciones y 121 seguidores. Lema: *"El verdadero sabor de la felicidad comienza con un bocado"*. Tiene destacados 📍, Evento, MENÚ y MENÚ EVENTOS; los de MENÚ requieren sesión para verse.

- **Logo:** círculo vino/guinda, texto crema "HOT-DOG'S / EL GUSTITO" en arco, hot dog con mostaza y rayos naranjas. *Necesitamos el archivo original en alta calidad.*
- **Flyers:** fondo naranja intenso, rojo, negro y amarillo, con estilo de rotulación mexicana, íconos de fuego y stickers.
- **Carrito:** toldo rojo con orilla ondulada (festón), acero inoxidable, luces y salsas al frente. En una sucursal hay un mural de paisaje detrás.
- **Producto visto:** dogos sonorenses (tocino, chile güero, mostaza, catsup, guacamole, queso), papas con aderezos, barra de toppings para eventos.
- **Eventos:** "¡Tu evento necesita unos buenos dogos!", para cumpleaños, graduaciones, fiestas, reuniones y eventos. Se aparta fecha por WhatsApp.
- **Contacto:** WhatsApp **662 173 1333**. En un reel aparecen también Facebook "Hot Dogs El Gustito" y TikTok *(usuario por confirmar)*.
- Una publicación está etiquetada en **"Pueblo Dorado"**; hay que confirmar si es sucursal o evento.

**Google Maps**
| | Sucursal 1 | Sucursal 2 |
|---|---|---|
| Ficha | "Hot Dogs El Gustito", ⭐ 4.7 (10 reseñas), 42 fotos | **No tiene ficha propia**: el link lleva a *Zapatería Berlín Los Viñedos* (seguramente el carrito se pone afuera) |
| Dirección | P.º de La Vid 687, San Javier, 83120 | Blvd. Solidaridad 431, Los Viñedos, 83120 |
| Horario | L–J y D 7–11 pm · V–S 7 pm–12 am | *Por confirmar* |
| Extras en fotos | chamoyadas, fresas con crema, boneless, chiles con tocino, nachos (fotos de 2022, hay que confirmar si siguen) | — |

**Actualización (destacados con sesión iniciada):** el menú completo con precios, los paquetes de eventos (60–200 dogos, 3 paquetes) y otros datos están en [`docs/contenido-actual.md`](docs/contenido-actual.md). También aparecieron: **servicio a domicilio (área limitada)**, un **mural "HOT DOGS" pintado a mano** en el local, el carrito en **Parque Infantil Hermosillo** y el nombre anterior **"Gustito Raspados, Tostitos y más"**.

Reseñas destacables: "Deliciosos hotdogs y muy buena atención", "el doguero es muy amable y nos preguntaba qué música queríamos", "con una rapidez se la rifa".

**Material del que se puede partir para el diseño:** el **toldo ondulado** (separadores de sección, header), el **acero inoxidable**, las **luces del carrito de noche** (abren de 7 pm a medianoche), la **rotulación** de sus flyers y la **paleta vino/crema/naranja/mostaza** del logo.

---

## 3. Decisiones tomadas

| # | Tema | Decisión | Por qué |
|---|---|---|---|
| D1 | Panel admin | **Panel propio, mobile-first** | Él lo usará desde el cel; es lo que más luce en el portafolio. |
| D2 | Frontend | **Astro**, React solo en islas interactivas; movimiento con CSS + WAAPI *(GSAP y Lenis se quitaron el 2026-12-07)* | Rendimiento, SEO local. La v2 se mueve sin librerías. |
| D3 | Infraestructura | **Todo en Cloudflare**: Workers (hosting) + D1 (BD) + R2 (archivos) | Ya tienes cuenta. Permite uso comercial gratis (Vercel Hobby no), sin costo por tráfico de salida y todo en un lugar. Tarjeta registrada OK para R2. |
| D4 | Login del panel | **Cloudflare Access** (código al correo), panel en un Worker aparte | Sin contraseñas que guardar, gratis, mucho más seguro que un login hecho a mano. |
| D5 | Dominio | Si el dueño acepta, se registra **en tu cuenta de Cloudflare**, con transferencia documentada | Tú das mantenimiento; él puede llevárselo si algún día quiere. |
| D6 | Contenido | Fotos de IG/Maps como **provisionales** y luego las fotos profesionales del amigo fotógrafo (evento), las fotos originales del dueño y lo de los destacados de IG | Calidad real sin bloquear el avance. |
| D7 | Repo | **Público** en GitHub | Portafolio. Secretos solo en variables de entorno. |
| D8 | Extras | Abierto ahora + aviso del día, cotizador de eventos, pedido por WhatsApp, reseñas | Elegidos en la ronda 1. |
| D9 | Estructura | **Inicio de una sola página** (menú, sucursales, galería, reseñas) + **página `/eventos`** (paquetes + cotizador) | Rápido para el cliente con hambre; `/eventos` posiciona para "hot dogs para eventos Hermosillo". |
| D10 | A domicilio | El pedido por WhatsApp permite elegir **"para recoger" o "a domicilio"** (pide dirección) | El menú dice "servicio a domicilio, área limitada"; la zona exacta la confirma el dueño. |
| D11 | Datos pendientes del dueño | **Todo lo que falta confirmar se edita desde el panel**, y el sitio arranca con los datos provisionales de hoy (seed). Esto incluye: logo, sucursales (dirección, pin del mapa y horario por día), menú y precios, paquetes de eventos, fotos, videos, forma del carrusel, avisos, WhatsApp y redes. | Decisión del 2026-12-07: el dueño prueba y ajusta a su gusto sin depender de nosotros. Su lista de contenido (§14) ya no bloquea la construcción. |
| D12 | Dirección visual | **`design/v2` "El flyer cobra vida"**, descrita en `DESIGN.md` | La eligió el usuario el 2026-12-07 después de descartar tres propuestas. |

---

## 4. Arquitectura propuesta

```
                    ┌──────────────────────────────┐
  Visitantes ─────▶ │  Worker "gustito-web"        │  Astro (páginas públicas)
                    │  /, /menu, /eventos, ...     │  lee D1 (solo lectura)
                    │  /media/*  ──▶ R2 (con caché)│
                    └──────────────┬───────────────┘
                                   │
                         ┌─────────┴─────────┐
                         │  D1  "gustito-db" │  menú, precios, paquetes, sucursales,
                         │  R2  "gustito-media"│ horarios, avisos, galería, reseñas
                         └─────────┬─────────┘
                                   │
                    ┌──────────────┴───────────────┐
  Dueño (celular) ─▶│ Cloudflare Access (código    │
                    │ por correo, sesión ~30 días) │
                    │  Worker "gustito-admin"      │  panel + API de escritura
                    │  valida JWT de Access        │  (defensa en profundidad)
                    └──────────────────────────────┘
```

- **Dos Workers separados.** El público solo puede leer. El panel es el único que escribe, y Cloudflare Access lo protege completo (protección de Worker entero: [docs](https://developers.cloudflare.com/workers/configuration/cloudflare-access/)). Además, la API valida el JWT `Cf-Access-Jwt-Assertion`.
- **Imágenes:** se **comprimen en el navegador del panel** antes de subirlas (WebP/AVIF en 2–3 tamaños). Así evitamos pagar transformaciones y las fotos de 10 MB del cel quedan en ~150 KB.
- **Video:** se sirve MP4 desde R2. Se transcodifica en el navegador a H.264 720p (WebCodecs) con límite de duración y tamaño, y se genera la miniatura automáticamente. Era el punto técnico más riesgoso: se validó con un prototipo y quedó en la T22 ([ADR 0003](docs/decisions/0003-video.md)). Si el navegador no puede convertir, solo acepta uno que ya venga en H.264, o avisa.
- **Contenido en D1 y R2, no en git.** Las fotos reales no viven en el repo público. El repo trae datos y fotos de demostración (seed).
- **Costo mensual esperado: $0.** Hay que verificar los límites gratuitos actuales de Workers, D1 y R2 al implementar (son muy holgados para este tráfico).

### Mapa de capacidades (módulos)

| Módulo | Responsabilidad | Depende de |
|---|---|---|
| `design-system` | Dirección visual, tokens (color, tipo, espaciado), motivos (toldo, acero, luces), principios de animación | — |
| `content-model` | Esquema D1, migraciones, tipos y validación compartidos (Zod), datos seed | — |
| `public-site` | Páginas públicas, secciones, animaciones, responsive | `design-system`, `content-model` |
| `media-pipeline` | Compresión en navegador, subida a R2, ruta `/media/*` con caché | `content-model` |
| `admin-panel` | Worker con Access, CRUD de todo el contenido, UX para celular (PWA instalable) | `content-model`, `media-pipeline` |
| `extras` | Abierto ahora + avisos, cotizador de eventos, pedido por WhatsApp, reseñas | `public-site`, `content-model` |
| `seo-launch` | SEO local, JSON-LD (Restaurant/FoodTruck), sitemap, Search Console, dominio, Google Business Profile | `public-site` |
| `portfolio` | README con capturas y decisiones, CI, caso de estudio | todos |

**Orden de construcción propuesto:** `design-system` + `content-model` → `public-site` (con datos de demostración, para que tu amigo ya vea algo) → `media-pipeline` → `admin-panel` → `extras` → `seo-launch` → `portfolio`.

### Por hacer, anotado durante el diseño

**Cómo se ven las fotos del inicio (pedido el 2026-12-07).** El prototipo `design/v2` ya trae las dos formas y el selector; falta que el dueño lo controle desde el panel.

- [x] `content-model`: un ajuste `carrusel` con dos campos, validados con Zod:
  - `opciones`: `'tira' | 'abanico' | 'ambos'` (por defecto `'ambos'`);
  - `inicio`: `'tira' | 'abanico'` (por defecto `'tira'`); solo cuenta cuando `opciones` es `'ambos'`.
- [x] `admin-panel`: una sección **"Fotos del inicio"** con:
  - "¿Cómo se muestran?" con tres opciones: Solo en tira, Solo en abanico, Que el cliente escoja.
  - Si elige "Que el cliente escoja": "¿Cuál ven primero?" (Tira o Abanico).
  - Una vista previa chica de cada forma para que sepa cuál es cuál.
  - Al guardar, el sitio público se actualiza enseguida (limpiar caché).
- [x] `public-site`: pintar la forma que diga el ajuste.
  - El selector "En tira / En abanico" solo aparece con `'ambos'`.
  - Lo que escoge el cliente dura solo esa visita (sessionStorage); la siguiente vez vuelve a salir la que eligió el dueño.
  - Con movimiento reducido las dos formas se quedan quietas.
  - Agregar un botón de pausa para cumplir WCAG 2.2.2: las dos formas se mueven solas más de 5 s.
- [x] Pruebas:
  - Unitarias: el ajuste rechaza valores fuera de la lista.
  - E2E: cambiar el ajuste en el panel cambia el inicio, y el selector aparece y desaparece según la opción. (Se hizo a mano en el navegador; el detalle está en la T14 de `tasks/todo.md`.)

---

## 5. Stack (versiones a fijar al iniciar, con documentación oficial)

- **Astro** (versión estable actual) + adaptador `@astrojs/cloudflare`
- **TypeScript** estricto
- **React** solo para islas interactivas (panel, cotizador, carrito de pedido)
- **CSS propio con los tokens de `DESIGN.md`** (sin Tailwind)
- **Zod** para validar en los límites de la API
- **Wrangler** para D1, R2, Workers y deploys
- **Vitest** (unitarias) + **Playwright** (e2e) + **Lighthouse CI**

---

## 6. Comandos (provisionales, se confirman al crear el proyecto)

```
Instalar:      npm install
Dev público:   npm run dev -w apps/web
Dev panel:     npm run dev -w apps/admin
Migraciones:   npx wrangler d1 migrations apply gustito-db --local
Tests:         npm test
E2E:           npm run e2e
Lighthouse:    npm run lighthouse
Lint/format:   npm run lint && npm run format
Build:         npm run build
Deploy:        npm run deploy   (wrangler deploy de ambos Workers)
```

---

## 7. Estructura del proyecto (propuesta)

```
apps/
  web/            → Sitio público (Astro) — Worker "gustito-web"
  admin/          → Panel (Astro + React) — Worker "gustito-admin"
packages/
  shared/         → Tipos, esquemas Zod, consultas a D1, utilidades (horarios, WhatsApp)
db/
  migrations/     → SQL de D1 versionado
  seed/           → Datos y fotos de demostración
docs/
  decisions/      → ADRs (por qué Cloudflare, por qué Access, etc.)
  content-checklist.md
tests/e2e/        → Playwright
SPEC.md           → Este documento
```

---

## 8. Estilo de código

- TypeScript estricto, sin `any`. Lógica de negocio **pura y testeable** en `packages/shared`.
- Nombres de código en inglés y textos de UI en español.
- Validación con Zod en cada endpoint de escritura.
- Ejemplo del estilo esperado:

```ts
// packages/shared/src/schedule.ts
export type DaySchedule = { day: 0 | 1 | 2 | 3 | 4 | 5 | 6; opens: string; closes: string };

/** ¿Está abierta la sucursal en este instante? (maneja cierres después de medianoche) */
export function isOpenAt(schedule: DaySchedule[], now: Date, tz = "America/Hermosillo"): boolean {
  // ...implementación pura, cubierta por tests con casos 23:59, 00:30, día de descanso, etc.
}
```

---

## 9. Estrategia de pruebas

| Nivel | Qué cubre | Herramienta |
|---|---|---|
| Unitarias | "Abierto ahora" (incluye cierres después de medianoche), cálculo del cotizador, armado del mensaje de WhatsApp, validaciones Zod | Vitest |
| Integración | API del panel contra D1/R2 locales (Wrangler/Miniflare) y rechazo sin JWT de Access | Vitest + Miniflare |
| E2E | Flujos: ver menú, cotizar evento, armar pedido, editar precio desde el panel (viewport de celular) | Playwright |
| Calidad | Rendimiento, accesibilidad, SEO | Lighthouse CI en cada PR |

---

## 10. Límites

- **Siempre:** respetar `prefers-reduced-motion`; probar en viewport de celular; validar entradas; correr tests antes de cada commit; dar crédito al fotógrafo.
- **Preguntar primero:** cambios al esquema de D1; agregar dependencias pesadas; cualquier gasto (dominio, planes de pago); publicar contenido o fotos nuevas del negocio; deploys a producción.
- **Nunca:** subir secretos, tokens o correos privados al repo; subir las fotos originales de alta resolución al repo público; animaciones que bloqueen la lectura o el scroll; plantillas o estética genérica de IA.

---

## 11. Criterios de éxito

- [x] Lighthouse móvil: **Rendimiento ≥ 90, Accesibilidad ≥ 95, SEO = 100, Buenas prácticas ≥ 95**. *(2026-12-29, como quedará al abrirse: inicio 100/100/100/100 y `/eventos` 99/100/100/100. La CI lo vuelve a medir en cada push.)*
- [x] **LCP < 2.5 s** en 4G y **CLS < 0.1**, aun con animaciones. *(1.1 s en el inicio, 2.0 s en `/eventos`, CLS 0; 4G simulado por Lighthouse.)*
- [ ] Animaciones a 60 fps en un Android de gama media, y versión tranquila con `prefers-reduced-motion`. *(Va fluida con el procesador simulado 4 veces más lento; falta verla en un Android de verdad.)*
- [ ] Desde su celular, el dueño **cambia un precio en < 1 min** y **sube una foto en < 2 min**, sin ayuda.
- [x] El indicador "abierto ahora" es correcto en horario de Hermosillo (sin horario de verano), incluidos los cierres a medianoche. *(Pruebas en `packages/shared/src/schedule.test.ts`.)*
- [x] El cotizador y el pedido generan un mensaje de WhatsApp correcto y legible.
- [ ] **Costo mensual: $0** (el dominio es opcional y aparte).
- [ ] El sitio está indexado en Google, con sitemap y datos estructurados válidos (Rich Results Test).
- [x] El diseño pasa una revisión "anti-genérico" (skills `taste-skill` / `impeccable`): identidad propia basada en el carrito y la marca, no una plantilla. *(Punto de control F2.)*
- [x] El repo público tiene un README con capturas, demo en vivo y decisiones técnicas. *(T24.)*

---

## 12. Skills por fase

| Fase / módulo | Skills a usar | Para qué |
|---|---|---|
| Planeación (ahora) | `spec-driven-development`, `planning-and-task-breakdown` | Este spec, luego plan y tareas |
| `design-system` | `taste-skill`, `impeccable`, `frontend-design`, `huashu-design` | 3 direcciones visuales para elegir, tokens, anti-genérico |
| `public-site` | `frontend-ui-engineering`, `incremental-implementation`, `source-driven-development` | Construcción por rebanadas, con docs oficiales de Astro y Cloudflare |
| Animaciones | `animate`, `find-animation-opportunities`, `animation-performance`, `apple-design` | Movimiento con propósito, sin jank |
| `content-model` / API | `api-and-interface-design`, `test-driven-development` | Contratos claros y lógica probada |
| `admin-panel` | `security-and-hardening`, `frontend-ui-engineering` | Access + JWT, UX de celular |
| QA | `break-ui`, `web-design-guidelines`, `performance-optimization`, `browser-testing-with-devtools` | Casos extremos, accesibilidad, rendimiento |
| `seo-launch` | `shipping-and-launch`, `ci-cd-and-automation` | Checklist de lanzamiento y deploy automático |
| `portfolio` | `git-workflow-and-versioning`, `documentation-and-adrs` | Commits limpios, README, ADRs |
| Apoyo | Canva (conectado) | Quitar fondos de fotos y adaptar el logo si no hay archivo original |

---

## 13. Modelo de servicio para tu amigo (borrador)

| Plan | Qué incluye | Costo para él |
|---|---|---|
| **Gratis** | Sitio completo + panel en subdominio gratuito (`*.workers.dev`) | $0 |
| **Con dominio** | Dominio propio (ej. `hotdogselgustito.com`) + mantenimiento + alta en Google Search Console | Lo que tú definas (cubre dominio + mantenimiento) |

- Cloudflare Registrar vende el dominio **a precio de costo**. Un `.com` ronda los US$10–11 al año. También soporta `.mx` / `.com.mx`, pero el registro mexicano es más caro. *Verificar precio al momento.*
- **Para aparecer en Google, lo que más pesa es enlazar el sitio en su ficha de Google Maps** (Google Business Profile) y crearle ficha propia a la Sucursal 2. Eso funciona incluso con el subdominio gratuito.

---

## 14. Lo que necesitamos de tu amigo (checklist de contenido)

> Desde D11 esta lista **ya no bloquea la construcción**. El sitio sale con los datos provisionales y él mismo los corrige desde el panel. Lo que sí se necesita antes del deploy es su **correo** (para Cloudflare Access) y que él revise el contenido en el panel antes de abrir el sitio a Google.

- [ ] **Confirmar que el menú y los precios** de [`docs/contenido-actual.md`](docs/contenido-actual.md) siguen vigentes (son de ~marzo 2026). ¿Siguen las chamoyadas y fresas con crema que salen en Maps?
- [ ] **Paquetes para eventos** (ya tenemos precios): confirmar zona de cobertura, costo de traslado, anticipo, con cuánta anticipación se aparta y el precio de los extras (platos, tocino, papas…).
- [ ] **Sucursales**: confirmar direcciones, horario de la Sucursal 2 y días de descanso. ¿"Pueblo Dorado" y "Parque Infantil" son puntos fijos o eventos? ¿Hasta dónde llega el servicio a domicilio?
- [ ] **Fotos y videos originales** del cel. Mandarlos por Google Drive, o por WhatsApp **como documento** para que no se compriman.
- [x] **Fotos del amigo fotógrafo** y permiso de uso: llegaron 19 el 2026-12-07; se usan 10 (8 en el carrusel y 2 en las pestañas del menú), recortadas y sin metadatos.
- [x] **Crédito del fotógrafo**: **byFelixJR** (en el pie de página y en el campo `credit` de cada foto).
- [ ] **Logo en alta calidad** (PNG grande, SVG o el archivo de Canva o del diseñador).
- [ ] **Historia breve**: desde cuándo, quién es el doguero, qué los hace distintos.
- [ ] **Redes**: links de Facebook y TikTok.
- [ ] **Correo** con el que entrará al panel (para Cloudflare Access).
- [ ] ¿Quiere **dominio propio**? ¿Qué nombre le gustaría?

---

## 15. Preguntas abiertas (siguientes rondas)

1. ~~Dirección visual~~: **resuelta** con `design/v2` (D12).
2. ~~Estructura del sitio~~: **resuelta**. El inicio queda como la v2, más la página `/eventos` (D9).
3. ~~Intensidad de las animaciones~~: **resuelta** en `DESIGN.md` (loader a mordidas, fondo en diagonal, carrusel, revelados).
4. **Idioma:** solo español (supuesto actual) o español + inglés.
5. **Precio del plan con dominio** (decisión tuya).
6. **Nombre del repo** y del subdominio (ej. `hotdogs-el-gustito`).

### Supuestos actuales (corrígelos si alguno está mal)
1. El sitio va solo en español.
2. Sin pagos en línea: todo se cierra por WhatsApp.
3. Un solo administrador (el dueño), con opción a agregarte a ti como segundo.
4. Navegadores modernos (últimas 2 versiones de Chrome, Safari y Firefox en móvil y escritorio).
5. Zona horaria `America/Hermosillo` (UTC−7 fijo, sin horario de verano).
