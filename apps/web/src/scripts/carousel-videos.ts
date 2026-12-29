/**
 * Los videos del carrusel. Cada uno empieza siendo su miniatura, una foto más; aquí se enciende
 * encima, en bucle y sin sonido, solo mientras se ve en pantalla. Así nadie baja un video que no
 * alcanzó a ver. Obedecen la pausa del carrusel y no corren si el visitante pidió menos movimiento
 * o ahorro de datos: ahí se queda la miniatura, igual que si el cel no deja reproducirlos solos.
 */
interface Videos {
  /** Vuelve a buscar los videos: la tira les saca copia y el abanico no. */
  actualizar(): void;
  pausar(pausado: boolean): void;
}

/** Cuánto se tiene que asomar para encenderse. */
const A_LA_VISTA = 0.25;

const ahorraDatos = () =>
  (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData === true;

export function controlarVideos(esc: HTMLElement, quieto: boolean): Videos {
  if (quieto || ahorraDatos() || !esc.querySelector('video')) return { actualizar() {}, pausar() {} };

  let pausado = false;
  const aLaVista = new Set<HTMLVideoElement>();
  const mover = (video: HTMLVideoElement) => {
    if (pausado || !aLaVista.has(video)) {
      video.pause();
      return;
    }
    video.muted = true; // una copia hecha con cloneNode no siempre conserva el silencio
    // Puede negarse (por ejemplo, un iPhone con ahorro de batería): se queda la miniatura.
    video.play().catch(() => undefined);
  };

  const io = new IntersectionObserver(
    (cambios) => {
      for (const { target, isIntersecting } of cambios) {
        const video = target as HTMLVideoElement;
        if (isIntersecting) aLaVista.add(video);
        else aLaVista.delete(video);
        mover(video);
      }
    },
    { threshold: A_LA_VISTA },
  );
  // Se muestra hasta que de verdad corre; mientras carga se ve la miniatura.
  esc.addEventListener('playing', (e) => (e.target as HTMLElement).toggleAttribute('data-corre', true), true);

  return {
    actualizar() {
      io.disconnect();
      aLaVista.clear();
      esc.querySelectorAll('video').forEach((video) => io.observe(video));
    },
    pausar(p) {
      pausado = p;
      aLaVista.forEach(mover);
    },
  };
}
