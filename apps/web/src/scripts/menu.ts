/**
 * Menú: pestañas (patrón ARIA tabs con flechas, Inicio y Fin), el switch "Solo / Con papas"
 * y la foto con su sello. Cada pestaña trae en data-* su foto y su sello, ya calculados en el servidor.
 */
const SALE = [
  { transform: 'none', opacity: 1 },
  { transform: 'translateY(-24px) rotate(-6deg)', opacity: 0 },
];
const ENTRA = [
  { transform: 'translateY(30px) rotate(5deg)', opacity: 0 },
  { transform: 'none', opacity: 1 },
];
const REBOTE = 'cubic-bezier(.34,1.56,.64,1)';

const quieto = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const espera = (ms: number) => new Promise<void>((listo) => setTimeout(listo, ms));

export function iniciarMenu(raiz: HTMLElement) {
  const tabs = [...raiz.querySelectorAll<HTMLButtonElement>('[role="tab"]')];
  const sw = raiz.querySelector<HTMLElement>('.switch');
  const figura = raiz.querySelector<HTMLElement>('.menu__foto');
  const img = figura?.querySelector<HTMLImageElement>('img') ?? null;
  const sello = figura?.querySelector<HTMLElement>('.sello') ?? null;
  const panelDe = (tab: HTMLElement) => document.getElementById(tab.getAttribute('aria-controls') ?? '');

  let conPapas = false;
  let activa: HTMLElement | undefined =
    tabs.find((t) => t.getAttribute('aria-selected') === 'true') ?? tabs[0];
  // Cada cambio de pestaña tiene su turno: si llega otro mientras carga la foto, el viejo se descarta.
  let turno = 0;

  const textoSello = (tab: HTMLElement) => (conPapas && tab.dataset.selloPapas) || tab.dataset.sello;

  const pintarSello = (tab: HTMLElement, animar: 'entra' | 'brinca' | null) => {
    const texto = textoSello(tab);
    if (!sello) return;
    sello.hidden = !texto;
    if (!texto) return;
    const [arriba = '', precio = ''] = texto.split('|');
    // replaceChildren y no append: los tipos de Workers redefinen Element.append para HTMLRewriter.
    sello.replaceChildren(
      Object.assign(document.createElement('span'), { textContent: arriba }),
      Object.assign(document.createElement('b'), { textContent: precio }),
    );
    if (!animar || quieto()) return;
    if (animar === 'entra')
      sello.animate([{ transform: 'rotate(-10deg) scale(.3)' }, { transform: 'rotate(-10deg) scale(1)' }], {
        duration: 480,
        delay: 120,
        easing: REBOTE,
        fill: 'backwards',
      });
    else
      sello.animate(
        [
          { transform: 'rotate(-10deg) scale(1)' },
          { transform: 'rotate(-4deg) scale(1.18)' },
          { transform: 'rotate(-10deg) scale(1)' },
        ],
        { duration: 420, easing: REBOTE },
      );
  };

  const ponerFoto = (tab: HTMLElement) => {
    if (!img || !figura) return;
    const d = tab.dataset;
    if (!d.foto || !d.fotoSrc) return;
    img.srcset = d.fotoSrcset ?? '';
    img.src = d.fotoSrc;
    img.alt = d.fotoAlt ?? '';
    img.width = Number(d.fotoAncho);
    img.height = Number(d.fotoAlto);
    img.style.objectPosition = d.fotoFoco ?? '';
    img.dataset.foto = d.foto;
    figura.classList.toggle('es-recorte', d.recorte !== undefined);
  };

  /** Baja la foto antes de mostrarla, para que no entre a medio cargar. */
  const cargar = (tab: HTMLElement): Promise<unknown> => {
    const d = tab.dataset;
    if (!img || !d.fotoSrc) return Promise.resolve();
    const nueva = new Image();
    nueva.sizes = img.sizes;
    nueva.srcset = d.fotoSrcset ?? '';
    nueva.src = d.fotoSrc;
    return Promise.race([nueva.decode().catch(() => undefined), espera(1500)]);
  };

  const cambiarFoto = async (tab: HTMLElement) => {
    const mio = ++turno;
    if (!img || !figura) return;
    const misma = img.dataset.foto === tab.dataset.foto;
    // Si otra pestaña dejó la foto a medio salir, se cancela y la foto vuelve a entrar.
    const enVuelo = figura.getAnimations().length > 0;
    figura.getAnimations().forEach((a) => a.cancel());
    if (misma || quieto()) {
      if (!misma) ponerFoto(tab);
      pintarSello(tab, enVuelo ? 'entra' : 'brinca');
      if (enVuelo && !quieto()) figura.animate(ENTRA, { duration: 520, easing: REBOTE });
      return;
    }
    const sale = figura.animate(SALE, { duration: 200, easing: 'ease-in', fill: 'forwards' });
    await Promise.all([sale.finished.catch(() => undefined), cargar(tab)]);
    if (mio !== turno) return;
    ponerFoto(tab);
    pintarSello(tab, 'entra');
    sale.cancel();
    figura.animate(ENTRA, { duration: 520, easing: REBOTE });
  };

  const activar = (tab: HTMLElement, enfocar = false) => {
    if (tab === activa) return;
    activa = tab;
    for (const t of tabs) {
      const si = t === tab;
      t.setAttribute('aria-selected', String(si));
      t.tabIndex = si ? 0 : -1;
      const panel = panelDe(t);
      if (panel) panel.hidden = !si;
    }
    if (enfocar) tab.focus();
    if (sw) sw.hidden = tab.dataset.papas === undefined;
    void cambiarFoto(tab);
    if (quieto()) return;
    panelDe(tab)
      ?.querySelectorAll('li')
      .forEach((li, k) =>
        li.animate(
          [
            { opacity: 0, transform: 'translateY(12px)' },
            { opacity: 1, transform: 'none' },
          ],
          {
            duration: 420,
            delay: k * 35,
            easing: 'cubic-bezier(.22,1,.36,1)',
            fill: 'backwards',
          },
        ),
      );
  };

  tabs.forEach((tab, i) => {
    tab.addEventListener('click', () => activar(tab));
    tab.addEventListener('keydown', (e) => {
      const salto = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
      const destino =
        salto !== undefined
          ? tabs[(i + salto + tabs.length) % tabs.length]
          : e.key === 'Home'
            ? tabs[0]
            : e.key === 'End'
              ? tabs.at(-1)
              : undefined;
      if (!destino) return;
      e.preventDefault();
      activar(destino, true);
    });
    // Al acercarse a una pestaña se adelanta la descarga de su foto.
    const adelantar = () => void cargar(tab);
    tab.addEventListener('pointerenter', adelantar, { once: true });
    tab.addEventListener('focus', adelantar, { once: true });
  });

  sw?.querySelectorAll<HTMLButtonElement>('button').forEach((boton) =>
    boton.addEventListener('click', () => {
      const papas = boton.dataset.v === 'papas';
      if (papas === conPapas) return;
      conPapas = papas;
      sw.dataset.v = papas ? 'papas' : 'solo';
      sw.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b === boton)));

      const visible = activa ? panelDe(activa) : null;
      let k = 0;
      raiz.querySelectorAll<HTMLElement>('.p[data-papas]').forEach((p) => {
        const nuevo = (papas ? p.dataset.papas : p.dataset.solo) ?? p.textContent;
        if (p.textContent === nuevo) return;
        if (quieto() || !visible?.contains(p)) {
          p.textContent = nuevo;
          return;
        }
        // El precio da media vuelta como letrero de tablero.
        const gira = p.animate([{ transform: 'rotateX(0)' }, { transform: 'rotateX(90deg)' }], {
          duration: 130,
          delay: k++ * 22,
          easing: 'ease-in',
          fill: 'forwards',
        });
        gira.onfinish = () => {
          p.textContent = nuevo;
          gira.cancel();
          p.animate([{ transform: 'rotateX(-90deg)' }, { transform: 'rotateX(0)' }], {
            duration: 260,
            easing: REBOTE,
          });
        };
      });
      if (activa?.dataset.selloPapas) pintarSello(activa, 'brinca');
      // El pedido (scripts/pedido.ts) agrega con o sin papas según este switch.
      raiz.dispatchEvent(new CustomEvent('papas'));
    }),
  );
}
