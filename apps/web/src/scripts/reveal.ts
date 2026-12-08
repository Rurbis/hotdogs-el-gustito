/**
 * Entradas al hacer scroll: cada `[data-rev]` recibe `.is-in` cuando su sección asoma.
 * El CSS solo esconde con `html.js`, así que sin este script todo se ve desde el inicio.
 */
export function iniciarEntradas(): void {
  const piezas = [...document.querySelectorAll<HTMLElement>('[data-rev]')];
  const entra = (el: HTMLElement) => el.classList.add('is-in');
  const quieto = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (quieto || !('IntersectionObserver' in window)) {
    piezas.forEach(entra);
    return;
  }

  // Un elemento recortado con clip-path mide cero para el observer: la brocha se observa por su contenedor.
  const grupos = new Map<Element, HTMLElement[]>();
  for (const el of piezas) {
    const blanco = (el.dataset.rev === 'banda' && el.parentElement) || el;
    grupos.set(blanco, [...(grupos.get(blanco) ?? []), el]);
  }
  const io = new IntersectionObserver(
    (entradas) => {
      for (const { isIntersecting, target } of entradas) {
        if (!isIntersecting) continue;
        grupos.get(target)?.forEach(entra);
        io.unobserve(target);
      }
    },
    { rootMargin: '0px 0px -10% 0px' },
  );
  grupos.forEach((_, blanco) => io.observe(blanco));

  // Red de seguridad: lo que ya está en pantalla al terminar de cargar no se queda escondido.
  const revisar = () =>
    piezas.forEach((el) => {
      const r = el.getBoundingClientRect();
      if (r.top < innerHeight && r.bottom > 0) entra(el);
    });
  addEventListener('load', () => setTimeout(revisar, 2600), { once: true });
}
