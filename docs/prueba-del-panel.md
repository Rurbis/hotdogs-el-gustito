# Prueba del panel con el dueño (punto de control F3)

La idea es que el dueño use el panel **solo**, desde su celular, con sus datos de verdad. Lo que no entienda sin ayuda es lo que hay que arreglar.

## Antes de mandarle el mensaje

1. **Dale acceso.** En Cloudflare: **Zero Trust → Access controls → Policies → `Panel El Gustito - correos`**, agrega su correo y guarda. Aplica al momento. Su correo no se escribe en el repo.
2. *(Recomendado)* **Que no pida código cada día.** En **Workers & Pages → `gustito-admin` → Access**, cambia **Session duration** de 24 horas a 1 semana.
3. **Anota la hora en que empieza.** Sirve para regresar los datos si algo sale mal (ver abajo).

## Mensaje para copiar

> Ya puedes mover tu página tú solo desde el cel 🌭
>
> 1. Abre https://gustito-admin.rurbis.workers.dev
> 2. Escribe tu correo. Te llega un código: ponlo y ya entraste.
> 3. Déjalo como app en tu cel:
>    - iPhone (en Safari): botón de compartir → Agregar a inicio.
>    - Android (en Chrome): los tres puntitos → Agregar a la pantalla principal.
>
> Lo que cambies sale en tu página: https://gustito-web.rurbis.workers.dev
> Todavía no sale en Google, así que muévele con confianza.
>
> Porfa revisa esto, en este orden:
> - Sucursales y horario: el horario de Los Viñedos y que las dos direcciones estén bien. También puedes poner el pin exacto del mapa.
> - Menú y precios: que todo siga igual. Quita lo que ya no vendas y agrega lo que falte.
> - Logo y datos: sube tu logo en buena calidad, di hasta dónde llevas a domicilio y pon tu Facebook y TikTok.
> - Eventos: los precios de los paquetes. En Preguntas puedes poner el anticipo, hasta dónde van y con cuánto tiempo se aparta.
> - Fotos y videos: sube una foto y ponla en Fotos del inicio. Luego sube un video corto grabado con tu cel, de 10 a 15 segundos, y míralo en tu página.
> - Avisos del día: pon uno, míralo en tu página y quítalo.
> - Reseñas: copia una de Google tal cual, con su nombre y sus estrellas, y pega el link de tu negocio en Google Maps.
> - Pedidos: pídele a alguien que arme uno en tu página con el + del menú y te lo mande. Dime si te llega claro o si le falta algo.
>
> Si algo no le entiendes, mándame captura.

## Qué observar

| Prueba | Pasa si |
|---|---|
| Entrar con el código | Llega el correo y entra sin ayuda |
| Instalar como app | Abre desde el ícono, con su logo y sin la barra del navegador |
| Volver a entrar desde el ícono | Puede salir por el código a su correo y regresar a ponerlo. En iPhone la app guarda su sesión aparte de Safari, así que pide código otra vez |
| Cambiar un precio | Tarda menos de 1 minuto |
| Subir una foto | Tarda menos de 2 minutos |
| Horario de Los Viñedos | La página deja de decir "Horario por confirmar" |
| Logo | Cambia arriba de la página, en el pie, en la pestaña y en la imagen que sale al mandar el link por WhatsApp |

## Si algo sale mal

Cloudflare guarda los últimos **7 días** de la base (plan gratis, sin costo) y se puede regresar a cualquier minuto. Regresar **borra todo lo que se cambió después**, así que primero se platica con el dueño.

```bash
cd apps/web
npx wrangler d1 time-travel restore gustito-db --timestamp="2026-12-28T20:00:00-07:00"
```

Esto regresa textos, precios, horarios y avisos. **No regresa los archivos** de las fotos ni de los logos que se hayan borrado desde el panel: esos se vuelven a subir.

> Fuente: [Time Travel de D1](https://developers.cloudflare.com/d1/reference/time-travel/) (revisado el 2026-12-28).
