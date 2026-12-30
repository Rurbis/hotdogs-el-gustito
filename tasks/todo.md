# Tareas: Hot Dog's El Gustito

> Plan y decisiones en [`plan.md`](plan.md).
>
> **Cada tarea termina con:**
> - `npm test` y `npm run build` en verde;
> - un commit (`feat:` / `fix:` / `docs:`) y un push a GitHub;
> - la vista previa actualizada (desde la T2).
>
> Tamaños: S = 1–2 archivos · M = 3–5 · L = 5–8.

---

## F0 · Publicar desde el día 1

### T1 · Repo y monorepo ✅
**Qué:** crear el repositorio git, el monorepo con npm workspaces y un `apps/web` en Astro con el adaptador de Cloudflare que muestra una página de prueba. Las versiones se fijan leyendo la documentación oficial.

**Aceptación:**
- [x] El repo está en GitHub y el primer commit no trae nada de `design/_ref/`, `.impeccable/review/` ni secretos.
- [x] `npm install`, `npm run dev -w apps/web`, `npm test` y `npm run build` funcionan.
- [x] TypeScript estricto, ESLint y Prettier están configurados.

**Verificar:** `git ls-files | grep -E "_ref|review|\.dev\.vars"` no devuelve nada; la página de prueba abre en `localhost`.

**Depende de:** nada · **Archivos:** `package.json`, `apps/web/*`, `packages/shared/package.json`, `tsconfig.base.json`, `.gitignore` · **Tamaño:** M · **Skills:** `source-driven-development`, `git-workflow-and-versioning`

### T2 · Primer deploy (vista previa) y publicación automática ✅
**Qué:** `wrangler.jsonc` de `gustito-web` y la conexión del repo a Cloudflare Workers Builds. El usuario inicia sesión y conecta el repo; Claude prepara la configuración y una guía paso a paso.

**Aceptación:**
- [x] `https://gustito-web.<cuenta>.workers.dev` muestra la página de prueba.
- [x] Un push a `main` se despliega solo en menos de 3 minutos.
- [x] La respuesta lleva `X-Robots-Tag: noindex` y `<meta name="robots" content="noindex">`.
- [x] Hay un ADR con los límites gratuitos actuales de Workers, D1 y R2.

**Verificar:** abrir el link en el celular; hacer un cambio de texto y ver que se publica.

**Resultado:** <https://gustito-web.rurbis.workers.dev> (el subdominio es el de la cuenta de Cloudflare; se cambió de `portal-capacitacion-arca` a `rurbis` el 2026-12-07).

**Depende de:** T1 · **Archivos:** `apps/web/wrangler.jsonc`, `docs/decisions/0001-cloudflare.md`, `docs/deploy.md` · **Tamaño:** S · **Skills:** `ci-cd-and-automation`, `shipping-and-launch`

---

## F1 · Base

### T3 · Lógica compartida con pruebas (TDD) ✅
**Qué:** pasar a `packages/shared` la lógica de `design/shared/gustito.js`, con nombres en inglés y pruebas:
- abierto ahora por sucursal, con cierres a medianoche y la zona `America/Hermosillo`;
- avisos que cambian el estado;
- formato de pesos;
- link y mensaje de WhatsApp (pedido y evento);
- cotizador (paquete × cantidad).

**Aceptación:**
- [x] Las pruebas cubren 23:59, 00:00, 00:30, día de descanso, un aviso de "hoy no abrimos" y una sucursal sin horario.
- [x] El mensaje de WhatsApp sale bien codificado (acentos, `#`, `&`).
- [x] Las funciones son puras y reciben el "ahora" como parámetro.

**Verificar:** `npm test -w packages/shared`

**Resultado:** 40 pruebas en verde. Los avisos van por rango de fechas (`from`/`until`) y pueden cerrar el día o cambiarle el horario; un turno que cierra de madrugada (p. ej. 1 a.m.) sigue contando como abierto al día siguiente.

**Depende de:** T1 · **Archivos:** `packages/shared/src/{schedule,money,whatsapp,quote}.ts` + `*.test.ts` · **Tamaño:** M · **Skills:** `test-driven-development`

### T4 · Esquema D1, validación y datos de arranque ✅
**Qué:** la migración inicial de D1, los esquemas Zod espejo y el seed con todo el contenido provisional de hoy (D11). Tablas:
- `settings` (logo, WhatsApp, redes, textos, carrusel);
- `locations` y `location_hours`;
- `notices`;
- `menu_categories` y `menu_items` (precio solo y con papas);
- `event_packages`, `event_package_prices` y `event_lists`;
- `media` (fotos y videos: textos, crédito, orden, si va en el carrusel);
- `reviews`.

**Aceptación:**
- [x] `wrangler d1 migrations apply gustito-db --local` y `npm run seed` dejan todo el menú, los 3 paquetes × 5 cantidades, las 2 sucursales con horario y el ajuste del carrusel (`ambos` / `tira`).
- [x] Zod rechaza un precio negativo, una hora inválida y un valor de carrusel fuera de la lista.
- [x] El seed sube a R2 local las fotos de `design/_ref/v2` si existen; si no, usa imágenes de demostración.
- [x] Hay una función `getSiteContent(db)` que trae todo en un solo lote.

**Verificar:** `npm test`; `wrangler d1 execute gustito-db --local --command "select count(*) from menu_items"` → 27 (13 dogos, 7 papas, 2 boneless, 1 ensalada, 4 bebidas).

**Resultado:** 97 pruebas en verde, con una de integración que aplica la migración y el seed a SQLite en memoria (`node:sqlite`) y lo lee con `getSiteContent(db, hoy)`. La base `gustito-db` ya existe en Cloudflare con el seed aplicado: 27 productos, 15 precios de eventos, 2 sucursales y el carrusel en `ambos`/`tira`. Las fotos quedaron en R2 como `seed/<nombre>`.
- **Los Viñedos va sin horario**, con la nota "Pregunta el horario por WhatsApp", porque no está confirmado. El sitio muestra "Horario por confirmar" hasta que el dueño lo ponga en el panel.
- `npm run db:migrate` y `npm run seed` trabajan en local. Para Cloudflare: `npm run db:migrate -- --remote` y `npm run seed -- --remote --force` (borra lo que haya; solo sirve para arrancar).

**Depende de:** T3 · **Archivos:** `db/migrations/0001_init.sql`, `db/seed/*`, `packages/shared/src/{schema,content}.ts` · **Tamaño:** M · **Skills:** `api-and-interface-design`, `test-driven-development`

### ✅ Punto de control F0–F1
- [x] La vista previa se publica sola con cada push.
- [x] Las pruebas están en verde y la base local está completa.
- [ ] Revisión contigo antes de seguir.

---

## F2 · Sitio público (port de la v2 con datos de D1)

### T5 · Layout, tokens y hero ✅
**Qué:**
- Los tokens y la base CSS de la v2.
- El fondo de dogos en diagonal.
- La cabecera con el logo (desde `settings`), las chispas y el lema.
- El estado "abierto ahora" real desde D1 y los botones.
- Fuentes servidas desde el mismo sitio, sin Google Fonts.

**Aceptación:**
- [x] Se ve igual que la v2 en 1440 y 375 px.
- [x] Al cambiar el logo en D1, cambia en la página.
- [x] Con movimiento reducido todo se queda quieto.

**Verificar:** comparar capturas con `.impeccable/review/`; `impeccable detect`.

**Resultado:** el sitio real se arma en `/nuevo` mientras `/` sigue mostrando el prototipo completo; en la T10 `/nuevo` pasa a ser el inicio. Lobster, Anton y Baloo 2 se sirven desde el propio sitio (API de fuentes de Astro). "Abierto ahora" se calcula en el servidor con el horario de D1 y el navegador lo refresca cada 30 s. `impeccable detect` sin hallazgos (solo notas sobre tokens heredados del prototipo).

**Depende de:** T4 · **Archivos:** `apps/web/src/layouts/Base.astro`, `styles/tokens.css`, `components/Hero.astro`, `components/Ground.astro`, `pages/nuevo.astro` · **Tamaño:** M · **Skills:** `frontend-ui-engineering`, `impeccable`

### T6 · Loader del dogo a mordidas ✅
**Qué:** pasar el loader tal cual, con el logo de `settings`: una vez por sesión, se puede saltar y tiene seguro de 7 s.

**Aceptación:**
- [x] La primera mordida no ocurre antes de que se vea el dogo.
- [x] No aparece en la segunda visita de la sesión ni con movimiento reducido.
- [x] No mete CLS.

**Verificar:** `?carga`; red lenta (throttling "Slow 4G").

**Resultado:** el loader salió tal cual del prototipo, con el logo de `settings`, en `/nuevo` (`/nuevo?carga` lo vuelve a mostrar). La entrada del dogo ahora es una animación CSS que arranca desde el primer cuadro, y el script espera a que termine antes de la primera mordida, aunque llegue tarde con red lenta. `Base.astro` recibe `loader` para que solo el inicio lo use. CLS medido: 0 (el hueco de la barra de scroll queda reservado con `scrollbar-gutter: stable`). Se salta tocando o con cualquier tecla, y el seguro de 7 s también quita la capa.

**Depende de:** T5 · **Archivos:** `components/Loader.astro`, `scripts/loader.ts` · **Tamaño:** S · **Skills:** `animate`, `animation-performance`

### T7 · Carrusel: tira y abanico ✅
**Qué:** las fotos de `media` marcadas para el inicio, en tira y en abanico.
- El selector "En tira / En abanico" aparece según el ajuste.
- La elección del cliente dura solo esa visita.
- **Botón de pausa (WCAG 2.2.2).**

**Aceptación:**
- [x] Funcionan los ajustes `tira`, `abanico` y `ambos` + `inicio`.
- [x] El abanico llena el ancho de orilla a orilla.
- [x] El botón de pausa detiene las dos formas.
- [x] Las imágenes llevan `srcset` (3 tamaños).

**Verificar:** E2E que cambia el ajuste en D1 y revisa la página.

**Resultado:** el carrusel pasó tal cual del prototipo a `Carousel.astro` + `scripts/carousel.ts`, con las fotos de D1 y en el orden del panel. Se probó cambiando el ajuste en la base local: `abanico` (solo pausa), `tira` (solo pausa) y `ambos` empezando por `abanico` (respeta `inicio`). Para probar sin tocar la base sigue sirviendo `?carrusel=tira|abanico|ambos&inicio=…`.
- **Pausa:** botón redondo en la misma píldora café del selector (46 px), con `aria-pressed`. Detiene la tira (CSS) y el abanico (deja de pedir cuadros), y dura toda la visita. Con movimiento reducido no aparece porque nada se mueve solo.
- **Tamaños:** cada foto vive en R2 como `<clave>` (original) y `<clave>@360`, `@540`, `@720` (los menores que el original; `packages/shared/src/media.ts`). Si falta un tamaño, `/media` sirve el original. El seed los genera con `sharp` (ya venía con Astro; ahora está declarado). En celular 2x baja la de 540 px y en escritorio 1x la de 360 px.
- CLS medido con loader y carrusel: 0.

**Depende de:** T5 · **Archivos:** `components/Carousel.astro`, `scripts/carousel.ts`, `pages/media/[...key].ts` · **Tamaño:** M · **Skills:** `animate`, `frontend-ui-engineering`

### T8 · Menú ✅
**Qué:** la pizarra con pestañas por categoría, el switch "Solo / Con papas" (solo para lo que tiene precio con papas), la foto por categoría y la nota de salsas.

**Aceptación:**
- [x] Todo sale de D1.
- [x] Los productos marcados como no disponibles no aparecen.
- [x] Las pestañas se usan con el teclado (patrón ARIA tabs).

**Verificar:** E2E: cambiar de pestaña y de precio.

**Resultado:** la pizarra pasó del prototipo a `Menu.astro` + `scripts/menu.ts`, con una pestaña por categoría de D1 (Dogos, Papas, Boneless, Ensalada y Bebidas). Se probó en el navegador: clic, flechas, Inicio y Fin; el switch cambia los 13 precios de los dogos y el sello; cambiar rápido de pestaña no deja la foto a medias. En la base local, apagar "Sencillo" y "Ensalada" quita el producto y la pestaña completa.
- **Foto de cada pestaña:** nuevo ajuste `settings → menu` (`{ photos: { <slug>: { key, cutout } } }`), sin migrar la tabla. `cutout` es para un recorte sin fondo como el dogo, que va suelto y sin marco. Una pestaña sin foto usa la de al lado. El panel lo edita en la T12.
- **Sello:** se calcula del menú (`packages/shared/src/menu.ts`): "desde $50" (en los dogos solo cuentan los que llevan papas, para no decir "desde $15" por el winie), "nomás $35" si todo cuesta igual y "con papas +$10" con el switch.
- **Sin JS** se ven todas las categorías una tras otra, con su nombre.
- En escritorio los paneles se apilan en la misma celda, así la pizarra no cambia de alto al cambiar de pestaña.
- Las piezas que van a repetir las demás secciones (`.seccion`, `.banda`, `.print`, `.cinta`, `.sello` y las entradas `data-rev` con `scripts/reveal.ts`) quedaron en `tokens.css` y `Base.astro`.

**Depende de:** T5 · **Archivos:** `components/Menu.astro`, `scripts/menu.ts` · **Tamaño:** M

### T9 · Eventos y cotizador ✅
**Qué:** "Tu evento necesita…", la tira de valores, las ocasiones, el cotizador (paquete × cantidad con el total animado), "¡Aparta tu fecha!" y el panel "Incluye". Si se aprueba la pregunta 1, también la página `/eventos`.

**Aceptación:**
- [x] El total coincide con la tabla de D1.
- [x] El mensaje de WhatsApp lleva paquete, cantidad y total.
- [x] `/eventos` tiene su propio título y descripción.

**Verificar:** E2E del cotizador; pruebas de `quote.ts`.

**Resultado:** la sección pasó del prototipo a `Events.astro` + `scripts/quote.ts` y va en el inicio y arriba de `/eventos` (ahí el titular es el `h1`). Se probó en el navegador: 60, 150 y 250 dogos con los tres paquetes dan lo mismo que la tabla de D1, y el link de WhatsApp lleva paquete, cantidad y total.
- **Cantidades de D1:** el cotizador junta las cantidades de todos los paquetes. Si un paquete no tiene precio para una cantidad, se apaga y el cotizador pasa al primero que sí; se probó agregando 250 solo al Paquete 2 en la base local. Ya está listo para la T18.
- **`/eventos`:** título "Hot dogs para eventos en Hermosillo", descripción con el rango de dogos que sale de D1, la tabla completa de precios (con lo que sale cada dogo), "Cómo apartas tu fecha" en 3 pasos y las preguntas.
- **Preguntas sin inventar:** anticipo, hasta dónde llegan y con cuánta anticipación se aparta siguen sin confirmar (SPEC §14). Quedan en el ajuste `settings → events` (`faq`), vacío en el seed; sin preguntas, la sección no sale. Ahí mismo va la foto del panel "Incluye" (`photoKey`). El panel los edita en la T18.
- **Lectores de pantalla:** el sello del total se anima, así que se esconde para ellos y un texto aparte anuncia el total final una sola vez.
- `.enlace` y `.pizarra` pasaron a `tokens.css` porque `/eventos` también los usa.

**Depende de:** T5 · **Archivos:** `components/Events.astro`, `scripts/quote.ts`, `pages/eventos.astro` · **Tamaño:** M

### T10 · Ubicaciones, a domicilio, pie y barras ✅
**Qué:**
- El mapa con selector de sucursal: dirección y pin desde D1, la cortinilla al cambiar y el botón "Cómo llegar".
- El horario de cada sucursal y el bloque de WhatsApp.
- El pie, la barra fija de escritorio y el dock de celular.
- El pie da crédito a los fotógrafos que salgan en `media.credit` (hoy: byFelixJR).
- Al pasar `/nuevo` a `/`, cambiar `INICIO` en `apps/web/src/lib/content.ts` (lo usa el regreso de `/eventos`).

**Aceptación:**
- [x] Agregar una tercera sucursal en D1 la muestra sin tocar código.
- [x] El crédito de las fotos sale del campo `credit`, sin texto fijo.
- [x] Se ve igual que la v2.

**Verificar:** Lighthouse móvil ≥ 90 / 95 / 100 / 95; LCP < 2.5 s; CLS < 0.1.

**Depende de:** T5 · **Archivos:** `components/Locations.astro`, `components/Footer.astro`, `components/Dock.astro` · **Tamaño:** M · **Skills:** `performance-optimization`

**Resultado:** las cuatro piezas pasaron del prototipo a `Locations.astro` (+ `scripts/locations.ts`), `Delivery.astro`, `Footer.astro` y `Bars.astro` (barra y dock juntos). El sitio real ya es el inicio: `/nuevo` pasó a `/` (con redirección de `/nuevo` a `/`), se borró la ruta del prototipo y `INICIO` es `/`.
- **Tercera sucursal:** se probó metiendo una en la base local con coordenadas y días de descanso. Salió su tarjeta ("Dom · descansamos", "Vie y sáb · 8 p.m. a 1 a.m."), el mapa con el pin exacto, la ruta y su horario en el pie (con el nombre de cada sucursal, porque ya eran dos con horario). Con una sola sucursal la tarjeta no es botón.
- **Horario en palabras:** `describeWeek` (`packages/shared/src/week.ts`) junta los días seguidos con el mismo turno, en largo para el pie ("Domingo a jueves · 7 p.m. a 11 p.m.") y en corto para las tarjetas ("Dom a jue · 7 a 11 p.m."). Sin horario sale la nota de la sucursal ("Pregunta el horario por WhatsApp").
- **Mapa:** el embed público de Google Maps, sin llave ni cobro, con carga diferida. Usa las coordenadas si el dueño las marca en el panel y si no, la búsqueda de la dirección.
- **A domicilio:** el texto es `texts.deliveryText` y el link abre WhatsApp preguntando "¿Llegan a domicilio hasta mi colonia?".
- **Pie:** crédito "Fotos: byFelixJR" armado con los `credit` de `media`. Facebook y TikTok salen solos cuando el dueño los capture (ya tienen su ícono).
- **Barras:** la barra de escritorio aparece al pasar el hero (en `/eventos`, al pasar el encabezado) y también con el teclado. En celular el café del pie llega hasta abajo, detrás del dock.
- **`listo` en `Base`:** la entrada de la página ya no depende del hero, así que `/eventos` ya no espera el seguro de 7 s para mostrar el dock.
- **PageSpeed Insights (8 dic 2026, sitio publicado):**

  | | Rendimiento | Accesibilidad | Recomendaciones | SEO | LCP | CLS |
  |---|---|---|---|---|---|---|
  | Celular | 99 | 100 | 100 | 66 | 1.1 s | 0.001 |
  | Escritorio | 98 | 100 | 100 | 66 | 0.3 s | 0 |

  - El SEO baja solo por "Se bloqueó la indexación": el `noindex` es a propósito hasta el lanzamiento (T25); al quitarlo se vuelve a medir.
  - En celular el Speed Index es de 3.2 s por la animación del loader; Lighthouse siempre entra como primera visita.
  - Lo que sugiere: caché de 1 h en `/media` y 2 CSS que bloquean el render (110 ms).
  - Las fotos del carrusel se bajaban más grandes de lo que se ven en celular: el `sizes` ya sigue el ancho real de la foto en la tira y en el abanico, y un celular baja la de 360 en vez de la de 540. Se probó a 375, 700, 900, 1280 y 1920 px que nunca pide menos de lo que se ve.
  - Segunda medición, ya con el ajuste: lo que sobraba en fotos bajó de 364 a 59 KiB en celular (lo que queda es sobre todo el logo del loader). Celular 96 / 100 / 100 / 66 y escritorio 97 / 100 / 100 / 66; la baja de 99 a 96 es la variación normal de PageSpeed entre corridas (el bloqueo subió de 0 a 80 ms y el Speed Index cambia con la animación del loader).

### ✅ Punto de control F2: el sitio real está publicado
- [x] Se ve igual que la v2, con datos de D1, en la vista previa.
- [x] Pasa `impeccable detect` y la revisión de diseño, y no tiene errores de consola.
- [ ] **Le pasas el link a tu amigo.**

**Revisión (8 dic 2026):** crítica de impeccable con dos revisiones independientes: 24/32 en heurísticas ("Bueno"), sin errores de consola, sin recursos rotos y sin scroll horizontal. El detector de código no encontró anti-patrones (solo 58 avisos de valores que no están en DESIGN.md). Se arregló:
- **"Abierto ahora" decía el estado de San Javier como si fuera del negocio:** con más de una sucursal, la píldora dice de cuál es ("San Javier · Cierra a las 12 de la noche") y el pie pone el horario por sucursal, con la nota de la que no tiene horario.
- **/eventos:** los títulos ya van en orden (h1 y luego h2), y el botón de la página (arriba, barra y dock) es "Cotizar" y lleva al cotizador.
- **La foto de "Cada dogo incluye"** ya sale apaisada como en la v2 (una regla de `.print` le ganaba).
- **Los saltos a #menu, #cotiza…** ya no quedan debajo de la barra fija, y la sombra de la barra escondida ya no se asoma.

**Queda para después:**
- **Para el dueño (T18):** los textos "Lo de la lista" y "Con costo extra: … tocino…".
- **Ideas de la revisión, sin decidir:** reordenar /eventos para que la tabla y los pasos queden más arriba; quitar la forma de botón a salsas, toppings y ocasiones; un total visible en celular mientras se cotiza; que cada sucursal tenga su "Pedir aquí".

---

## F3 · Panel del dueño

### T11 · Base del panel y acceso seguro ✅
**Qué:** `apps/admin` (Astro + React) con el middleware que verifica el JWT de Access y el `Origin`, el bypass solo local y la pantalla de inicio del panel. El usuario activa Access en Cloudflare con su correo y el del dueño; Claude deja la guía.

**Aceptación:**
- [x] Sin JWT válido la API responde 401 (prueba de integración con Miniflare).
- [x] El panel desplegado pide el código por correo.
- [x] El bypass no existe en producción.

**Verificar:** `npm test -w apps/admin`; abrir el panel en una ventana de incógnito.

**Depende de:** T4 · **Archivos:** `apps/admin/*`, `apps/admin/src/middleware.ts`, `docs/decisions/0002-access.md` · **Tamaño:** M · **Skills:** `security-and-hardening`

**Resultado:**
- **Panel:** <https://gustito-admin.rurbis.workers.dev>, protegido con Cloudflare Access desde el 2026-12-09.
  - Zero Trust Free, $0.
  - Código por correo (One-time PIN).
  - Política de correos exactos "Panel El Gustito - correos" en todo el tráfico del Worker.
  - Sin login, Access manda todo a la página del código, incluidos los assets.
- **El código verifica el JWT por su cuenta.** Si falta la configuración, responde 403; los dos datos de Access se guardaron como secretos del Worker.
- **Pruebas:** 38 del panel (27 unitarias y 11 de integración contra el Worker compilado); `npm test` en la raíz corre 161.
- **Documentos:** [ADR 0002](../docs/decisions/0002-access.md) y la guía [`docs/acceso-panel.md`](../docs/acceso-panel.md).
- **Falta:** agregar el correo del dueño a la política cuando lo tengamos.

### T12 · Menú y precios ✅
**Qué:** CRUD de categorías y productos, con precio solo y con papas, disponible sí/no, orden con arrastrar o flechas y salsas. También la foto de cada pestaña (ajuste `settings → menu`, ver T8).

**Aceptación:**
- [x] Cambiar un precio toma menos de 1 minuto en el celular.
- [x] El sitio lo muestra al recargar.
- [x] Los datos inválidos muestran un mensaje claro en español.

**Verificar:** E2E en viewport de celular.

**Depende de:** T11 · **Archivos:** `apps/admin/src/pages/menu.astro`, `components/MenuEditor.tsx`, `pages/api/menu/*` · **Tamaño:** M · **Skills:** `frontend-ui-engineering`

**Resultado:**
- **Pantalla:** `/menu` del panel, enlazada desde el inicio ("Abrir →").
  - Tocar un producto abre su ventana con el precio ya enfocado.
  - El switch "Hay / Agotado" quita o devuelve el producto en la página.
  - "Cambiar el orden" muestra flechas para productos y pestañas.
  - Cada categoría tiene su ventana con nombre, lista de opciones (las salsas) y foto de la pestaña, escogida entre las fotos ya guardadas. Subir fotos nuevas queda para la T13.
- **API:** `apps/admin/src/pages/api/menu/*`. Pide JSON, valida con los esquemas de `@gustito/shared` y responde con el menú completo; los errores salen campo por campo y en español. La lógica está en `apps/admin/src/lib/menu.ts`.
- **Validación nueva en los esquemas compartidos:**
  - Mensajes en español.
  - "Con papas no puede costar menos que solo".
  - Sin salsas repetidas.
- **Pruebas:**
  - Lógica del menú (24) contra SQLite en memoria con la migración y el seed reales; cada cambio se revisa también con `getSiteContent`.
  - API común (18) y pantalla (13).
  - 7 de integración contra el Worker compilado: acceso, origen, JSON y mensajes.
  - Totales: 220 en la raíz y 100 en `npm test -w apps/admin`.
- **E2E en vista de celular (375×812), con los servidores locales:**
  - Del inicio del panel al precio guardado: 3 toques y 2 teclas. Tardó 51 s contando la pausa del agente entre paso y paso.
  - La página pública mostró el precio nuevo al recargar.
  - "60.50" y "con papas $50 con solo $60" mostraron su mensaje junto al campo.
- **Publicado:** `gustito-admin` el 2026-12-09. En vivo, `/menu` y `/api/menu/*` mandan a iniciar sesión con Access.

### T13 · Fotos: compresión y subida a R2 ✅
**Qué:**
- Comprimir en el navegador a 3 tamaños (WebP, o JPEG en Safari) y subir a R2 con los nombres de `media.ts`: el original en `<clave>` y los demás en `<clave>@360`, `@540` y `@720` (solo los menores que el original).
- Biblioteca de fotos con texto alternativo, pie, crédito del fotógrafo y borrar.

**Aceptación:**
- [x] Una foto de 10 MB del celular queda en ≤ 250 KB en el tamaño grande.
- [x] Subir una foto toma menos de 2 minutos.
- [x] Rechaza archivos que no sean imagen y los mayores a 25 MB.
- [x] Tope de espacio para no salir nunca del plan gratis de R2: el panel lleva en D1 cuánto ocupa todo (fotos y video) y no deja subir si se pasaría de 2 GB (la quinta parte de los 10 GB gratis). Muestra "Usas X de 2 GB".
- [x] Tope de subidas: máximo 200 al día, muy por debajo del millón de operaciones gratis al mes.

**Verificar:** E2E con fixture; probar en Safari iOS (o WebKit de Playwright).

**Depende de:** T11 · **Archivos:** `apps/admin/src/lib/compress.ts`, `components/MediaLibrary.tsx`, `pages/api/media/*` · **Tamaño:** M

**Resultado:**
- **Pantalla:** `/fotos` del panel, enlazada desde el inicio.
  - "Subir fotos" abre la galería o la cámara del cel. Se pueden escoger varias: la ventana va de una en una ("Foto 2 de 3") y repite el crédito de la anterior.
  - Mientras la foto se achica, el dueño escribe qué se ve (obligatorio), el pie y quién la tomó (opcionales).
  - Tocar una foto guardada deja cambiar esos textos o borrarla. Antes de borrar dice dónde sale ("Pestaña Boneless", "Carrusel del inicio") y al borrarla se quita de ahí.
  - Arriba dice "Usas X de 2 GB" con una barra; cuando quedan menos de 50 subidas en el día, dice cuántas.
- **Compresión en el navegador:** `apps/admin/src/lib/comprimir.ts`.
  - El tamaño grande cabe en 1080 × 1350 y baja de calidad hasta pesar 250 KB o menos. Los chicos (360, 540 y 720) tienen el mismo corte.
  - Respeta el giro del cel (EXIF) y le quita los metadatos, GPS incluido.
  - Usa WebP. Si el navegador no sabe hacerlo (Safari), JPEG, o PNG si la foto tiene transparencia.
- **API:** `apps/admin/src/pages/api/fotos/*`, con la lógica en `apps/admin/src/lib/fotos.ts`.
  - El servidor no le cree al navegador: lee el encabezado de cada archivo (`lib/imagen.ts`) para saber si es WebP, JPEG o PNG y sus medidas reales, y revisa que cada tamaño chico cuadre con el grande.
  - Nunca lee más de 8 MB por subida ni más de 3 MB por archivo.
  - Las fotos nuevas se guardan como `fotos/<día>-<azar>` y `media.bytes` cuenta todos sus tamaños.
  - El tope de 2 GB sale de la suma de `media.bytes`. El de 200 al día se lleva en `settings` (clave `uploads`), sin migración.
  - Si D1 falla después de subir a R2, se borran los archivos que ya se habían subido.
- **Pruebas:**
  - Medidas reales de fotos hechas con sharp (4), compresión (8) y biblioteca contra SQLite y una cubeta de mentira (16).
  - Lectura del formulario (3) y 7 de integración contra el Worker compilado: acceso, origen, formato y mensajes.
  - Totales: 252 en la raíz y 139 en `npm test -w apps/admin`.
- **E2E en vista de celular (375×812), con los servidores locales:**
  - Una foto de 10.1 MB quedó en 121 KB (grande) y estuvo lista en 0.4 s; subida en 0.6 s. Una de 19.7 MB de la cámara del fotógrafo quedó en 73 KB.
  - Una de 30.7 MB y un PDF se rechazaron con su mensaje.
  - Funcionaron la foto girada por EXIF, el recorte con transparencia, el lote de dos y la foto puesta en la pestaña Boneless (la página pública la mostró). Al borrarla, desapareció de R2 y del sitio.
  - Safari se probó simulado en Chromium (el navegador entrega PNG cuando se le pide WebP): salió JPEG de 163 KB y el recorte en PNG con transparencia. **Falta probarlo en un iPhone de verdad.**
- **El seed** ahora también cuenta los tamaños chicos en `media.bytes`.

### T14 · Fotos del inicio (carrusel) ✅
**Qué:** escoger qué fotos van al carrusel y su orden, más el ajuste "¿Cómo se muestran?" y "¿Cuál ven primero?" con vista previa de cada forma (SPEC §4, "Por hacer").

**Aceptación:**
- [x] Al guardar, el inicio refleja el ajuste.
- [x] El selector aparece solo con "Que el cliente escoja".

**Verificar:** E2E: panel → sitio.

**Depende de:** T13, T7 · **Archivos:** `components/HomePhotos.tsx`, `pages/api/settings.ts` · **Tamaño:** S

**Resultado:**
- **Pantalla:** `/carrusel` del panel ("Fotos del inicio"), enlazada desde el inicio. Cada cambio se guarda al momento.
  - "¿Cómo se muestran?": Solo en tira, Solo en abanico o Que el cliente escoja. Cada opción trae una muestra chica hecha con las fotos de verdad.
  - "¿Cuál ven primero?" (Tira o Abanico) solo aparece con "Que el cliente escoja".
  - "En el carrusel": las fotos numeradas en el orden en que pasan, con flechas para moverlas y "Quitar". "+ Agregar fotos" abre una hoja con las demás fotos; cada toque agrega una al final y la hoja se queda abierta.
  - Con el carrusel vacío lo dice: la página no muestra fotos arriba.
- **API:** `apps/admin/src/pages/api/carrusel/*`, con la lógica en `apps/admin/src/lib/carrusel.ts`.
  - `PUT /api/carrusel/ajuste` guarda `settings.carousel` validado con `carouselSettingsSchema`.
  - `PUT /api/carrusel/fotos` recibe `{ ids }` en orden y deja exactamente esas fotos en el carrusel (`in_carousel` y `sort_order`). Rechaza repetidas y más de 30. Si alguna ya no existe, no cambia nada y pide recargar.
  - No hizo falta migración: el sitio ya leía `media.in_carousel` y `settings.carousel`.
  - El sitio público lee D1 en cada visita, así que se actualiza enseguida (no hay caché que limpiar).
- **Piezas comunes:** la cola de guardado (`components/comun/useGuardado.ts`), las flechas y las tarjetas ahora las comparten el menú y el carrusel.
- **Pruebas:**
  - 8 contra SQLite con el seed real. Cada cambio se revisa también con `getSiteContent`, lo mismo que lee el inicio.
  - 5 de integración contra el Worker compilado: acceso, origen, forma que no existe, foto repetida y página sin base.
  - Totales: 260 en la raíz y 152 en `npm test -w apps/admin`.
- **E2E en vista de celular (375×812), panel → sitio con los servidores locales:**
  - "Solo en tira": el inicio sale en tira y sin selector.
  - "Que el cliente escoja" con el abanico primero: sale en abanico, con el selector y "En abanico" marcado.
  - Mover, agregar y quitar: el inicio muestra las mismas 12 fotos en el mismo orden que el panel. El foco del teclado se queda en la flecha o pasa a la foto de al lado.
  - Carrusel vacío: el inicio ya no pinta el carrusel.
  - Al terminar se dejó todo como en el seed.

### ✅ Punto de control F3a
- [x] Revisión de seguridad: Access + JWT, validación, límites de subida y CSRF.
- [x] Se cumplen las metas del dueño (precio en < 1 min, foto en < 2 min).

**Resultado (2026-12-11):** revisión enfocada del código del panel, sin pruebas contra el panel en vivo más allá de comprobar que pide iniciar sesión.

- **Sin hallazgos en lo que pide el punto de control:**
  - **Access y JWT:** el middleware verifica el JWT en cada petición: firma RS256 con las llaves del equipo, emisor, audiencia, vencimiento y correo. Sin los secretos de Access todo responde 403. El atajo de desarrollo no llega al Worker publicado (hay una prueba que lo revisa).
  - **CSRF:** toda escritura (POST, PUT y DELETE) necesita la cabecera Origin igual a la del panel; si falta, se rechaza. La API solo acepta JSON, salvo la subida de fotos, que depende de esa misma revisión de Origin. Ningún GET cambia datos.
  - **Validación:** cada escritura pasa por Zod antes de tocar la base, los ids de la ruta se revisan y todo el SQL va con parámetros. Los errores salen en español sin detalles internos.
  - **Subidas:** máximo 8 MB por subida y 3 MB por archivo, leídos en partes y cortando al pasarse. El servidor revisa el tipo real y las medidas de cada archivo y pone él mismo la clave de R2 y el tipo de contenido.
  - **Topes:** 2 GB de espacio y 200 subidas al día.
  - **Cabeceras:** sin caché, sin abrirse dentro de otra página, `nosniff` y `noindex` en todo el panel, también en las fotos.
  - **Secretos:** no hay secretos ni correos privados en el repo.
  - **Sin HTML sin escapar:** ni el panel ni el sitio usan `set:html` ni `innerHTML`.
- **Arreglado:**
  - **Enlaces solo https:** `z.url()` aceptaba `javascript:` y `data:`, y el enlace de Facebook sale tal cual en un `<a href>` del sitio. Hoy nadie lo puede editar (llega con la T15), pero ya quedó cerrado en el esquema compartido (`httpsUrl`), igual que el enlace de las reseñas. La base en vivo no tenía enlaces que se rompieran con el cambio.
  - **Tope del JSON:** el panel leía todo el cuerpo antes de revisar el tope de 16 KB. Ahora deja de leer al pasarse, igual que con las fotos. Solo alguien que ya entró al panel llegaba ahí.
  - Hay pruebas nuevas para los dos arreglos.
- **Aceptado:** dos subidas al mismo tiempo podrían pasarse del tope por una foto (8 MB o 1 subida de más). Solo el dueño sube y no rompe el plan gratis.
- **Metas del dueño:**
  - **Precio:** desde "Menú y precios" se toca el producto (el precio se abre ya seleccionado), se escribe el número y Enter. En local la pantalla tardó 0.3 s en total, más lo que tarde en escribir.
  - **Foto:** con la de 10 MB de la T13, quedó lista en 0.4 s y se subió en 0.6 s. Lo que se sube pesa unos 250 KB, poco aun con datos del cel.

### T15 · Logo y datos del negocio
**Qué:**
- Subir el logo (PNG, SVG o WebP); el navegador genera el favicon y los íconos de 32, 180 y 512 px.
- WhatsApp, redes, lema y la frase del hero.

**Aceptación:**
- [x] El logo nuevo aparece en el hero, el loader, la barra, el pie y el favicon.
- [x] El número de WhatsApp se valida (10 dígitos de México).

**Verificar:** E2E.

**Depende de:** T13 · **Archivos:** `components/BrandEditor.tsx`, `lib/icons.ts` · **Tamaño:** S

**Resultado (2026-12-11):**
- **Pantalla:** `/negocio` del panel ("Logo y datos"), enlazada desde el inicio.
  - **Logo:** se ve sobre el naranja del sitio, con muestras de cómo sale en la pestaña del navegador y en la pantalla del cel. "Cambiar logo" acepta PNG, SVG o WebP y abre una hoja que lo prepara en el cel y lo enseña antes de subirlo; se guarda solo con "Guardar logo".
  - **Datos:** nombre, lema, frase de arriba, WhatsApp, Instagram, TikTok y Facebook, con un botón "Guardar datos" que dice "Sin cambios" si no hay nada nuevo. Los errores salen en su campo y el foco va al primero.
  - Acepta las redes como "@usuario", "usuario" o el enlace del perfil, y deja solo el usuario. Un Facebook pegado sin https se completa. Vacío quita la red del sitio.
- **Logo en el navegador** (`apps/admin/src/lib/logo.ts`):
  - Lo deja cuadrado (centrado, lo demás transparente) a lo más de 960 px; pide al menos 256 px. Un SVG se convierte a imagen ahí mismo: al sitio nunca llega un SVG, que podría traer código.
  - Saca los íconos en PNG: 32 (pestaña), 180 (iPhone, con fondo naranja y margen, porque iOS pinta de negro lo transparente) y 512 (Android).
  - Chrome deja los PNG para cuando la página está libre (hasta 1 s cada uno con la pestaña de fondo): se codifican todos a la vez.
- **API:** `GET/PUT /api/negocio` y `POST /api/negocio/logo`, con la lógica en `apps/admin/src/lib/negocio.ts`.
  - Cada cambio toca solo sus campos con `json_set`, así guardar datos y cambiar el logo no se pisan.
  - El servidor vuelve a medir todo: logo cuadrado WebP o PNG de 256 a 1024 px, y los tres íconos PNG del tamaño exacto. Cuenta en las subidas del día.
  - El logo va a `logos/<día>-<azar>` y los íconos a `<logo>@32`, `@180` y `@512`. Al cambiarlo se borra el anterior de R2, pero nunca el del seed. Si D1 falla, se borra lo que se subió.
  - La subida de fotos y la del logo comparten el contador del día y la lectura de archivos (`lib/fotos.ts`).
- **Sitio:**
  - El lema que escribe el dueño sale en dos renglones como en los flyers: la última palabra en grande (`lemaEnDosRenglones` en `packages/shared`). Si es larga, la letra se achica para caber; el lema bajó a 32 letras como tope.
  - La cabecera pide el ícono de 32, el `apple-touch-icon` de 180 y `/manifest.webmanifest` (nombre e íconos de 180 y 512, sin modo app).
  - `/media` reconoce los tamaños de los íconos; si faltan, sirve el logo original.
  - El seed saca los íconos del logo con sharp, igual que el panel.
- **Pruebas:**
  - 12 de datos y logo contra SQLite con el seed real, revisando también lo que lee el sitio (`getSiteContent`). 6 del logo en el navegador. 3 del lema y 1 de los íconos en `/media`.
  - 5 de integración contra el Worker compilado: acceso, origen, WhatsApp y Facebook malos en español, un "logo" que no es imagen y la página sin base.
  - Totales: 284 en la raíz y 175 en `npm test -w apps/admin`.
- **E2E en vista de celular (375×812), panel → sitio con los servidores locales:**
  - WhatsApp incompleto: lo marca en su campo sin preguntarle al servidor y pone ahí el foco.
  - Guardé "¡Date otro Gustito!", "+52 (662) 555-0101", el enlace de Instagram, "@elgustito" y "facebook.com/elgustito". El panel los dejó como "662 555 0101", "el.gustito", "elgustito" y "https://facebook.com/elgustito"; el sitio mostró el lema nuevo, `wa.me/526625550101` y las tres redes.
  - Lema más largo posible ("Los mejores dogos de Hermosillo"): cabe en 375 px sin desbordar.
  - Logo SVG de 400×200 (con un `<script>` adentro): salió cuadrado en 960, con los íconos de 32 y 180 en la hoja. Al guardar, el logo nuevo salió en el hero, el loader, las barras, el pie, las sucursales, la pestaña, el ícono del iPhone, el manifiesto y `/eventos`.
  - Un JPG se rechaza antes de abrir la hoja: "“logo.jpg” no sirve como logo. Súbelo en PNG, SVG o WebP."
  - Después se volvió a correr el seed local.

### T16 · Sucursales, horario y pin del mapa
**Qué:**
- Agregar, editar y quitar sucursales.
- Dirección; pegar el link de Google Maps para sacar las coordenadas, con vista previa del mapa.
- Horario por día con "cerrado" y cierre después de medianoche.

**Aceptación:**
- [x] Un link `maps.app.goo.gl` o `google.com/maps/@lat,lng` llena las coordenadas.
- [x] "Abierto ahora" usa el horario nuevo al instante.

**Verificar:** pruebas del parser de links; E2E.

**Depende de:** T11 · **Archivos:** `components/LocationEditor.tsx`, `packages/shared/src/mapsLink.ts` (+ test) · **Tamaño:** M

**Resultado (2026-12-11):**
- **Pantalla:** `/sucursales` del panel ("Sucursales y horario"), enlazada desde el inicio.
  - Una tarjeta por sucursal con su dirección, cómo encontrarla, el horario como sale en la página y si tiene pin. Las escondidas dicen "No sale en la página". Las flechas cambian el orden y se guardan solas.
  - Tocar la tarjeta abre una hoja con nombre, dirección, "Cómo encontrarla", el pin del mapa, el horario y "Sale en la página". Todo se guarda junto con "Guardar".
  - "Quitar sucursal" pide confirmación y no aparece si solo queda una. El servidor tampoco deja quitar la última (409).
- **Pin del mapa:**
  - Se pega el link que da "Compartir" en Google Maps, o las coordenadas. Los links largos y las coordenadas se leen en el navegador. Los cortos (`maps.app.goo.gl`, `goo.gl/maps`) los resuelve el panel en `POST /api/sucursales/pin`, que no guarda nada.
  - Para que el Worker no pida cualquier dirección, solo consulta hosts de links cortos, sin seguir redirecciones por su cuenta (máximo 3 saltos, 6 s cada uno), y lee el destino sin descargar la página.
  - Orden al leer un link: el destino o la búsqueda (`destination`, `q`, `ll`…), luego el último `!3d…!4d…` (el lugar marcado), luego `lat,lng` en la ruta y al final el centro `@lat,lng`.
  - Un link a un negocio con nombre a veces no trae el punto; el mensaje explica cómo sacar el del pin.
  - La vista previa usa el mismo mapa que la página (`mapaEmbebido`, ahora compartido con el sitio). Sin pin, el mapa busca la dirección (más ", Hermosillo, Sonora") o lo que se escriba en "Sin pin, el mapa busca".
- **Horario:**
  - Siete renglones de lunes a domingo, cada uno con palomita y dos horas. Si cierra a una hora menor que la de abrir, es después de medianoche y se dice así ("Cierra a las 2 a.m. del sábado").
  - Si falta una hora o abre y cierra a la misma, el error sale en ese día y el foco va ahí. Un botón copia las horas del primer día abierto a los demás.
  - Sin ningún día abierto aparece "Sin horario, tu página dice" (por ejemplo, "Pregunta el horario por WhatsApp").
- **API:** `GET/POST /api/sucursales`, `PUT/DELETE /api/sucursales/:id`, `PUT /api/sucursales/orden` y `POST /api/sucursales/pin`, con la lógica en `apps/admin/src/lib/sucursales.ts`. El parser de links está en `packages/shared/src/maps-link.ts`.
  - Datos y horario se guardan en un solo batch. Al quitar una sucursal se van con ella su horario y sus avisos.
- **Pruebas:**
  - 10 del parser con URLs reales, incluida la redirección de un link corto. 16 de sucursales contra SQLite con el seed real, entre ellas "Abierto ahora" después de editar y el cierre después de medianoche. 7 del horario del formulario.
  - 5 de integración contra el Worker compilado: acceso, origen, pin de un link largo, un link a una IP interna rechazado y la página sin base.
- **E2E (375×812, local):**
  - Link corto real: pin exacto. Link de otro sitio: mensaje claro y el pin anterior se queda. Link `@lat,lng`: pin al instante, sin ir al servidor.
  - Viernes de 9:00 a 15:00 en San Javier: al recargar, el sitio pasó de "Cerrado · Abre hoy a las 7 p.m." a "Abierto ahora · Cierra a las 3 p.m.".
  - Agregar una sucursal, subirla al primer lugar ("Abierto ahora" la siguió), esconderla (desapareció del sitio) y quitarla. Los datos locales se restauraron con el seed.

### T17 · Avisos del día
**Qué:** avisos como "Hoy no abrimos", "Hoy abrimos a las 8" o "Hoy estamos en…", por sucursal o para todas, con fecha de fin automática.

**Aceptación:**
- [x] El aviso sale arriba en el sitio y cambia el estado.
- [x] Al vencer, desaparece solo.

**Verificar:** pruebas con fechas; E2E.

**Depende de:** T11, T3 · **Archivos:** `components/NoticeEditor.tsx`, `components/Notice.astro` · **Tamaño:** S

**Resultado (2026-12-11):**
- **Pantalla:** `/avisos` del panel ("Avisos del día"), enlazada desde el inicio.
  - Arriba, los avisos puestos: cuándo aplican, dónde, qué le hacen al horario y cuándo se quitan solos. "Quitar aviso" pide confirmación.
  - Abajo, "Poner un aviso": ¿Qué pasa? (No abrimos / Abrimos con otro horario / Otro aviso), ¿Cuándo? (Hoy / Mañana / Otros días) y, con varias sucursales, ¿En qué sucursal? Lo más común ya viene escogido: "No abrimos", hoy, todas.
  - El texto se propone solo ("No abrimos", "Abrimos de 8 p.m. a 1 a.m.") hasta que el dueño lo cambia. Las horas propuestas son las de siempre de esa sucursal ese día.
  - Una muestra enseña la franja tal como sale en la página y cómo cambia "Abierto ahora".
  - Con "Otros días", la fecha de fin sigue a la de inicio para no quedar antes.
  - Máximo 6 avisos a la vez; con 6, el formulario explica que hay que quitar uno.
- **Cuándo sale:** desde que se pone hasta su último día. El texto no dice el día: la página calcula la etiqueta al servirse ("Hoy", "Mañana", "El sábado", "Del 24 al 26 de diciembre"), así un aviso puesto la víspera no dice "mañana" cuando ya es hoy (`cuandoAviso` en `packages/shared/src/avisos.ts`).
- **Sitio:**
  - Franja hasta arriba del inicio, antes del logo: una pincelada mostaza por aviso, como letrero pintado, con la sucursal si hay varias. Va dentro del hero, así las fotos siguen asomando en el cel.
  - La tarjeta de cada sucursal en "¿Dónde nos encuentras?" repite sus avisos.
  - "No abrimos" pone "Hoy no abrimos" en el estado; "otro horario" cambia "Abierto ahora" esos días; los de una sucursal escondida no se anuncian.
- **Arreglo de paso:** el sitio pedía solo los avisos de hoy en adelante, así que a las 12:30 a.m. un aviso de ayer con cierre a la 1 ya no contaba y decía "Cerrado". Ahora también lee los de ayer, solo para el horario.
- **API:** `GET/POST /api/avisos` y `DELETE /api/avisos/:id` (`apps/admin/src/lib/avisos.ts`). Revisa mensaje, horas, fechas (no pasadas, hasta un año adelante) y que la sucursal exista y salga en la página. Al poner uno se borran los vencidos.
- **Pruebas:**
  - 18 de las etiquetas y la lista visible, con fechas (incluye cambio de año y el aviso de la víspera). 11 del panel contra SQLite con el seed real, revisando la franja y "Abierto ahora" (madrugada incluida). 1 nueva del seed. 8 de los cálculos de la pantalla.
  - 4 de integración contra el Worker compilado: acceso, origen, errores por campo en español y la página sin base.
- **E2E (375×812 y compu, local):**
  - "Abrimos con otro horario" en San Javier de 8 p.m. a 1 a.m.: franja "HOY · SAN JAVIER", estado "Cerrado · Abre hoy a las 8 p.m." y la línea en su tarjeta.
  - "No abrimos" para todas: el estado pasó a "Hoy no abrimos · Abre mañana a las 7 p.m.". Al quitarlo, volvió.
  - Un aviso que terminó ayer, metido directo en la base, no salió en la página ni en el panel. Con 6 avisos el formulario se esconde y el servidor responde 409. Datos locales restaurados con el seed.

### T18 · Eventos
**Qué:** editar los nombres y descripciones de los paquetes, la tabla de precios por cantidad y las listas "cada dogo incluye", "en la barra" y "costo extra", más la foto del panel "Incluye" y las preguntas de `/eventos` (ajuste `settings → events`, ver T9).

**Aceptación:**
- [x] El cotizador usa los precios nuevos.
- [x] Agregar una cantidad (por ejemplo, 250) crea su columna.

**Verificar:** E2E.

**Depende de:** T11 · **Archivos:** `components/EventsEditor.tsx`, `pages/api/events/*` · **Tamaño:** M

**Resultado (2026-12-16):**
- **Pantalla:** `/eventos` del panel, enlazada desde el inicio, con saltos a Precios, Lo que incluye, Texto y ocasiones y Preguntas, y un botón a la página de eventos del sitio.
  - **Precios:** la misma tabla que ve el cliente (renglones por cantidad, columnas por paquete). Al tocar un renglón se cambian sus precios.
    - "+ Agregar cantidad" pide cuántos dogos y el precio de cada paquete; vacío quiere decir que ese paquete no se ofrece. Debajo de cada precio sale cuánto queda por dogo, así un cero de más ("$380 c/u") se nota antes de guardar.
    - "Quitar N dogos" pide confirmación. No deja quitar una cantidad si un paquete se quedaría sin precios.
  - **Paquetes:** nombre, qué incluye, precio por cantidad y "Lugar en la tabla" (el 1 va a la izquierda en la tabla y arriba en el cotizador). "+ Nuevo paquete" y "Borrar paquete", con confirmación, mientras quede al menos uno. Máximo 6 paquetes y 12 cantidades.
  - **Listas** ("Cada dogo incluye", "En la barra", "Con costo extra", "Lo que llevamos", "Para qué ocasiones"):
    - Un renglón por cosa. Enter agrega y ✕ quita; "Cambiar el orden" muestra las flechas, así los renglones quedan anchos en el cel.
    - No acepta repetidas. Máximo 30. Una lista vacía esconde esa parte de la página.
  - **Foto del panel "Incluye":** se escoge de las fotos guardadas, o "Sin foto".
  - **Texto de arriba:** hasta 240 letras.
  - **Preguntas:** agregar, cambiar, ordenar con flechas y borrar con confirmación. Máximo 12. Sin preguntas, esa parte no sale en la página.
- **Lo que se comparte con otras pantallas:**
  - `ElegirFoto` pasó a `components/comun/`.
  - Los estilos de saltos, fotos, chips y textarea pasaron a `formularios.css`.
- **Arreglo de paso:** con 4 paquetes, los textos para lector de pantalla de la tabla se salían de la caja deslizable y ensanchaban toda la página en el cel (407 px en una pantalla de 375). Con `position: relative` en la caja, ya solo se desliza la tabla.
- **API** (`apps/admin/src/lib/eventos.ts`):
  - `GET /api/eventos`.
  - `PUT /api/eventos/paquetes`: la tabla completa en su orden. Si alguien más cambió los paquetes mientras tanto, responde 409.
  - `PUT /api/eventos/listas/:tipo`, `PUT /api/eventos/texto`, `PUT /api/eventos/foto` y `PUT /api/eventos/preguntas`.
  - Todo responde con los errores por campo en español.
- **Pruebas:**
  - 13 contra SQLite con el seed real. Entre ellas, el cotizador (`quoteEvent`) con un precio nuevo, y 250 agregado: sale en las cantidades y cotiza 8,250 / 9,500 / no se ofrece.
  - 11 de la lógica de la tabla (precios, cantidades, lugar de cada paquete, listas).
  - 5 de integración contra el Worker compilado: acceso, origen, errores en español, una lista que no existe y la página sin base.
- **E2E (375×812 y compu, local):**
  - Agregué 250 dogos (Paquete 1 en $8,250, Paquete 2 en $9,500, Paquete 3 sin ofrecer). En `/eventos` del sitio salió el 250 en el cotizador y como renglón nuevo de la tabla, con "—" en Paquete 3. Con 250 escogido, el Paquete 3 queda desactivado y WhatsApp lleva "Paquete 2 … para 250 dogos, $9,500".
  - Cambié el Paquete 2 de 100 dogos a $3,990: la tabla del sitio dice "$3,990 · $40 c/u".
  - Un paquete nuevo en el lugar 1 salió primero, y al borrarlo se fue. El Paquete 3 movido al lugar 1 salió primero en el cotizador y en la tabla.
  - La lista de la barra, el texto de arriba, la foto y una pregunta salieron en el sitio igual que en el panel, sin errores en la consola.
  - Datos locales restaurados con el seed.

### T19 · PWA y pulido del panel en el celular
**Qué:** manifest e instalación, botones grandes para el pulgar, estados de "guardando" y "guardado", deshacer al borrar y prueba con datos extremos.

**Aceptación:**
- [x] Se instala en Android y iOS. *(Chrome no encuentra errores de instalación; la prueba en un cel de verdad queda para el punto de control F3.)*
- [x] `break-ui` no encuentra roturas.
- [x] Accesibilidad ≥ 95.

**Verificar:** Lighthouse del panel; E2E completo.

**Depende de:** T12–T18 · **Archivos:** `apps/admin/public/manifest.webmanifest`, estilos · **Tamaño:** S · **Skills:** `break-ui`, `web-design-guidelines`

**Resultado (2026-12-16):**
- **Instalar el panel como app:**
  - El manifest es la ruta `pages/manifest.webmanifest.ts`, no un archivo fijo. Así lleva el nombre del negocio ("Panel de …") y el logo que el dueño subió (íconos de 180 y 512).
  - Abre sin la barra del navegador y trae atajos a Avisos, Menú y Eventos.
  - Va detrás de Access como todo el panel. El layout lo pide con la sesión (`crossorigin="use-credentials"`); sin eso, Access lo mandaría a iniciar sesión.
  - Para iPhone: `apple-touch-icon` de 180, las etiquetas de app y `theme-color`.
  - Sin service worker, a propósito: no hay nada útil sin internet, y uno con caché podría enseñar precios viejos o estorbarle a Access.
  - Chrome (`Page.getInstallabilityErrors`) no encuentra ningún error de instalación.
- **Guardando y guardado** (`components/comun/useGuardado.ts`):
  - Los cambios se mandan en fila, uno tras otro. "Guardando…" solo aparece si tarda más de 0.7 s, y luego sale "✓ … guardado".
  - Si algo falla, el aviso dice qué pasó y ofrece "Recargar". Las llamadas se rinden a los 30 s (a los 120 s si suben una foto).
  - Si una pantalla no puede leer sus datos, lo dice y ofrece "Recargar" (`NoPudeLeer.astro`).
- **Deshacer al borrar** (preguntar y además deshacer, como se pidió):
  - Primero pide confirmar. Luego lo quita de la pantalla y ofrece "Deshacer" durante 8 s; el servidor solo recibe el borrado al terminar ese tiempo.
  - Si se hace otro cambio antes, primero se manda el borrado pendiente. Si se sale de la página, se manda igual (`keepalive`).
  - Funciona en avisos, sucursales, productos, categorías, paquetes, cantidades, preguntas y fotos.
- **Botones para el pulgar:** revisé cada botón, campo y enlace de las 8 pantallas y sus hojas: todos miden 44 px o más. Lo único más chico es un enlace dentro de un párrafo, que está bien para texto.
- **Datos extremos (`break-ui`):**
  - `npm run seed -- --peor-caso` carga en la base local datos al límite de cada esquema: nombres largos, un URL pegado como dirección, 30 salsas, precios de $0 y $99,999, 1,000 dogos, 6 avisos, 12 preguntas, 15 fotos y el almacenamiento casi lleno. Con `--remote` se niega: nunca va a Cloudflare.
  - Probado a 320 y 375 px, y con la letra al 130 %. Arreglé:
    - "Salir" se salía de la pantalla con un nombre largo.
    - Una categoría de 40 letras tapaba los demás saltos; ahora se corta con "…".
    - Un URL pegado como dirección ensanchaba la página.
    - La vista previa de la pestaña en `/negocio` desbordaba.
    - Los textos largos (aviso, descripción, qué incluye, pregunta, texto de la foto, dirección, referencia, nota del horario, búsqueda del mapa) eran de un renglón; ahora crecen al escribir y Enter guarda.
    - Al llegar a 30 opciones, la categoría lo dice en vez de dejar agregar una que el servidor rechaza.
    - Las cantidades grandes salen como "1,000" en el panel, el sitio y el mensaje de WhatsApp (`formatCantidad`).
    - Con todas las sucursales ocultas, el inicio del panel lo dice en vez de enseñar una caja vacía.
  - No hay mensaje para "cero paquetes" ni "cero sucursales": la API no deja llegar ahí.
- **Revisión con `web-design-guidelines`:**
  - Enlace "Saltar al contenido".
  - Lo enfocado ya no queda bajo la barra pegada, ni bajo el título de la hoja.
  - El botón responde al primer toque (sin la espera del doble toque) y los botones tienen efecto al pasar el mouse.
  - Al guardar con errores, el foco va al primer campo marcado.
  - Si se escribió algo en una hoja y se cierra o recarga la página, el navegador pregunta antes.
- **Lighthouse 13.8.0 (celular), accesibilidad:** 100 en las 8 pantallas.
- **Pruebas:**
  - 3 de integración del manifest: sin sesión no se entrega (403); con sesión es instalable aun sin base; el panel lo pide con la sesión.
  - El peor caso entra a la base y el sitio lo lee.
  - `formatCantidad`, y el mensaje de WhatsApp con 1,000 dogos.
  - Panel: 259 pruebas. Todo el repo: 383. Lint y tipos limpios.
- **E2E (375×812, local, panel → sitio):**
  - Puse un aviso y salió en la página. Al quitarlo con "Deshacer", siguió en la página 9 s después. Quitado sin deshacer, desapareció.
  - El Sencillo a $47 salió en el menú del sitio.
  - San Javier oculta desapareció de la página y volvió al mostrarla.
  - El Paquete 1 de 60 dogos a $2,210 salió en el cotizador.
  - Fotos, Fotos del inicio, Logo y datos e Inicio abren sin errores en la consola. Datos locales restaurados con el seed.

### ✅ Punto de control F3: tu amigo prueba el panel
- [x] Todo lo de D11 se edita desde el panel. *(El video, lo último que faltaba, quedó en la T22.)*
- [ ] Él entra con su correo y ajusta precios, fotos, horario y logo.

**Avance (2026-12-28):**
- **Revisión de D11, campo por campo** (cada tabla y ajuste contra lo que escribe el panel, y los textos fijos del sitio):
  - Ya se editaban el logo, las sucursales (dirección, pin y horario), el menú y los precios, los eventos, las fotos, la forma del carrusel, los avisos, el WhatsApp y las redes.
  - Faltaban dos textos que sí salen en el sitio: la **nota del menú** y el de **"Servicio a domicilio"**. Ya se cambian en "Logo y datos". El segundo depende de algo que el dueño no ha confirmado: hasta dónde lleva.
  - El **video** faltaba y ya quedó en la T22. Las reseñas (T20) no son parte de D11.
  - Se queda fijo a propósito: los pasos de "Cómo apartas tu fecha", que explican cómo usar el cotizador.
- **Pruebas:** 2 nuevas (llegan al sitio sin tocar el texto de eventos; no aceptan vacío ni más letras del tope). En el navegador, los dos textos cambiados en el panel salieron en la página.
- **Lo que tiene hoy la base publicada:** Los Viñedos sin horario, las dos sucursales sin pin exacto, sin Facebook ni TikTok, sin preguntas de eventos y con el logo provisional.
- **Para la prueba:** guía, mensaje para copiar y cómo regresar los datos en [`docs/prueba-del-panel.md`](../docs/prueba-del-panel.md).
- **Falta:** agregar su correo en Access y que haga la prueba en su cel, incluida la instalación (pendiente de la T19).

---

## F4 · Extras

### T20 · Reseñas
**Qué:** reseñas elegidas en el panel (texto, nombre y fuente) con link a la ficha de Google Maps. No se inventa ninguna reseña.

**Aceptación:**
- [x] Sin reseñas, la sección no aparece.

**Depende de:** T11 · **Tamaño:** S

**Resultado (2026-12-28):**
- **En el panel, "Reseñas":** poner, cambiar, ordenar y borrar (con Deshacer), hasta 9. Cada una lleva de dónde es (Google Maps, Facebook, Instagram, o en persona o WhatsApp), lo que dice, quién la escribió y, si quiere, su link.
- **Las estrellas solo se piden en las de Google.** En las demás nadie puso estrellas, así que ni se preguntan ni salen. La columna `rating` no acepta vacío: ahí se guarda un valor que no se lee nunca.
- **La ficha de Google Maps:** el dueño pega lo que da "Compartir" y sale el botón "Ver más reseñas en Google Maps". Se guarda en `settings.business.googleMaps`, sin cambios al esquema de D1. Solo acepta links de Google Maps.
- **En el inicio, "Ya se dieron un Gustito":** cada reseña va en una servilleta con su chorrito de mostaza, entre las ubicaciones y el servicio a domicilio. En el cel, con tres o más, se deslizan de lado.
- **No se publicó ninguna.** Las tres frases anotadas en el SPEC están recortadas y sin nombre: hay que copiarlas completas de Google.
- **De paso, en el panel:** un link largo ya no ensancha la pantalla (pasaba en cualquier campo de texto largo) y el rojo de las letras ya cumple el contraste.
- **Pruebas:** 19 nuevas en la raíz (494 en total) y 3 de acceso contra el Worker. En el navegador: el recorrido del dueño completo, con 0, 1, 2, 3 y 9 reseñas, y datos extremos a 320, 375, 820 y 1280 px. axe no encuentra fallas en el sitio ni en el panel.

### T21 · Pedido por WhatsApp
**Qué:** isla de pedido: elegir productos y cantidades, "para recoger" o "a domicilio" (pide dirección) y sucursal; arma el mensaje de WhatsApp (D10).

**Aceptación:**
- [x] El mensaje lleva productos, total, modalidad y dirección.
- [x] Funciona con el pulgar en el celular. *(Probado en Chrome a 320 y 375 px; falta con un cel de verdad.)*

**Verificar:** pruebas del mensaje; E2E.

**Depende de:** T8, T3 · **Tamaño:** M

**Resultado (2026-12-28):**
- **Se arma en el mismo menú.** Cada producto trae un **+**; con el switch en "Con papas" lo agrega con papas. "Pedir" abre la hoja "Tu pedido", hecha como una comanda de papel, y dice cuántas cosas llevas.
- **En la hoja:** cantidades, "Con papas +$10", salsas (se pueden escoger varias), nota opcional, "Para recoger" o "A domicilio" y el total.
  - **Para recoger** pide la sucursal y no la escoge sola, para que nadie llegue a la equivocada. Dice si está abierta. Con una sola sucursal no pregunta.
  - **A domicilio** pide la dirección y enseña el texto que el dueño escribe en el panel. No pide sucursal: esa la decide el negocio.
- **El mensaje** va agrupado por categoría, porque hay nombres que solos no dicen qué son ("Orden" es de papas). A domicilio pregunta "¿Llegan hasta ahí? ¿Tiene costo el envío?", porque la zona y el costo no están confirmados.
- **Nada que mantener aparte:** productos, precios, salsas, sucursales y horarios salen de lo que ya se edita en el panel.
- **Se guarda solo en la pestaña** (`sessionStorage`, 6 horas), por si se recarga al volver de WhatsApp. La dirección no se manda a ningún servidor del sitio. Al volver ofrece vaciarlo; no lo borra solo, porque en WhatsApp todavía falta mandarlo.
- **Topes:** 50 de cada producto y 30 productos distintos, para que el mensaje quepa en el link.
- **Sin JavaScript** los + no salen y "Pedir" abre WhatsApp como antes.
- **Sin React:** es un script chico, como el cotizador, para no cargarle la librería a la página.
- **Pruebas:** 22 nuevas (`packages/shared/src/pedido.test.ts`); pasan las 475 de la raíz. En el navegador: pedir para recoger y a domicilio, errores, volver de WhatsApp, vaciar y recuperar, teclado, movimiento reducido y datos extremos a 320 y 375 px. axe no encuentra fallas en el menú ni en la hoja.

### T22 · Video
**Qué:** subir MP4 corto (≤ 60 s y ≤ 50 MB), con miniatura generada en el navegador; se muestra en bucle y en silencio. Spike aparte: transcodificar con WebCodecs.

**Aceptación:**
- [x] Un video del celular dentro del límite se publica. *(Probado en Chrome con videos hechos como los de iPhone, Android y WhatsApp; falta con un cel de verdad.)*
- [x] Uno fuera del límite da un mensaje claro.

**Depende de:** T13 · **Tamaño:** M

**Resultado (2026-12-28):** decisiones y porqués en [ADR 0003](../docs/decisions/0003-video.md).
- **El spike salió bien, así que la conversión entró en la tarea.** Con la librería gratuita Mediabunny, aprobada por el usuario, el video se convierte en el cel antes de subirlo:
  - Queda en MP4 H.264, 720p y 30 cuadros como mucho, sin sonido, sin ubicación del GPS y ya derecho.
  - Un video como los de iPhone (HEVC, 6.1 MB) quedó en 1.7 MB; uno en 4K a 60 cuadros, de 31.1 a 1.4 MB. También convirtió uno HDR.
  - El que ya viene ligero, como los de WhatsApp, no se vuelve a comprimir.
  - Si el navegador no puede convertir, solo acepta uno que ya venga en H.264; si no, explica qué hacer.
- **Límites:** 60 s (con medio segundo de gracia), 500 MB el original y 50 MB lo que se sube. Los revisan la pantalla y el servidor.
- **En el panel:**
  - "Fotos" ahora es "Fotos y videos", con su botón "Subir un video", barra de avance al preparar y al subir, y vista previa. Se puede cancelar.
  - Antes de mandar el video, pregunta al servidor si se puede (`/api/videos/revisar`): si ya no cabe, no gasta datos.
  - Se puede poner en el carrusel desde ahí. En Fotos del inicio se ordena y se quita igual que una foto, con una marca ▶.
- **En el servidor:** el video va directo de la petición a R2, sin juntarse en la memoria del Worker. Ya guardado se lee su principio (`lib/mp4.ts`): si no es MP4 H.264 o se pasa del límite, se borra.
- **En la página:** es una foto más del carrusel hasta que se asoma en pantalla; entonces corre en bucle y sin sonido. Obedece la pausa y no corre con movimiento reducido ni con ahorro de datos.
- **`/media/*` ahora manda archivos por pedazos** (Range → 206), que Safari de iPhone pide para reproducir video.
- **Error encontrado y corregido:** la tarjeta del video salía más alta que las de foto (362 px contra 269).
- **Pruebas:** pasan las 453 de la raíz y las 317 del panel, que incluyen al Worker compilado. En el navegador: subir, editar, ordenar, borrar, cancelar a la mitad, 49 MB aceptados y 52 MB rechazados.
- **Falta:** probarlo con un iPhone y un Android de verdad, en el punto de control F3.

---

## F5 · Lanzamiento

### T23 · SEO local
**Qué:** títulos, descripciones, imagen para compartir (OG), JSON-LD `FoodEstablishment` con las sucursales y el horario desde D1, `sitemap.xml` y `robots.txt`.

**Aceptación:**
- [x] Pasa la prueba de resultados enriquecidos de Google. *(Los datos son válidos. La prueba también avisa que la página no se puede indexar: es el `noindex`, que se quita en la T25.)*
- [x] SEO = 100 en Lighthouse. *(Medido con `INDEXAR` en "si"; publicado marca menos por el `noindex`.)*

**Depende de:** T10 · **Tamaño:** S · **Skills:** `shipping-and-launch`

**Resultado (2026-12-29):**
- **Datos para Google (JSON-LD):** el sitio, el negocio y una ficha por sucursal con dirección, teléfono, horario, avisos que lo cambian, rango de precios, menú y fotos. Todo sale de D1; lo que el dueño no ha capturado no va (hoy, el horario de Los Viñedos y los dos pines). Se usa `FastFoodRestaurant`, el tipo más específico de `FoodEstablishment`.
- **Las reseñas no van en los datos:** Google no acepta estrellas que un negocio publica de sí mismo.
- **Título y descripción:** "Hot Dog's El Gustito · Dogos estilo Sonora en Hermosillo". La descripción es la frase de arriba del panel y, si cabe, lo que hay en la página.
- **Imagen para compartir:** 1200 × 630, hecha del logo. La arma el panel en el navegador al cambiar el logo y se ve en "Logo y datos". La del logo provisional ya está en R2.
- **`robots.txt`, `sitemap.xml` y dirección canónica.** `SITIO_URL` e `INDEXAR` (`apps/web/wrangler.jsonc`) controlan todo; las vistas previas por rama nunca se indexan. Cómo abrirlo: `docs/deploy.md`.
- **Pruebas:** 20 nuevas en la raíz (514 en total). Lighthouse del inicio en celular, ya compilado y en local: 100 en las cuatro categorías; `/eventos`, SEO 100. Validador de schema.org: 0 errores y 0 avisos. Google: las dos sucursales sin observaciones.
- **Falta:** ver la imagen en un chat real de WhatsApp.

### T24 · CI, README y ADRs
**Qué:** GitHub Actions (lint, test, build, E2E y Lighthouse CI en cada PR) y un README de portafolio con capturas, demo y decisiones; ADRs completos.

**Aceptación:**
- [x] La CI está en verde en `main`.
- [x] El README explica la arquitectura en menos de 2 minutos de lectura. *(Menos de 1 minuto; todo el README, unos 2 y medio.)*

**Depende de:** T19 · **Tamaño:** M · **Skills:** `ci-cd-and-automation`, `documentation-and-adrs`

**Resultado (2026-12-29):**
- **CI en GitHub Actions**, en cada PR y en cada push a `main`: lint, tipos y pruebas; panel contra el Worker compilado; recorridos en el navegador; Lighthouse. Van a la vez y tardan minuto y medio. No usa secretos. Aún no se ha abierto un PR que la estrene.
- **Recorridos con Playwright** (`npm run e2e`, 30 pruebas en celular y computadora): ver el menú, mandar un pedido, cotizar, cambiar un precio en el panel y verlo en la página, subir una foto, accesibilidad y nada que se salga de la pantalla. Corren contra los dos Workers compilados, con el acceso de Cloudflare simulado.
- **Fallas que encontró, ya corregidas:** en laptops de pantalla baja las fotos del inicio tapaban "Pedir por WhatsApp" y "Ver el menú"; "Gustito!" tenía poco contraste en computadora; con movimiento reducido, la tira de fotos no se podía recorrer con el teclado.
- **Seed:** crea las tablas si faltan, tarda unos 7 segundos en vez de casi un minuto y trae dibujos con los colores de la marca para quien no tiene las fotos.
- **README** con capturas, diagrama y decisiones; sus instrucciones se probaron en un clon limpio. **ADRs nuevos:** 0004 a 0007.
- **Pendiente:** la CI avisa pero no detiene la publicación (ADR 0007). `npm audit` marca 6 vulnerabilidades en `svgo`, que solo se usa al compilar; se quitan cuando Astro lo actualice.

### T25 · Lanzamiento
**Qué:** quitar el `noindex` (`INDEXAR` en `apps/web/wrangler.jsonc`, ver `docs/deploy.md`); dominio propio si el dueño lo quiere (es un gasto: se pregunta antes); alta en Search Console y link en su ficha de Google Maps.

**Aceptación:**
- [ ] Se cumplen los criterios de éxito del SPEC §11.

**Avance (2026-12-29): todo listo, falta el visto bueno del dueño.** Él todavía no ve la página, así que sigue cerrada a Google (`INDEXAR` en `"no"`) y con la dirección gratis de `workers.dev`.
- **Páginas de error propias:** la 404 salía en inglés y sin la marca, y no había 500. Ya son nuestras, en español y con una salida. La 500 no lee la base ni las fotos; se probó con una base vacía.
- **Cabeceras de seguridad** en todo lo que contesta el Worker del sitio (CSP básica, HSTS, `nosniff`, `Referrer-Policy`, `Permissions-Policy`).
- **Pasos para abrir, comprobar y dar marcha atrás:** en `docs/deploy.md`.
- **SPEC §11:** 6 de 10 criterios cumplidos con evidencia. Faltan: verla en un Android de verdad, que el dueño cambie un precio y suba una foto solo, confirmar el costo de $0 en la facturación de Cloudflare y que salga en Google.
- **Para abrirla:** su visto bueno, precios y menú confirmados y el horario de Los Viñedos.

**Depende de:** T23, T24 y el visto bueno del dueño · **Tamaño:** S
