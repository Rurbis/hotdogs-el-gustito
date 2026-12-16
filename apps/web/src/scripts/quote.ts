/**
 * Cotizador de eventos: cantidad × paquete. El total cuenta hasta el nuevo precio, el sello brinca
 * y el botón "¡Aparta tu fecha!" lleva a WhatsApp con el paquete, la cantidad y el total.
 * Los paquetes llegan en data-paquetes, tal como salen de D1.
 */
import { formatCantidad, formatPesos } from '@gustito/shared/money';
import { pricePerDog, quoteEvent, type EventPackage, type EventQuote } from '@gustito/shared/quote';
import { eventMessage, whatsappLink } from '@gustito/shared/whatsapp';

const REBOTE = 'cubic-bezier(.34,1.56,.64,1)';
const quieto = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

export function iniciarCotizador(form: HTMLFormElement) {
  const raiz = form.closest('.cotiza');
  const paquetes = JSON.parse(form.dataset.paquetes ?? '[]') as EventPackage[];
  const telefono = form.dataset.whatsapp ?? '';
  const total = raiz?.querySelector<HTMLElement>('[data-total]');
  const detalle = raiz?.querySelector<HTMLElement>('[data-detalle]');
  const anuncio = raiz?.querySelector<HTMLElement>('[data-anuncio]');
  const sello = raiz?.querySelector<HTMLElement>('.total__sello');
  const aparta = raiz?.querySelector<HTMLAnchorElement>('.aparta');
  if (!raiz || !total || paquetes.length === 0) return;

  const radios = (nombre: string) => [...form.querySelectorAll<HTMLInputElement>(`input[name="${nombre}"]`)];
  const elegido = (nombre: string) => radios(nombre).find((r) => r.checked);

  let mostrado = 0;
  let cuadro = 0;
  const pintar = (pesos: number) => {
    mostrado = pesos;
    total.textContent = formatPesos(pesos);
  };
  /** El total corre del precio anterior al nuevo, como una caja registradora. */
  const contar = (hasta: number) => {
    cancelAnimationFrame(cuadro);
    if (quieto() || document.hidden || mostrado === 0) return pintar(hasta);
    const desde = mostrado;
    const inicio = performance.now();
    const dura = 560;
    const paso = (ahora: number) => {
      const k = Math.min(1, (ahora - inicio) / dura);
      pintar(Math.round(desde + (hasta - desde) * (1 - (1 - k) ** 3)));
      if (k < 1) cuadro = requestAnimationFrame(paso);
    };
    cuadro = requestAnimationFrame(paso);
  };

  const cotizar = (animar: boolean) => {
    const cantidad = Number(elegido('cantidad')?.value);

    // Cada paquete muestra su precio para esa cantidad; el que no la ofrece se apaga.
    radios('paquete').forEach((radio) => {
      const precio = paquetes[Number(radio.value)]?.prices[cantidad];
      radio.disabled = precio === undefined;
      const em = form.querySelector(`[data-precio="${radio.value}"]`);
      if (em) em.textContent = precio === undefined ? '—' : formatPesos(precio);
    });
    // Si el paquete marcado no ofrece esa cantidad, se pasa al primero que sí.
    if (!elegido('paquete') || elegido('paquete')?.disabled) {
      const otro = radios('paquete').find((r) => !r.disabled);
      if (otro) otro.checked = true;
    }

    const paquete = paquetes[Number(elegido('paquete')?.value)];
    const cotizacion: EventQuote | null = paquete ? quoteEvent(paquete, cantidad) : null;
    if (!cotizacion) return;

    if (detalle)
      detalle.textContent = `${formatCantidad(cantidad)} dogos · ${formatPesos(pricePerDog(cotizacion))} c/u`;
    if (anuncio)
      anuncio.textContent = `Tu evento: ${formatPesos(cotizacion.total)} por ${formatCantidad(cantidad)} dogos con el ${paquete?.name}.`;
    if (aparta) aparta.href = whatsappLink(telefono, eventMessage(cotizacion));

    if (!animar) return pintar(cotizacion.total);
    contar(cotizacion.total);
    if (sello && !quieto())
      sello.animate(
        [
          { transform: 'rotate(-7deg) scale(1)' },
          { transform: 'rotate(-2deg) scale(1.08)' },
          { transform: 'rotate(-7deg) scale(1)' },
        ],
        { duration: 480, easing: REBOTE },
      );
  };

  form.addEventListener('submit', (e) => e.preventDefault());
  form.addEventListener('change', () => cotizar(true));
  cotizar(false);
}
