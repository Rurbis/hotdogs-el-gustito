/**
 * Pedido por WhatsApp. El + de cada producto del menú lo agrega; la hoja "Tu pedido" junta todo y
 * su botón abre WhatsApp con el mensaje escrito. Aquí solo se pinta: las cuentas y el mensaje están
 * en @gustito/shared/pedido.
 */
import { formatPesos } from '@gustito/shared/money';
import {
  agregar,
  alternarExtra,
  alternarPapas,
  cambiarCantidad,
  detallar,
  leerPedido,
  MAXIMO_POR_PRODUCTO,
  MAXIMO_RENGLONES,
  mensajeDePedido,
  piezasDe,
  totalDe,
  type Entrega,
  type Pedido,
  type ProductoDePedido,
  type RenglonDetallado,
} from '@gustito/shared/pedido';
import { describeStatus, getBranchStatus, type BranchSchedule } from '@gustito/shared/schedule';
import { whatsappLink } from '@gustito/shared/whatsapp';

/** Lo que va quedando se guarda solo en esta pestaña, por si se recarga al volver de WhatsApp. */
const CLAVE = 'gustito-pedido';
/** Un pedido de hace rato ya no es el de hoy. */
const VENCE = 6 * 60 * 60 * 1000;

interface Guardado {
  cuando: number;
  pedido: unknown;
  modo: string;
  sucursal: string;
  direccion: string;
  nota: string;
  mandado: boolean;
}

const quieto = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const claveDe = (r: { id: number; papas: boolean }) => `${r.id}${r.papas ? '-papas' : ''}`;
const cosas = (n: number) => `${n} ${n === 1 ? 'producto' : 'productos'}`;

const leer = (): Partial<Guardado> => {
  try {
    const guardado = JSON.parse(sessionStorage.getItem(CLAVE) ?? '{}') as Partial<Guardado>;
    return Date.now() - (guardado.cuando ?? 0) < VENCE ? guardado : {};
  } catch {
    return {};
  }
};
const guardar = (datos: Guardado) => {
  try {
    sessionStorage.setItem(CLAVE, JSON.stringify(datos));
  } catch {
    // sin almacenamiento, el pedido vive mientras la página esté abierta
  }
};

export function iniciarPedido(hoja: HTMLDialogElement) {
  const catalogo = JSON.parse(hoja.dataset.catalogo ?? '[]') as ProductoDePedido[];
  const telefono = hoja.dataset.whatsapp ?? '';
  const menu = document.querySelector<HTMLElement>('#menu');
  const form = hoja.querySelector('form');
  const lista = hoja.querySelector<HTMLElement>('[data-renglones]');
  const plantilla = hoja.querySelector<HTMLTemplateElement>('[data-plantilla]')?.content.firstElementChild;
  const mandar = hoja.querySelector<HTMLAnchorElement>('[data-mandar]');
  const direccion = hoja.querySelector<HTMLTextAreaElement>('[name="direccion"]');
  const nota = hoja.querySelector<HTMLTextAreaElement>('[name="nota"]');
  if (!menu || !form || !lista || !plantilla || !mandar || !direccion || !nota || !catalogo.length) return;

  const uno = <T extends HTMLElement>(selector: string) => hoja.querySelector<T>(selector);
  const radios = (nombre: string) => [...form.querySelectorAll<HTMLInputElement>(`input[name="${nombre}"]`)];
  const elegido = (nombre: string) => radios(nombre).find((r) => r.checked);
  const marcar = (nombre: string, valor: string | undefined) => {
    const radio = radios(nombre).find((r) => r.value === valor);
    if (radio) radio.checked = true;
  };
  const mostrar = (selector: string, si: boolean) =>
    hoja.querySelectorAll<HTMLElement>(selector).forEach((e) => (e.hidden = !si));

  // Los dos avisos hablados: uno en el menú y otro en la hoja (abierta, lo de afuera no se lee).
  const voces = [uno('[data-anuncio]'), menu.querySelector<HTMLElement>('[data-anuncio]')];
  const anunciar = (texto: string) => voces.forEach((v) => v && (v.textContent = texto));

  const guardado = leer();
  let pedido: Pedido = leerPedido(guardado.pedido, catalogo);
  let detalle: RenglonDetallado[] = [];
  let anterior: Pedido | null = null;
  let mandado = guardado.mandado === true && pedido.length > 0;
  marcar('modo', guardado.modo);
  marcar('sucursal', guardado.sucursal);
  direccion.value = guardado.direccion ?? '';
  nota.value = guardado.nota ?? '';

  // Con una sola sucursal no se pregunta, pero el mensaje dice cuál es.
  const unica = radios('sucursal').length ? null : (uno('[data-cerrado]')?.dataset.principal ?? null);
  const aDomicilio = () => elegido('modo')?.value === 'domicilio';
  const conPapas = () => menu.querySelector<HTMLElement>('.switch')?.dataset.v === 'papas';
  const botones = [...menu.querySelectorAll<HTMLButtonElement>('.mas')];
  const papasDe = (boton: HTMLElement) => boton.dataset.papas !== undefined && conPapas();

  /* ---------- la hoja ---------- */

  const entrega = (): Entrega =>
    aDomicilio()
      ? { modo: 'domicilio', direccion: direccion.value }
      : { modo: 'recoger', sucursal: elegido('sucursal')?.value ?? unica };

  /** Avisa si la sucursal elegida está cerrada; a domicilio, solo si están cerradas todas. */
  const pintarHorario = () => {
    const aviso = uno('[data-cerrado]');
    const ahora = new Date();
    const estados = radios('sucursal').map((radio) => {
      const estado = getBranchStatus(JSON.parse(radio.dataset.horario ?? '{}') as BranchSchedule, ahora);
      const { short, detail } = describeStatus(estado);
      const renglon = [...hoja.querySelectorAll<HTMLElement>('[data-estado-de]')].find(
        (e) => e.dataset.estadoDe === radio.value,
      );
      if (renglon) renglon.textContent = `${short} · ${detail}`;
      return { radio, estado };
    });
    if (!aviso) return;
    const principal = getBranchStatus(JSON.parse(aviso.dataset.horario ?? '{}') as BranchSchedule, ahora);
    const elegida = estados.find((e) => e.radio.checked);
    let cerrada: { nombre: string; detalle: string } | null = null;
    if (!aDomicilio() && estados.length > 0) {
      if (elegida?.estado.kind === 'closed')
        cerrada = { nombre: elegida.radio.value, detalle: describeStatus(elegida.estado).detail };
    } else if (principal.kind === 'closed' && !estados.some((e) => e.estado.kind === 'open')) {
      cerrada = { nombre: aviso.dataset.principal ?? '', detalle: describeStatus(principal).detail };
    }
    aviso.hidden = !cerrada;
    if (cerrada) {
      const { nombre, detalle: abre } = cerrada;
      const quien = estados.length > 0 ? `${nombre} está cerrado` : 'Está cerrado';
      aviso.textContent = `${quien} ahorita. ${abre}${abre.endsWith('.') ? '' : '.'}`;
    }
  };

  const renglonDe = (r: RenglonDetallado): HTMLElement => {
    const li = plantilla.cloneNode(true) as HTMLElement;
    const dentro = <T extends HTMLElement>(selector: string) => li.querySelector<T>(selector);
    const texto = (selector: string, valor: string) => {
      const e = dentro(selector);
      if (e) e.textContent = valor;
    };
    li.dataset.renglon = claveDe(r);
    texto('[data-categoria]', r.categoria);
    texto('[data-nombre]', r.nombre);
    texto('[data-importe]', formatPesos(r.importe));
    texto('[data-cantidad]', String(r.cantidad));
    dentro('.cantidad')?.setAttribute('aria-label', `Cantidad de ${r.nombre}`);
    dentro('[data-accion="menos"]')?.setAttribute(
      'aria-label',
      r.cantidad === 1 ? `Quitar ${r.nombre}` : `Uno menos de ${r.nombre}`,
    );
    const mas = dentro<HTMLButtonElement>('[data-accion="mas"]');
    if (mas) {
      mas.setAttribute('aria-label', `Uno más de ${r.nombre}`);
      mas.disabled = r.cantidad >= MAXIMO_POR_PRODUCTO;
    }

    const papas = dentro('[data-accion="papas"]');
    if (papas && r.producto.conPapas !== null) {
      const extra = r.producto.conPapas - r.producto.precio;
      papas.hidden = false;
      papas.setAttribute('aria-pressed', String(r.papas));
      const cadaUno = r.cantidad > 1 ? ' c/u' : '';
      papas.textContent = `Con papas${extra > 0 ? ` +${formatPesos(extra)}${cadaUno}` : ''}`;
    }

    const extras = dentro('[data-extras]');
    if (extras && r.producto.extras) {
      const { titulo, opciones } = r.producto.extras;
      extras.hidden = false;
      extras.setAttribute('aria-label', `${titulo} de ${r.nombre}`);
      texto('[data-extras-titulo]', `${titulo}: toca para escoger`);
      for (const opcion of opciones) {
        const ficha = document.createElement('button');
        ficha.type = 'button';
        ficha.className = 'ficha';
        ficha.dataset.accion = 'extra';
        ficha.dataset.extra = opcion;
        ficha.textContent = opcion;
        ficha.setAttribute('aria-pressed', String(r.extras.includes(opcion)));
        extras.appendChild(ficha);
      }
    }
    return li;
  };

  const actualizarLink = () => {
    mandar.href = whatsappLink(telefono, mensajeDePedido({ detalle, entrega: entrega(), nota: nota.value }));
    guardar({
      cuando: Date.now(),
      pedido,
      modo: elegido('modo')?.value ?? 'recoger',
      sucursal: elegido('sucursal')?.value ?? '',
      direccion: direccion.value,
      nota: nota.value,
      mandado,
    });
  };

  const pintar = () => {
    detalle = detallar(pedido, catalogo);
    const piezas = piezasDe(detalle);
    const total = formatPesos(totalDe(detalle));
    const hay = piezas > 0;

    mostrar('[data-vacio]', !hay);
    mostrar('[data-lleno]', hay);
    mostrar('[data-deshacer]', anterior !== null);
    mostrar('[data-antes]', !mandado);
    mostrar('[data-despues]', mandado);
    mostrar('[data-para="domicilio"]', aDomicilio());
    mostrar('[data-para="recoger"]', !aDomicilio());
    lista.replaceChildren(...detalle.map(renglonDe));
    const suma = uno('[data-total]');
    if (suma) suma.textContent = total;

    for (const boton of botones) {
      const id = Number(boton.dataset.id);
      const lleva = detalle.filter((r) => r.id === id).reduce((n, r) => n + r.cantidad, 0);
      const cuenta = boton.querySelector<HTMLElement>('.cuenta');
      if (cuenta) {
        cuenta.hidden = lleva === 0;
        cuenta.textContent = String(lleva);
      }
      const nombre = `${boton.dataset.nombre}${papasDe(boton) ? ' con papas' : ''}`;
      boton.setAttribute('aria-label', `Agregar ${nombre}${lleva ? `, llevas ${lleva}` : ''}`);
    }
    // Los botones "Pedir" de la barra y del dock cuentan lo que llevas.
    document.querySelectorAll<HTMLElement>('[data-pedir]').forEach((liga) => {
      const cuenta = liga.querySelector<HTMLElement>('.cuenta');
      const letrero = liga.querySelector<HTMLElement>('[data-letrero]');
      if (!cuenta || !letrero) return;
      cuenta.hidden = !hay;
      cuenta.textContent = String(piezas);
      letrero.textContent = hay ? 'Ver pedido' : 'Pedir';
      liga.setAttribute('aria-label', hay ? `Ver pedido: ${cosas(piezas)}, ${total}` : 'Pedir por WhatsApp');
    });
    pintarHorario();
    actualizarLink();
  };

  /** Cambia el pedido. Si estaba marcado como mandado, ya es otro. */
  const cambiar = (nuevo: Pedido) => {
    pedido = nuevo;
    anterior = null;
    mandado = false;
    mostrar('[data-tope]', false);
    pintar();
  };

  const avisarTope = (texto: string) => {
    const aviso = uno('[data-tope]');
    if (aviso) {
      aviso.textContent = texto;
      aviso.hidden = false;
    }
    anunciar(texto);
  };

  const error = (cual: string, si: boolean) => {
    mostrar(`[data-error="${cual}"]`, si);
    const campos = cual === 'direccion' ? [direccion] : radios(cual);
    campos.forEach((c) => (si ? c.setAttribute('aria-invalid', 'true') : c.removeAttribute('aria-invalid')));
  };

  const abrir = () => {
    if (hoja.open) return;
    pintarHorario();
    hoja.showModal();
  };

  const irAlMenu = () => {
    hoja.close();
    menu.scrollIntoView({ behavior: quieto() ? 'auto' : 'smooth' });
    menu.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]')?.focus({ preventScroll: true });
  };

  /* ---------- desde la página ---------- */

  document.querySelectorAll<HTMLAnchorElement>('[data-pedir]').forEach((liga) => {
    liga.setAttribute('aria-haspopup', 'dialog');
    liga.addEventListener('click', (e) => {
      // Abrir en otra pestaña sigue llevando a WhatsApp.
      if (e.metaKey || e.ctrlKey || e.shiftKey) return;
      e.preventDefault();
      abrir();
    });
  });

  for (const boton of botones) {
    boton.addEventListener('click', () => {
      const nuevo = agregar(pedido, Number(boton.dataset.id), papasDe(boton));
      if (nuevo === pedido) {
        abrir();
        avisarTope(
          pedido.length >= MAXIMO_RENGLONES
            ? `Tu pedido ya trae ${MAXIMO_RENGLONES} productos distintos, lo más que cabe en un mensaje.`
            : `Son máximo ${MAXIMO_POR_PRODUCTO} de cada producto. Si es para un evento, cotízalo en Eventos.`,
        );
        return;
      }
      cambiar(nuevo);
      const nombre = `${boton.dataset.nombre}${papasDe(boton) ? ' con papas' : ''}`;
      anunciar(`${nombre} agregado. Llevas ${cosas(piezasDe(detalle))}, ${formatPesos(totalDe(detalle))}.`);
      if (quieto()) return;
      const brinco = [{ transform: 'scale(1)' }, { transform: 'scale(1.35)' }, { transform: 'scale(1)' }];
      const cuentas = [boton, ...document.querySelectorAll<HTMLElement>('[data-pedir]')];
      cuentas.forEach((c) =>
        c
          .querySelector('.cuenta')
          ?.animate(brinco, { duration: 360, easing: 'cubic-bezier(.34,1.56,.64,1)' }),
      );
    });
  }
  // Con el switch en "Con papas", el + agrega con papas y su nombre lo dice.
  menu.addEventListener('papas', pintar);

  /* ---------- dentro de la hoja ---------- */

  lista.addEventListener('click', (e) => {
    const boton = (e.target as Element).closest<HTMLButtonElement>('[data-accion]');
    const li = boton?.closest<HTMLElement>('[data-renglon]');
    const r = detalle.find((d) => claveDe(d) === li?.dataset.renglon);
    if (!boton || !r) return;
    const { accion, extra = '' } = boton.dataset;
    const posicion = detalle.indexOf(r);
    let clave = claveDe(r);

    if (accion === 'mas') cambiar(cambiarCantidad(pedido, r.id, r.papas, r.cantidad + 1));
    else if (accion === 'menos') cambiar(cambiarCantidad(pedido, r.id, r.papas, r.cantidad - 1));
    else if (accion === 'extra') cambiar(alternarExtra(pedido, r.id, r.papas, extra));
    else if (accion === 'papas') {
      cambiar(alternarPapas(pedido, r.id, r.papas));
      clave = claveDe({ id: r.id, papas: !r.papas });
    }
    anunciar(
      detalle.length
        ? `Llevas ${cosas(piezasDe(detalle))}, ${formatPesos(totalDe(detalle))}.`
        : 'Tu pedido quedó vacío.',
    );

    // La lista se pinta de nuevo: el foco vuelve al mismo botón, o al renglón que ocupó su lugar.
    const mismo = [...lista.querySelectorAll<HTMLElement>('[data-renglon]')];
    const destino = mismo.find((x) => x.dataset.renglon === clave);
    const otro = [...(destino?.querySelectorAll<HTMLButtonElement>(`[data-accion="${accion}"]`) ?? [])].find(
      (b) => b.dataset.extra === boton.dataset.extra && !b.disabled,
    );
    const vecino = (destino ?? mismo[Math.min(posicion, mismo.length - 1)])?.querySelector<HTMLElement>(
      '[data-accion="menos"]',
    );
    (otro ?? vecino ?? uno('[data-ver-menu]'))?.focus({ preventScroll: Boolean(otro) });
  });

  form.addEventListener('change', (e) => {
    const { name } = e.target as HTMLInputElement;
    if (name === 'modo') {
      mostrar('[data-para="domicilio"]', aDomicilio());
      mostrar('[data-para="recoger"]', !aDomicilio());
    }
    if (name === 'sucursal') error('sucursal', false);
    pintarHorario();
    actualizarLink();
  });
  form.addEventListener('input', () => {
    if (direccion.value.trim()) error('direccion', false);
    actualizarLink();
  });
  form.addEventListener('submit', (e) => e.preventDefault());

  mandar.addEventListener('click', (e) => {
    const faltaSucursal = !aDomicilio() && radios('sucursal').length > 0 && !elegido('sucursal');
    const faltaDireccion = aDomicilio() && !direccion.value.trim();
    error('sucursal', faltaSucursal);
    error('direccion', faltaDireccion);
    const campo = faltaSucursal ? radios('sucursal')[0] : faltaDireccion ? direccion : null;
    if (campo) {
      e.preventDefault();
      campo.focus({ preventScroll: true });
      campo
        .closest('.comanda__parte')
        ?.scrollIntoView({ block: 'center', behavior: quieto() ? 'auto' : 'smooth' });
      return;
    }
    // WhatsApp se abre aparte y ahí todavía falta mandarlo: al volver se ofrece vaciar, no se borra solo.
    mandado = true;
    mostrar('[data-antes]', false);
    mostrar('[data-despues]', true);
    actualizarLink();
  });

  hoja.querySelectorAll('[data-vaciar]').forEach((b) =>
    b.addEventListener('click', () => {
      const antes = pedido;
      cambiar([]);
      anterior = antes;
      pintar();
      anunciar('Tu pedido quedó vacío.');
      uno('[data-vacio] [data-ver-menu]')?.focus();
    }),
  );
  uno('[data-deshacer]')?.addEventListener('click', () => {
    if (anterior) cambiar(anterior);
    uno('#pedido-t')?.focus();
  });
  hoja.querySelectorAll('[data-ver-menu]').forEach((b) => b.addEventListener('click', irAlMenu));
  uno('[data-cerrar]')?.addEventListener('click', () => hoja.close());
  // Tocar fuera del papel también cierra.
  hoja.addEventListener('click', (e) => {
    if (e.target === hoja) hoja.close();
  });
  hoja.addEventListener('close', () => {
    anterior = null;
    mostrar('[data-deshacer]', false);
    mostrar('[data-tope]', false);
  });

  pintar();
}
