/**
 * Carrusel del inicio: tira inclinada o abanico. El dueño elige en el panel (settings → carousel):
 * solo la tira, solo el abanico, o que el cliente escoja y cuál sale primero. La elección del
 * cliente y la pausa duran solo esa visita (sessionStorage).
 *
 * Para probar sin tocar la base: ?carrusel=tira|abanico|ambos&inicio=tira|abanico
 */
import { controlarVideos } from './carousel-videos';

type Modo = 'tira' | 'abanico';
type Opciones = Modo | 'ambos';

interface Control {
  /** Deja el carrusel como estaba antes de poner este modo. */
  limpiar(): void;
  /** Detiene o reanuda el movimiento (botón de pausa, WCAG 2.2.2). */
  pausar(pausado: boolean): void;
}

const esModo = (v: unknown): v is Modo => v === 'tira' || v === 'abanico';
const esOpciones = (v: unknown): v is Opciones => esModo(v) || v === 'ambos';

const guardado = (clave: string): string | null => {
  try {
    return sessionStorage.getItem(clave);
  } catch {
    return null;
  }
};
const guardar = (clave: string, valor: string | null) => {
  try {
    if (valor === null) sessionStorage.removeItem(clave);
    else sessionStorage.setItem(clave, valor);
  } catch {
    // sin sessionStorage la elección dura hasta recargar
  }
};

export function iniciarCarrusel(esc: HTMLElement) {
  const car = esc.querySelector<HTMLElement>('.carrusel');
  const marco = esc.querySelector<HTMLElement>('.marco');
  const vista = esc.querySelector<HTMLElement>('.vista');
  const pausa = esc.querySelector<HTMLButtonElement>('.pausa');
  if (!car || !marco) return;

  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fotos = [...car.children] as HTMLElement[];
  if (fotos.length === 0) return;

  const prm = new URLSearchParams(location.search);
  const pedidas = prm.get('carrusel');
  const pedidoInicio = prm.get('inicio');
  const opciones: Opciones = esOpciones(pedidas)
    ? pedidas
    : esOpciones(esc.dataset.opciones)
      ? esc.dataset.opciones
      : 'tira';
  const inicio: Modo = esModo(pedidoInicio)
    ? pedidoInicio
    : esModo(esc.dataset.inicio)
      ? esc.dataset.inicio
      : 'tira';

  let pausado = guardado('gustito-pausa') === '1';
  let actual: Control = { limpiar() {}, pausar() {} };
  const videos = controlarVideos(esc, reduce);

  const MODOS: Record<Modo, () => Control> = {
    tira() {
      // La segunda vuelta de fotos es una copia muda: sin ella la tira dejaría un hueco al dar la vuelta.
      // Con movimiento reducido no corre: se recorre a mano, así que también tiene que poderse con el teclado.
      if (reduce) {
        marco.tabIndex = 0;
        marco.setAttribute('role', 'group');
        marco.setAttribute('aria-label', 'Recorre las fotos hacia los lados');
        return {
          limpiar: () => ['tabindex', 'role', 'aria-label'].forEach((a) => marco.removeAttribute(a)),
          pausar() {},
        };
      }
      const copias = fotos.map((li) => {
        const copia = li.cloneNode(true) as HTMLElement;
        copia.setAttribute('aria-hidden', 'true');
        copia.querySelectorAll('img').forEach((img) => (img.alt = ''));
        car.appendChild(copia);
        return copia;
      });
      // La tira es una animación CSS: la pausa la detiene con un atributo (ver Carousel.astro).
      return { limpiar: () => copias.forEach((c) => c.remove()), pausar() {} };
    },

    abanico() {
      // Nunca se detiene solo: cada foto frena al pasar por el centro y vuelve a tomar vuelo.
      const ac = new AbortController();
      const on = { signal: ac.signal };
      const n = fotos.length;
      const POR_FOTO = 3000;
      const FRENO = 0.12;
      let fase = 0;
      let ritmo = 1;
      let meta = 1;
      let viaje: { de: number; a: number; t: number; dur: number } | null = null;
      let raf = 0;
      let antes = 0;
      let enPantalla = true;
      let detenido = pausado;
      let arrastre: number | 'movio' | null = null;
      const suave = (k: number) => 1 - Math.pow(1 - k, 3);
      const lugar = (f: number) => {
        const e = Math.floor(f);
        const r = f - e;
        return e + r - FRENO * Math.sin(2 * Math.PI * r);
      };
      // Medidas: el abanico va de orilla a orilla. Las fotos se separan para llenar el ancho de la
      // pantalla y la última de cada lado sale por la orilla, donde da la vuelta sin que se note.
      const P = 1300;
      const GIRO = 36;
      const hondo = (a: number) => -(Math.min(a, 1) * 160 + Math.max(0, a - 1) * 24);
      let g = { d1: 0, paso: 0, R: 1, corto: false };
      const medir = () => {
        const W = esc.clientWidth;
        const H = esc.clientHeight;
        const base = W < 760 ? W * 0.52 : W * 0.17;
        const w = Math.round(Math.max(186, Math.min(base, (H - 56) / 1.325, 320)));
        car.style.setProperty('--w', `${w}px`);
        const lado = (a: number) => (w * Math.cos((GIRO * Math.PI) / 180) * P) / (P - hondo(a));
        const d1 = (w * 1.06) / 2 + lado(1) / 2 - w * 0.12;
        const R = Math.min(4.5, n / 2 - 0.3);
        let paso = (W / 2 + lado(R) / 2 - d1) / Math.max(0.5, R - 1);
        const tope = lado(2) * 1.04;
        const corto = paso > tope; // pocas fotos: no alcanzan la orilla y las últimas se desvanecen
        if (corto) paso = tope;
        g = { d1, paso, R, corto };
      };
      const pintar = () => {
        const pos = lugar(fase);
        fotos.forEach((li, i) => {
          let o = (((i - pos) % n) + n) % n;
          if (o > n / 2) o -= n;
          const a = Math.abs(o);
          const c = Math.min(a, 1);
          const z = hondo(a);
          const enX = a <= 1 ? a * g.d1 : g.d1 + (a - 1) * g.paso;
          const x = (Math.sign(o) * enX * (P - z)) / P; // se compensa la perspectiva
          li.style.transform = `translate(-50%,-50%) translateX(${x.toFixed(1)}px) translateZ(${z.toFixed(1)}px) rotateY(${(-Math.sign(o) * c * GIRO).toFixed(2)}deg) scale(${(1 + 0.06 * (1 - c)).toFixed(3)})`;
          li.style.zIndex = String(100 - Math.round(a * 10));
          li.style.opacity = g.corto ? Math.max(0, Math.min(1, (g.R - a) / 0.6)).toFixed(3) : '';
          li.style.visibility = a > g.R ? 'hidden' : '';
          li.style.setProperty('--sombreado', (c * 0.14).toFixed(3));
        });
      };
      const cuadro = (ahora: number) => {
        const dt = Math.min(64, ahora - (antes || ahora));
        antes = ahora;
        ritmo += (meta - ritmo) * Math.min(1, dt / 260);
        if (viaje) {
          const k = Math.min(1, (ahora - viaje.t) / viaje.dur);
          fase = viaje.de + (viaje.a - viaje.de) * suave(k);
          if (k === 1) viaje = null;
        } else if (!detenido) fase += (dt / POR_FOTO) * ritmo;
        pintar();
        // En pausa solo se sigue pintando mientras termina un viaje (tocar una foto o deslizar).
        raf = detenido && !viaje ? 0 : requestAnimationFrame(cuadro);
      };
      const correr = () => {
        if (!reduce && enPantalla && !raf) {
          antes = 0;
          raf = requestAnimationFrame(cuadro);
        }
      };
      const parar = () => {
        cancelAnimationFrame(raf);
        raf = 0;
      };
      // Tocar una foto de los lados la trae al frente; deslizar adelanta o regresa una.
      const llevar = (destino: number) => {
        if (reduce) {
          fase = destino;
          pintar();
          return;
        }
        viaje = { de: fase, a: destino, t: performance.now(), dur: 750 };
        correr();
      };
      fotos.forEach((li, i) =>
        li.addEventListener(
          'click',
          () => {
            if (arrastre === 'movio') return;
            const pos = lugar(fase);
            let d = (((i - pos) % n) + n) % n;
            if (d > n / 2) d -= n;
            if (Math.abs(d) > 0.5) llevar(Math.round(pos + d));
          },
          on,
        ),
      );
      car.addEventListener('pointerdown', (e) => (arrastre = e.clientX), on);
      car.addEventListener(
        'pointerup',
        (e) => {
          if (typeof arrastre !== 'number') return;
          const dx = e.clientX - arrastre;
          arrastre = Math.abs(dx) > 40 ? 'movio' : null;
          if (arrastre) {
            llevar(Math.round(fase) + (dx < 0 ? 1 : -1));
            setTimeout(() => (arrastre = null), 0);
          }
        },
        on,
      );
      // Con el mouse encima solo baja el ritmo, para verlas mejor; para detenerlo está el botón de pausa.
      car.addEventListener('pointerenter', (e) => e.pointerType === 'mouse' && (meta = 0.3), on);
      car.addEventListener('pointerleave', () => (meta = 1), on);
      const io = new IntersectionObserver(([e]) => {
        enPantalla = e?.isIntersecting ?? true;
        if (enPantalla && !detenido) correr();
        else parar();
      });
      io.observe(esc);
      addEventListener(
        'resize',
        () => {
          medir();
          pintar();
        },
        on,
      );
      medir();
      pintar();
      if (!detenido) correr();
      return {
        limpiar() {
          ac.abort();
          parar();
          io.disconnect();
          car.style.removeProperty('--w');
          fotos.forEach((li) => li.removeAttribute('style'));
        },
        pausar(p) {
          detenido = p;
          if (p && !viaje) parar();
          else correr();
        },
      };
    },
  };

  const botonesVista = vista ? [...vista.querySelectorAll<HTMLButtonElement>('button[data-modo]')] : [];

  const poner = (modo: Modo, animar = false) => {
    actual.limpiar();
    car.dataset.modo = modo;
    esc.dataset.modo = modo;
    actual = MODOS[modo]();
    actual.pausar(pausado);
    videos.actualizar();
    botonesVista.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.modo === modo)));
    if (animar && !reduce) {
      marco.animate(
        [
          { opacity: 0, scale: 0.96 },
          { opacity: 1, scale: 1 },
        ],
        {
          duration: 480,
          easing: 'cubic-bezier(.22,1,.36,1)',
        },
      );
    }
  };

  const ponerPausa = (p: boolean) => {
    pausado = p;
    guardar('gustito-pausa', p ? '1' : null);
    esc.toggleAttribute('data-pausa', p);
    pausa?.setAttribute('aria-pressed', String(p));
    actual.pausar(p);
    videos.pausar(p);
  };

  pausa?.addEventListener('click', () => ponerPausa(!pausado));
  ponerPausa(pausado);

  if (opciones === 'ambos' && vista) {
    vista.hidden = false;
    botonesVista.forEach((b) =>
      b.addEventListener('click', () => {
        if (b.getAttribute('aria-pressed') === 'true' || !esModo(b.dataset.modo)) return;
        guardar('gustito-vista', b.dataset.modo);
        poner(b.dataset.modo, true);
      }),
    );
    const elegido = guardado('gustito-vista');
    poner(esModo(elegido) ? elegido : inicio);
  } else {
    if (vista) vista.hidden = true;
    poner(opciones === 'ambos' ? inicio : opciones);
  }
}
