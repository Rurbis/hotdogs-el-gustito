/**
 * La tabla de precios como sale en /eventos: una fila por cantidad de dogos y una columna por
 * paquete. Se toca la fila (o su cantidad, con teclado) para cambiar sus precios.
 */
import { formatCantidad, formatPesos } from '@gustito/shared/money';
import type { PaqueteEditable } from '../../lib/eventos';
import { cantidadesDe } from './tabla';

interface Props {
  paquetes: readonly PaqueteEditable[];
  onCantidad: (cantidad: number) => void;
}

export function TablaPrecios({ paquetes, onCantidad }: Props) {
  return (
    <div className="tabla-precios">
      <table>
        <caption className="sr">
          Precio total de cada paquete según cuántos dogos. Toca una cantidad para cambiar sus precios.
        </caption>
        <thead>
          <tr>
            <th scope="col">Dogos</th>
            {paquetes.map((p) => (
              <th key={p.id} scope="col">
                {p.name}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {cantidadesDe(paquetes).map((cantidad) => (
            // Toda la fila se toca; el botón de la cantidad es el que se alcanza con teclado y su
            // clic sube hasta aquí, así que no lleva onClick propio.
            <tr key={cantidad} onClick={() => onCantidad(cantidad)}>
              <th scope="row">
                <button type="button" className="tabla-precios__cantidad">
                  {formatCantidad(cantidad)}
                  <span className="sr"> dogos: cambiar precios</span>
                </button>
              </th>
              {paquetes.map((p) => {
                const precio = p.prices[cantidad];
                return precio === undefined ? (
                  <td key={p.id} className="tabla-precios__vacio">
                    <span aria-hidden="true">—</span>
                    <span className="sr">No se ofrece</span>
                  </td>
                ) : (
                  <td key={p.id}>{formatPesos(precio)}</td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
