/**
 * Elegir sucursal: la tarjeta queda marcada, el mapa se tapa con el logo mientras cambia
 * y el botón de la ruta apunta a la nueva. Sin JavaScript se ve la primera sucursal.
 */
export function iniciarMapa(seccion: HTMLElement): void {
  const tarjetas = [...seccion.querySelectorAll<HTMLButtonElement>('button.suc')];
  const mapa = seccion.querySelector<HTMLElement>('.mapa');
  const frame = mapa?.querySelector('iframe');
  const ruta = seccion.querySelector<HTMLAnchorElement>('.ruta');
  const rutaTexto = ruta?.querySelector('span');
  if (!tarjetas.length || !mapa || !frame || !ruta || !rutaTexto) return;

  const quieto = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let pendiente: number | undefined;

  for (const tarjeta of tarjetas) {
    tarjeta.addEventListener('click', () => {
      if (tarjeta.getAttribute('aria-pressed') === 'true') return;
      const { nombre = '', mapa: src = '', ruta: href = '' } = tarjeta.dataset;
      for (const otra of tarjetas) otra.setAttribute('aria-pressed', String(otra === tarjeta));

      ruta.href = href;
      rutaTexto.textContent = `Cómo llegar a ${nombre}`;
      const cambiar = () => {
        frame.src = src;
        frame.title = `Mapa: El Gustito en ${nombre}`;
      };
      clearTimeout(pendiente);
      if (quieto) {
        cambiar();
        return;
      }
      // La tapa cubre el mapa a los 400 ms; ahí se cambia para que no se vea el salto.
      mapa.classList.remove('cambia');
      void mapa.offsetWidth;
      mapa.classList.add('cambia');
      pendiente = window.setTimeout(cambiar, 420);
    });
  }
  mapa.addEventListener('animationend', () => mapa.classList.remove('cambia'));
}
