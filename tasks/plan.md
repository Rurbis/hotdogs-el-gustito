# Plan de construcción: Hot Dog's El Gustito

> Fase 2 del [SPEC](../SPEC.md). Tareas con criterios de aceptación en [`todo.md`](todo.md).
> Estado: **APROBADO** (2026-12-07). En curso: T1.

## Resumen

Convertir el prototipo `design/v2` (un HTML estático) en el sitio real:

- **Sitio público:** Astro en un Worker de Cloudflare (`gustito-web`) que lee el contenido de D1 y las fotos de R2.
- **Panel del dueño:** un segundo Worker (`gustito-admin`), protegido con Cloudflare Access, desde donde se edita **todo** (D11): logo, sucursales con horario y pin del mapa, menú y precios, paquetes de eventos, fotos y videos, forma del carrusel, avisos, WhatsApp y redes.
- **Datos de arranque:** el sitio empieza con los datos provisionales de hoy (seed) y el dueño los corrige desde su celular.

**Se publica desde el día 1:**
- Cada tarea termina con un commit en GitHub.
- Cada push se publica solo en una vista previa en `*.workers.dev` que se puede compartir.
- Esa vista previa no se indexa en Google (`noindex`) hasta el lanzamiento.

## Decisiones de arquitectura

| # | Decisión | Por qué |
|---|---|---|
| A1 | **Monorepo con npm workspaces**: `apps/web`, `apps/admin`, `packages/shared`, `db/` | Como en SPEC §7. La lógica compartida (horario, cotizador, WhatsApp, validación) se prueba una vez y la usan los dos Workers. |
| A2 | **CSS propio con los tokens de `DESIGN.md`**, sin Tailwind | La v2 ya está en CSS con tokens; portarla tal cual es directo. Tailwind obligaría a reescribirla. |
| A3 | **Movimiento con CSS + WAAPI, como la v2**, sin GSAP ni Lenis *(aprobado; cambia D2)* | Toda la v2 se mueve sin librerías. Quitarlas ahorra peso y ayuda a llegar a Rendimiento ≥ 90. Lenis además cambia el scroll nativo. Si una tarea futura las necesita, se agregan entonces. |
| A4 | **Sitio público renderizado en el servidor (SSR) que lee D1 en cada visita**, con una sola consulta en lote | Así lo que guarda el dueño se ve **al instante**, sin rebuild ni purgar caché. D1 gratis da 5 M lecturas al día, de sobra. Si hiciera falta, después se agrega caché. |
| A5 | **Fotos en R2**: el panel las comprime en el navegador a 3 tamaños (WebP, o JPEG si el navegador no codifica WebP, como Safari en iPhone) y el sitio las sirve en `/media/*` con caché larga (nombres con hash) | Es la decisión del SPEC (§4) con el respaldo para iPhone. |
| A6 | **Video en dos pasos**: primero MP4 corto con límite de tamaño y duración, y la miniatura se genera en el navegador. La transcodificación con WebCodecs queda como spike aparte. | El SPEC marca el video como el punto más riesgoso; así no bloquea lo demás. |
| A7 | **Mapa con el embed de Google Maps sin API key.** El pin se guarda como "dirección para Maps" y, opcional, coordenadas que salen del link de Google Maps que pegue el dueño. | Es gratis y ya funciona en la v2. Si Google lo rompe, queda el botón "Cómo llegar". |
| A8 | **Panel con Astro + islas de React**, PWA instalable, pensado para celular | Como en SPEC D1 y §5. |
| A9 | **Seguridad del panel**: Access protege todo el Worker y además la API verifica el JWT `Cf-Access-Jwt-Assertion` (con `jose`) y revisa el `Origin` en las escrituras. En local hay un bypass que solo existe en `.dev.vars`. **El Worker del panel nunca se despliega sin Access.** | Defensa en profundidad (SPEC D4 y §4). |
| A10 | **Publicación continua con Cloudflare Workers Builds**: se conecta el repo de GitHub en el panel de Cloudflare y cada push se despliega solo. Las ramas generan URLs de vista previa. | Pedido el 2026-12-07: ir publicando para compartir la página y dejar historial en GitHub. Con Workers Builds no hay que crear ni guardar tokens de API. |
| A11 | **Historial limpio**: un commit por tarea (o varios pequeños), con mensajes en español en formato convencional (`feat:`, `fix:`, `docs:`). Se trabaja en `main` y se usan ramas solo para cambios grandes. | Portafolio: el historial cuenta cómo se construyó. |
| A12 | **Las fotos reales nunca entran al repo.** El seed local las toma de `design/_ref/v2` (ignorada en git) si existe; si no, usa imágenes de demostración. Las fotos de la vista previa se suben a R2. | SPEC §10: no subir fotos originales al repo público. |

## Orden y dependencias

```
F0 Publicar desde el día 1:  T1 repo + monorepo ─▶ T2 primer deploy (vista previa)
                                   │
F1 Base:                     T3 lógica compartida (TDD) ─▶ T4 esquema D1 + seed
                                                              │
F2 Sitio público:            T5 layout + hero ─▶ T6 loader ─▶ T7 carrusel ─▶ T8 menú ─▶ T9 eventos ─▶ T10 ubicaciones + pie
                                                              │
F3 Panel:                    T11 panel + Access ─▶ T12 menú y precios ─▶ T13 fotos (R2) ─▶ T14 fotos del inicio
                                                  ─▶ T15 logo y datos ─▶ T16 sucursales y horario ─▶ T17 avisos ─▶ T18 eventos ─▶ T19 PWA
                                                              │
F4 Extras:                   T20 reseñas · T21 pedido por WhatsApp · T22 video
F5 Lanzamiento:              T23 SEO y datos estructurados ─▶ T24 CI + README + ADRs ─▶ T25 lanzamiento (quitar noindex)
```

- Las tareas de la F2 tocan la misma página, así que van una tras otra.
- En la F3, a partir de la T13, cada sección del panel es independiente y se podría trabajar en paralelo.
- Las tareas más riesgosas van temprano:
  - Deploy y Access: T2 y T11.
  - Compresión en Safari: T13.
  - Video: T22, aislado.

## Puntos de control

| Después de | Qué se revisa |
|---|---|
| **T2** | El link de vista previa abre en tu cel y en el de tu amigo; un push actualiza la página sola. |
| **T4** | `npm test` y `npm run build` en verde; la base local tiene todo el contenido de `docs/contenido-actual.md`. |
| **T10** | El sitio real se ve igual que la v2 en 1440 y 375 px, con datos de D1, y tiene Lighthouse móvil ≥ 90/95/100/95. Revisión `impeccable`. **Se lo pasas a tu amigo.** |
| **T14** | El dueño entra con su correo, cambia un precio en < 1 min y sube una foto en < 2 min (E2E en viewport de celular). Revisión de seguridad. |
| **T19** | Todo lo de D11 es editable. Tu amigo prueba el panel con datos reales. |
| **T25** | Criterios de éxito del SPEC §11 completos. |

## Riesgos

| Riesgo | Impacto | Mitigación |
|---|---|---|
| Cloudflare Access (Zero Trust) puede pedir método de pago al activar el plan gratis | Medio | Se activa en la T11. El panel se construye en local con bypass y el Worker del panel no se publica hasta tener Access. |
| Cambios recientes en Astro y en su adaptador de Cloudflare (por ejemplo, cómo se leen los bindings) | Medio | T1 fija versiones leyendo la documentación oficial (`source-driven-development`). |
| Safari no codifica WebP en canvas | Medio | Respaldo a JPEG calidad 0.82, detectado al vuelo; probado en la T13. |
| El embed de Maps sin key es un endpoint no documentado | Bajo | Siempre está el botón "Cómo llegar". Usar la API oficial pediría key y cuenta de facturación, así que se pregunta antes. |
| Fotos del negocio en una URL pública antes de que el dueño las revise | Bajo | La vista previa lleva `noindex` hasta la T25. Se pregunta antes de subirlas (pregunta abierta 4). |
| Límites gratuitos de Workers, D1 y R2 | Bajo | Se verifican en la T2 con los números actuales y se anotan en un ADR. |

## Decisiones al aprobar (2026-12-07)

1. **Inicio + `/eventos`:** el inicio queda como la v2, y `/eventos` es una página propia con el mismo cotizador y más detalle (anticipo, cobertura, preguntas). Se hace en la T9.
2. **Sin GSAP ni Lenis** (A3).
3. **Repo público `hotdogs-el-gustito`** en GitHub, un commit por tarea, publicación automática con Cloudflare Workers Builds (A10 y A11).
4. **Fotos provisionales de su Instagram en la vista previa**, subidas a R2 (nunca al repo), con `noindex` hasta el lanzamiento.
