# Hot Dog's El Gustito

Sitio web y panel de administración para **Hot Dog's El Gustito**, un carrito de hot dogs estilo Sonora en Hermosillo.

> 🚧 **En construcción.** El plan y el avance están en [`tasks/todo.md`](tasks/todo.md).

## Qué es

- **Sitio público:** menú con precios, "abierto ahora" por sucursal, cotizador de eventos, mapa de sucursales y pedido por WhatsApp.
- **Panel del dueño:** desde su celular cambia precios, fotos, horarios, logo y avisos, sin depender de nadie.

## Stack

| Parte | Tecnología |
|---|---|
| Sitio público | [Astro 7](https://astro.build) renderizado en un Cloudflare Worker |
| Datos y fotos | Cloudflare D1 (SQLite) + R2 |
| Panel | Astro + islas de React, protegido con Cloudflare Access |
| Movimiento | CSS + Web Animations API (sin librerías) |
| Pruebas | Vitest + Playwright |

## Estructura

```
apps/web/         Sitio público (Worker "gustito-web")
apps/admin/       Panel del dueño (Worker "gustito-admin", protegido con Cloudflare Access)
packages/shared/  Lógica de negocio compartida y probada
design/           Prototipos de diseño (la dirección elegida es design/v2)
docs/             Contenido y decisiones
tasks/            Plan de construcción y tareas
SPEC.md           Especificación del proyecto
DESIGN.md         Sistema de diseño
```

## Desarrollo

Requiere Node.js 24 (mínimo 22.23.4).

```sh
npm install
npm run seed     # base y fotos de demostración locales
npm run dev      # sitio en http://localhost:4322
npm run dev:admin  # panel en http://localhost:4323 (copia apps/admin/.dev.vars.example a .dev.vars)
npm test         # pruebas
npm test -w apps/admin  # compila el panel y prueba acceso y API contra el Worker en Miniflare
npm run lint     # ESLint + Prettier
npm run check    # tipos
npm run build    # compilación
```

## Contenido

Las fotos reales del negocio **no viven en este repositorio**. El dueño las sube desde el panel a R2. El repo solo trae datos de demostración.
