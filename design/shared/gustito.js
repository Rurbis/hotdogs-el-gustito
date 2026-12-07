// Datos y lógica compartida por las tres propuestas visuales de El Gustito.
// En el sitio real esto vivirá en packages/shared y vendrá de D1; aquí es fijo para los mockups.
window.Gustito = (() => {
  const TZ = 'America/Hermosillo';
  const WHATSAPP = '526621731333';

  // Minutos desde medianoche. 0 = domingo … 6 = sábado. Cierre 1440 = medianoche.
  const HORARIO = {
    0: [19 * 60, 23 * 60], 1: [19 * 60, 23 * 60], 2: [19 * 60, 23 * 60], 3: [19 * 60, 23 * 60],
    4: [19 * 60, 23 * 60], 5: [19 * 60, 24 * 60], 6: [19 * 60, 24 * 60],
  };

  const PAQUETES = {
    1: { nombre: 'Paquete 1', incluye: 'Lo de la lista', precios: { 60: 2200, 80: 2900, 100: 3300, 150: 4950, 200: 6600 } },
    2: { nombre: 'Paquete 2', incluye: 'Lo de la lista + tocino y chorizo', precios: { 60: 2350, 80: 3150, 100: 3800, 150: 5700, 200: 7600 } },
    3: { nombre: 'Paquete 3', incluye: 'Lo de la lista + tocino, chorizo y papas', precios: { 60: 2580, 80: 3440, 100: 4300, 150: 6450, 200: 8600 } },
  };

  // Cómo se ven las fotos del inicio. Lo decide el dueño en el panel:
  // opciones: 'tira' | 'abanico' (solo esa) o 'ambos' (el cliente escoge); inicio: cuál ve primero el cliente.
  const CARRUSEL = { opciones: 'ambos', inicio: 'tira' };

  const DIAS = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };

  function ahora(fecha = new Date()) {
    const partes = new Intl.DateTimeFormat('en-US', {
      timeZone: TZ, weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
    }).formatToParts(fecha);
    const valor = (tipo) => partes.find((p) => p.type === tipo).value;
    return { dia: DIAS[valor('weekday')], min: Number(valor('hour')) * 60 + Number(valor('minute')) };
  }

  function hora(min) {
    if (min >= 1440) return '12 de la noche';
    const h = Math.floor(min / 60);
    const m = min % 60;
    const h12 = ((h + 11) % 12) + 1;
    return `${h12}${m ? ':' + String(m).padStart(2, '0') : ''} ${h < 12 ? 'a.m.' : 'p.m.'}`;
  }

  function duracion(min) {
    const h = Math.floor(min / 60);
    const m = min % 60;
    if (!h) return `${m} min`;
    return m ? `${h} h ${m} min` : `${h} h`;
  }

  /** Estado del carrito en este momento, en hora de Hermosillo (UTC−7, sin horario de verano). */
  function estado(fecha) {
    const { dia, min } = ahora(fecha);
    const [abre, cierra] = HORARIO[dia];
    if (min >= abre && min < cierra) {
      return { abierto: true, corto: 'Abierto ahora', detalle: `Cierra a las ${hora(cierra)}`, faltan: duracion(cierra - min) };
    }
    if (min < abre) {
      return { abierto: false, corto: 'Cerrado', detalle: `Abre hoy a las ${hora(abre)}`, faltan: duracion(abre - min) };
    }
    const manana = HORARIO[(dia + 1) % 7][0];
    return { abierto: false, corto: 'Cerrado', detalle: `Abre mañana a las ${hora(manana)}`, faltan: duracion(1440 - min + manana) };
  }

  const pesos = (n) => '$' + n.toLocaleString('es-MX');

  function whatsapp(texto) {
    return `https://wa.me/${WHATSAPP}?text=${encodeURIComponent(texto)}`;
  }

  function mensajeEvento(paquete, cantidad) {
    const p = PAQUETES[paquete];
    return `¡Hola, El Gustito! Quiero cotizar un evento: ${p.nombre} (${p.incluye.toLowerCase()}) para ${cantidad} dogos, ${pesos(p.precios[cantidad])}. ¿Tienen fecha disponible?`;
  }

  /** Pinta el estado en vivo en todo elemento con data-estado="corto|detalle|faltan" y data-abierto en <html>. */
  function pintarEstado() {
    const e = estado();
    document.documentElement.dataset.abierto = e.abierto ? 'si' : 'no';
    document.querySelectorAll('[data-estado]').forEach((el) => { el.textContent = e[el.dataset.estado]; });
  }

  document.addEventListener('DOMContentLoaded', () => {
    pintarEstado();
    setInterval(pintarEstado, 30_000);
  });

  return { HORARIO, PAQUETES, CARRUSEL, estado, pesos, whatsapp, mensajeEvento, hora };
})();
