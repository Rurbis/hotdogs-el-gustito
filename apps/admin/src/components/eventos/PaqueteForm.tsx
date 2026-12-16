/**
 * Un paquete: su nombre, lo que incluye, su precio para cada cantidad de dogos y su lugar en la
 * tabla. Lo que se guarda es la tabla completa con este paquete puesto (ver conPaquete).
 */
import { formatCantidad } from '@gustito/shared/money';
import { useState, type SubmitEvent } from 'react';
import type { PaqueteEditable } from '../../lib/eventos';
import { erroresDeForm } from '../comun/api';
import { Campo, Confirmar, MensajeGeneral, TextoLargo } from '../comun/Campo';
import {
  cantidadesDe,
  conPaquete,
  leerPrecio,
  porDogo,
  precioEnCampo,
  problemaDeNombre,
  problemaDePrecio,
  sinPaquete,
  type PaqueteEnTabla,
} from './tabla';

interface Props {
  paquetes: readonly PaqueteEditable[];
  /** El paquete que se cambia, o null si es nuevo. */
  indice: number | null;
  onGuardar: (tabla: PaqueteEnTabla[], nombre: string) => Promise<unknown>;
  onBorrar: (tabla: PaqueteEnTabla[]) => Promise<unknown>;
  onCancelar: () => void;
}

export function PaqueteForm({ paquetes, indice, onGuardar, onBorrar, onCancelar }: Props) {
  const actual = indice === null ? null : (paquetes[indice] ?? null);
  const cantidades = cantidadesDe(paquetes);
  const lugares = paquetes.length + (actual ? 0 : 1);
  const [nombre, setNombre] = useState(actual?.name ?? '');
  const [incluye, setIncluye] = useState(actual?.includes ?? '');
  const [precios, setPrecios] = useState<Record<number, string>>(() =>
    Object.fromEntries(cantidades.map((n) => [n, precioEnCampo(actual?.prices[n])])),
  );
  const [lugar, setLugar] = useState(indice ?? paquetes.length);
  const [errores, setErrores] = useState<Record<string, string>>({});
  const [general, setGeneral] = useState('');
  const [guardando, setGuardando] = useState(false);

  async function enviar(evento: SubmitEvent<HTMLFormElement>) {
    evento.preventDefault();
    setGeneral('');
    const problemas: Record<string, string> = {};
    const problemaNombre = problemaDeNombre(nombre, paquetes, indice);
    if (problemaNombre) problemas['name'] = problemaNombre;
    if (!incluye.trim()) problemas['includes'] = 'Escribe qué incluye';
    for (const n of cantidades) {
      const problema = problemaDePrecio(precios[n] ?? '');
      if (problema) problemas[`precio-${n}`] = problema;
    }
    if (cantidades.every((n) => leerPrecio(precios[n] ?? '') === null)) {
      problemas['prices'] = 'Pon el precio de al menos una cantidad';
    }
    setErrores(problemas);
    if (Object.keys(problemas).length > 0) {
      setGeneral('Revisa lo que está marcado.');
      return;
    }

    const paquete: PaqueteEnTabla = {
      id: actual?.id ?? null,
      name: nombre.trim(),
      includes: incluye.trim(),
      prices: Object.fromEntries(
        cantidades.flatMap((n) => {
          const precio = leerPrecio(precios[n] ?? '');
          return precio === null ? [] : [[n, precio]];
        }),
      ),
    };
    setGuardando(true);
    try {
      await onGuardar(conPaquete(paquetes, indice, paquete, lugar), paquete.name);
    } catch (error) {
      setGuardando(false);
      const { porCampo, general: mensaje } = erroresDeForm(error, ['name', 'includes', 'prices']);
      setErrores(porCampo);
      setGeneral(mensaje);
    }
  }

  return (
    <form className="formulario" onSubmit={enviar} noValidate>
      <Campo id="paquete-nombre" etiqueta="Nombre" ayuda="Por ejemplo: Paquete 4" error={errores['name']}>
        <input
          maxLength={40}
          autoComplete="off"
          value={nombre}
          onChange={(e) => setNombre(e.target.value)}
          data-enfoque={actual ? undefined : ''}
        />
      </Campo>
      <Campo
        id="paquete-incluye"
        etiqueta="Qué incluye"
        ayuda="Sale junto al nombre. Por ejemplo: Lo de la lista + tocino y chorizo"
        error={errores['includes']}
      >
        <TextoLargo
          maxLength={120}
          autoComplete="off"
          value={incluye}
          onChange={(e) => setIncluye(e.target.value)}
        />
      </Campo>

      <fieldset className="grupo">
        <legend className="grupo__titulo">Precio por cantidad de dogos</legend>
        <p className="campo__ayuda">
          El total del evento. Déjalo vacío si este paquete no se ofrece con esa cantidad.
        </p>
        {errores['prices'] && <p className="campo__error">{errores['prices']}</p>}
        <div className="ev-precios">
          {cantidades.map((n, i) => (
            <Campo
              key={n}
              id={`precio-${n}`}
              etiqueta={`${formatCantidad(n)} dogos`}
              prefijo="$"
              ayuda={porDogo(precios[n] ?? '', n) || 'No se ofrece'}
              error={errores[`precio-${n}`]}
            >
              <input
                inputMode="numeric"
                autoComplete="off"
                maxLength={8}
                value={precios[n] ?? ''}
                onChange={(e) => setPrecios({ ...precios, [n]: e.target.value })}
                data-enfoque={actual && i === 0 ? '' : undefined}
              />
            </Campo>
          ))}
        </div>
      </fieldset>

      {lugares > 1 && (
        <fieldset className="grupo">
          <legend className="grupo__titulo">Lugar en la tabla</legend>
          <p className="campo__ayuda">
            El 1 va primero: a la izquierda en la tabla y arriba en el cotizador.
          </p>
          <div className="chips">
            {Array.from({ length: lugares }, (_, i) => (
              <label key={i} className="chip">
                <input
                  type="radio"
                  name="lugar"
                  className="sr"
                  checked={lugar === i}
                  onChange={() => setLugar(i)}
                />
                {i + 1}
              </label>
            ))}
          </div>
        </fieldset>
      )}

      <MensajeGeneral texto={general} />
      <div className="formulario__acciones">
        <button type="submit" className="boton" disabled={guardando}>
          {guardando ? 'Guardando…' : actual ? 'Guardar paquete' : 'Agregar paquete'}
        </button>
        <button type="button" className="boton boton--claro" onClick={onCancelar}>
          Cancelar
        </button>
        {actual &&
          indice !== null &&
          (paquetes.length > 1 ? (
            <Confirmar
              texto="Borrar paquete"
              pregunta={`¿Borrar «${actual.name}»? Sale de la tabla y del cotizador.`}
              confirmar="Sí, borrarlo"
              onConfirmar={() => onBorrar(sinPaquete(paquetes, indice))}
              onError={setGeneral}
            />
          ) : (
            <p className="ev-nota">Es tu único paquete: para borrarlo, primero agrega otro.</p>
          ))}
      </div>
    </form>
  );
}
