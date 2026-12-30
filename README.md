# Hot Dog's El Gustito

[![CI](https://github.com/Rurbis/hotdogs-el-gustito/actions/workflows/ci.yml/badge.svg)](https://github.com/Rurbis/hotdogs-el-gustito/actions/workflows/ci.yml)

Sitio web y panel de administración para un carrito de hot dogs estilo Sonora en Hermosillo. El cliente ve el menú, arma su pedido y lo manda por WhatsApp. El dueño cambia todo desde su celular, sin depender de nadie. Cuesta $0 al mes.

**[Ver el sitio →](https://gustito-web.rurbis.workers.dev)** · Vista previa: todavía no tiene dominio propio ni sale en Google.

![Inicio del sitio en computadora](docs/capturas/inicio.webp)

## Qué hace

**Para el cliente:** menú con precios, pedido por WhatsApp ya escrito, cotizador de eventos, "abierto ahora" por sucursal y mapa.

![En el celular: inicio, menú, pedido y cotizador de eventos](docs/capturas/celular.webp)

**Para el dueño:** precios, lo que se acabó hoy, fotos y videos, horarios, avisos del día, paquetes de eventos, reseñas y logo. Lo que guarda sale en la página al recargarla.

![Panel en el celular: inicio, menú, editar un precio y fotos](docs/capturas/panel.webp)

Las capturas usan dibujos porque las fotos reales son del negocio y no están en este repo.

## Arquitectura

```mermaid
flowchart LR
  cliente([Cliente]) --> web["gustito-web<br/>Astro en un Worker"]
  dueno([Dueño]) --> access{{Cloudflare Access}} --> admin["gustito-admin<br/>Astro + React en un Worker"]
  web -- lee --> d1[(D1<br/>contenido)]
  web -- lee --> r2[(R2<br/>fotos y videos)]
  admin -- escribe --> d1
  admin -- escribe --> r2
  web -. pedido escrito .-> wa([WhatsApp])
```

Son dos Workers que comparten base y fotos. El público solo lee; el panel es el único que escribe. La lógica que usan los dos (horarios, cotizador, mensajes, validación) vive una sola vez en `packages/shared`.

| Decisión | Por qué |
|---|---|
| [Todo en Cloudflare](docs/decisions/0001-cloudflare.md) | Cabe en los planes gratis y se publica con cada push. |
| [El panel verifica quién entra en cada petición](docs/decisions/0002-access.md) | Sin contraseñas, y sigue cerrado aunque Access se apague por error. |
| [El video se convierte en el navegador](docs/decisions/0003-video.md) | El Worker gratis tiene 10 ms de CPU; el celular del dueño, de sobra. |
| [El sitio lee D1 en cada visita](docs/decisions/0004-leer-d1-en-cada-visita.md) | Un precio nuevo se ve al recargar, sin caché que borrar. |
| [Las fotos se achican antes de subir](docs/decisions/0005-fotos.md) | De 5–25 MB a 250 KB, y sin la ubicación del GPS. |
| [Movimiento sin librerías](docs/decisions/0006-movimiento.md) | El inicio carga 13 KB de JavaScript comprimido. |
| [Pruebas contra los Workers compilados](docs/decisions/0007-pruebas-y-ci.md) | Se prueba lo mismo que se publica, con Access incluido. |

## Calidad

Cada push a `main` y cada PR corre en GitHub Actions:

- **Más de 800 pruebas** de lógica y de la API del panel, con Vitest.
- **Recorridos en Chrome** con Playwright: pedir, cotizar, cambiar un precio y verlo en la página, subir una foto. Revisan también accesibilidad y pantallas de 320 px.
- **Lighthouse en celular**, que falla si baja de 90 en rendimiento, 95 en accesibilidad y buenas prácticas, o 100 en SEO. El 2026-12-29 dio 100 / 100 / 100 / 100 en el inicio.

## Correrlo

Necesitas Node.js 24 (mínimo 22.23.4). No hace falta cuenta de Cloudflare.

```sh
git clone https://github.com/Rurbis/hotdogs-el-gustito.git
cd hotdogs-el-gustito
npm install
npm run seed    # crea la base local con datos y dibujos de demostración
npm run dev     # sitio en http://localhost:4322
```

Para el panel, en otra terminal:

```sh
cp apps/admin/.dev.vars.example apps/admin/.dev.vars
npm run dev:admin    # panel en http://localhost:4323
```

| Comando | Qué hace |
|---|---|
| `npm test` | Pruebas de lógica |
| `npm test -w apps/admin` | Compila el panel y prueba acceso y API |
| `npm run e2e` | Compila todo y corre los recorridos (usa el Chrome instalado) |
| `npm run lighthouse` | Compila el sitio y lo mide |
| `npm run lint` · `npm run check` | Estilo y tipos |

## Dónde está cada cosa

```
apps/web/         Sitio público
apps/admin/       Panel del dueño
packages/shared/  Lógica compartida y sus pruebas
db/               Esquema, migraciones y datos de demostración
e2e/              Recorridos en el navegador
design/           Prototipos; el elegido es design/v2
docs/             Decisiones, publicación y guía del panel
```

El proyecto se planeó antes de escribirse: [especificación](SPEC.md), [sistema de diseño](DESIGN.md) y [tareas con su resultado](tasks/todo.md).

La marca, los textos y las fotos son de Hot Dog's El Gustito.
