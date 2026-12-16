/**
 * Una cantidad de dogos con el precio de cada paquete. Nueva (250) crea su opción en el cotizador y su
 * fila en /eventos; si se cambia el número, sus precios se pasan al nuevo.
 */
import { formatCantidad } from '@gustito/shared/money';
import { useState, type SubmitEvent } from 'react';
import type { PaqueteEditable } from '../../lib/eventos';
import { erroresDeForm } from '../comun/api';
import { Campo, Confirmar, MensajeGeneral } from '../comun/Campo';
import {
  cantidadesDe,
  conCantidad,
  leerCantidad,
  leerPrecio,
  porDogo,
  precioEnCampo,
  problemaDeCantidad,
  problemaDePrecio,
  sinCantidad,
  sinPrecios,
  type PaqueteEnTabla,
} from './tabla';

interface Props {
  paquetes: readonly PaqueteEditable[];
  /** La cantidad que se cambia, o null si es nueva. */
  cantidad: number | null;
  onGuardar: (tabla: PaqueteEnTabla[], cantidad: number) => Promise<unknown>;
  onQuitar: (tabla: PaqueteEnTabla[]) => Promise<unknown>;
  onCancelar: () => void;
}

export function CantidadForm({ paquetes, cantidad, onGuardar, onQuitar, onCancelar }: Props) {
  const [texto, setTexto] = useState(cantidad === null ? '' : String(cantidad));
  const [precios, setPrecios] = useState(() =>
    paquetes.map((p) => precioEnCampo(cantidad === null ? undefined : p.prices[cantidad])),
  );
  const [errores, setErrores] = useState<Record<string, string>>({});
  const [general, setGeneral] = useState('');
  const [guardando, setGuardando] = useState(false);
  const numero = leerCantidad(texto);
  const sinQuitar = cantidad === null ? [] : sinPrecios(sinCantidad(paquetes, cantidad));

  async function enviar(evento: SubmitEvent<HTMLFormElement>) {
    evento.preventDefault();
    setGeneral('');
    const problemas: Record<string, string> = {};
    const problemaCantidad = problemaDeCantidad(texto, cantidadesDe(paquetes), cantidad);
    if (problemaCantidad) problemas['cantidad'] = problemaCantidad;
    precios.forEach((precio, i) => {
      const problema = problemaDePrecio(precio);
      if (problema) problemas[`precio-${i}`] = problema;
    });
    const valores = precios.map(leerPrecio);
    if (valores.every((v) => v === null)) problemas['prices'] = 'Pon el precio de al menos un paquete';

    const tabla = numero === null ? [] : conCantidad(paquetes, cantidad, numero, valores);
    const vacio = Object.keys(problemas).length === 0 ? sinPrecios(tabla)[0] : undefined;
    if (vacio) problemas['prices'] = `«${vacio}» se quedaría sin ningún precio: ponle su precio aquí.`;

    setErrores(problemas);
    if (Object.keys(problemas).length > 0 || numero === null) {
      setGeneral('Revisa lo que está marcado.');
      return;
    }
    setGuardando(true);
    try {
      await onGuardar(tabla, numero);
    } catch (error) {
      setGuardando(false);
      const { porCampo, general: mensaje } = erroresDeForm(error, ['prices']);
      setErrores(porCampo);
      setGeneral(mensaje);
    }
  }

  return (
    <form className="formulario" onSubmit={enviar} noValidate>
      <Campo
        id="cantidad"
        etiqueta="¿Cuántos dogos?"
        ayuda={
          cantidad === null
            ? 'Por ejemplo: 250. Sale como otra opción en el cotizador.'
            : 'Si cambias el número, sus precios se pasan al nuevo.'
        }
        error={errores['cantidad']}
      >
        <input
          inputMode="numeric"
          autoComplete="off"
          maxLength={5}
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          data-enfoque={cantidad === null ? '' : undefined}
        />
      </Campo>

      <fieldset className="grupo">
        <legend className="grupo__titulo">Precio de cada paquete</legend>
        <p className="campo__ayuda">
          El total del evento. Déjalo vacío si ese paquete no se ofrece con esta cantidad.
        </p>
        {errores['prices'] && <p className="campo__error">{errores['prices']}</p>}
        <div className="ev-precios">
          {paquetes.map((p, i) => (
            <Campo
              key={p.id}
              id={`precio-${i}`}
              etiqueta={p.name}
              prefijo="$"
              ayuda={porDogo(precios[i] ?? '', numero) || 'No se ofrece'}
              error={errores[`precio-${i}`]}
            >
              <input
                inputMode="numeric"
                autoComplete="off"
                maxLength={8}
                value={precios[i] ?? ''}
                onChange={(e) => setPrecios(precios.map((v, j) => (j === i ? e.target.value : v)))}
                data-enfoque={cantidad !== null && i === 0 ? '' : undefined}
              />
            </Campo>
          ))}
        </div>
      </fieldset>

      <MensajeGeneral texto={general} />
      <div className="formulario__acciones">
        <button type="submit" className="boton" disabled={guardando}>
          {guardando ? 'Guardando…' : cantidad === null ? 'Agregar cantidad' : 'Guardar precios'}
        </button>
        <button type="button" className="boton boton--claro" onClick={onCancelar}>
          Cancelar
        </button>
        {cantidad !== null &&
          (sinQuitar.length === 0 ? (
            <Confirmar
              texto={`Quitar ${formatCantidad(cantidad)} dogos`}
              pregunta={`¿Quitar ${formatCantidad(cantidad)} dogos? Sale de la tabla y del cotizador.`}
              confirmar="Sí, quitarla"
              onConfirmar={() => onQuitar(sinCantidad(paquetes, cantidad))}
              onError={setGeneral}
            />
          ) : (
            <p className="ev-nota">
              No se puede quitar: es la única cantidad de «{sinQuitar[0]}». Ponle precio en otra cantidad
              primero.
            </p>
          ))}
      </div>
    </form>
  );
}
