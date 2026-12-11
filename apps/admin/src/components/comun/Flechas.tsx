/**
 * Las flechas para subir y bajar algo en una lista (productos, pestañas, fotos del inicio).
 * Cada flecha lleva id `<id>-subir` / `<id>-bajar` para regresarle el foco después de mover.
 */

export interface FlechasProps {
  nombre: string;
  id: string;
  arriba: boolean;
  abajo: boolean;
  onMover: (paso: -1 | 1) => void;
}

export function Flechas({ nombre, id, arriba, abajo, onMover }: FlechasProps) {
  return (
    <span className="flechas">
      <button
        type="button"
        id={`${id}-subir`}
        className="flecha"
        disabled={!arriba}
        onClick={() => onMover(-1)}
      >
        <span aria-hidden="true">↑</span>
        <span className="sr">Subir {nombre}</span>
      </button>
      <button
        type="button"
        id={`${id}-bajar`}
        className="flecha"
        disabled={!abajo}
        onClick={() => onMover(1)}
      >
        <span aria-hidden="true">↓</span>
        <span className="sr">Bajar {nombre}</span>
      </button>
    </span>
  );
}

/** Después de mover, el foco sigue en la flecha (o en la otra, si ya llegó a la orilla). */
export function enfocarFlecha(id: string, paso: -1 | 1) {
  // setTimeout y no requestAnimationFrame: corre después de que React acomoda la lista, aun con la pestaña en segundo plano.
  setTimeout(() => {
    const flecha = document.getElementById(
      `${id}-${paso < 0 ? 'subir' : 'bajar'}`,
    ) as HTMLButtonElement | null;
    const otra = document.getElementById(`${id}-${paso < 0 ? 'bajar' : 'subir'}`);
    (flecha && !flecha.disabled ? flecha : otra)?.focus();
  });
}
