/**
 * Cambiar o agregar un producto. El precio va primero y ya enfocado: es lo que más se cambia.
 */
import { useState, type SubmitEvent } from 'react';
import type { ProductoEditable } from '../../lib/menu';
import { ErrorDeApi } from '../comun/api';
import { leerPrecio } from './estado';
import { Campo, Confirmar, MensajeGeneral } from '../comun/Campo';

export interface DatosProducto {
  name: string;
  description: string | null;
  price: number;
  priceWithFries: number | null;
  isAvailable: boolean;
}

interface Props {
  producto: ProductoEditable | null;
  /** La categoría tiene precios "con papas": el campo se muestra de una vez. */
  conPapas: boolean;
  onGuardar: (datos: DatosProducto) => Promise<unknown>;
  onBorrar: (() => Promise<unknown>) | null;
  onCancelar: () => void;
}

const comoTexto = (precio: number | null | undefined) => (precio == null ? '' : String(precio));

export function ProductoForm({ producto, conPapas, onGuardar, onBorrar, onCancelar }: Props) {
  const [nombre, setNombre] = useState(producto?.name ?? '');
  const [precio, setPrecio] = useState(comoTexto(producto?.price));
  const [precioPapas, setPrecioPapas] = useState(comoTexto(producto?.priceWithFries));
  const [verPapas, setVerPapas] = useState(conPapas || producto?.priceWithFries != null);
  const [descripcion, setDescripcion] = useState(producto?.description ?? '');
  const [hay, setHay] = useState(producto?.isAvailable ?? true);
  const [errores, setErrores] = useState<Record<string, string>>({});
  const [general, setGeneral] = useState('');
  const [guardando, setGuardando] = useState(false);

  async function enviar(evento: SubmitEvent<HTMLFormElement>) {
    evento.preventDefault();
    const solo = leerPrecio(precio);
    const papas = leerPrecio(verPapas ? precioPapas : '', { opcional: true });
    const locales: Record<string, string> = {};
    if (!nombre.trim()) locales['name'] = 'Escribe el nombre';
    if ('error' in solo) locales['price'] = solo.error;
    if ('error' in papas) locales['priceWithFries'] = papas.error;
    setErrores(locales);
    setGeneral('');
    if ('error' in solo || 'error' in papas || Object.keys(locales).length > 0) return;

    setGuardando(true);
    try {
      await onGuardar({
        name: nombre,
        description: descripcion,
        price: solo.precio,
        priceWithFries: papas.precio,
        isAvailable: hay,
      });
    } catch (error) {
      setGuardando(false);
      if (error instanceof ErrorDeApi && Object.keys(error.campos).length > 0)
        setErrores({ ...error.campos });
      else setGeneral(error instanceof Error ? error.message : 'No se pudo guardar.');
    }
  }

  return (
    <form className="formulario" onSubmit={enviar} noValidate>
      <MensajeGeneral texto={general} />
      <Campo id="precio" etiqueta="Precio" error={errores['price']} prefijo="$">
        <input
          id="precio"
          data-enfoque={producto ? '' : undefined}
          inputMode="numeric"
          autoComplete="off"
          enterKeyHint="done"
          value={precio}
          onChange={(e) => setPrecio(e.target.value)}
        />
      </Campo>

      {verPapas ? (
        <Campo
          id="papas"
          etiqueta="Con papas (opcional)"
          ayuda="Déjalo vacío si no se vende con papas."
          error={errores['priceWithFries']}
          prefijo="$"
        >
          <input
            id="papas"
            inputMode="numeric"
            autoComplete="off"
            enterKeyHint="done"
            value={precioPapas}
            onChange={(e) => setPrecioPapas(e.target.value)}
          />
        </Campo>
      ) : (
        <button type="button" className="enlace" onClick={() => setVerPapas(true)}>
          + Precio con papas
        </button>
      )}

      <Campo id="nombre" etiqueta="Nombre" error={errores['name']}>
        <input
          id="nombre"
          data-enfoque={producto ? undefined : ''}
          maxLength={60}
          autoComplete="off"
          value={nombre}
          onChange={(e) => setNombre(e.target.value)}
        />
      </Campo>

      <Campo
        id="descripcion"
        etiqueta="Descripción (opcional)"
        ayuda="Por ejemplo: Winies, lechuga y tomate."
        error={errores['description']}
      >
        <input
          id="descripcion"
          maxLength={120}
          autoComplete="off"
          value={descripcion}
          onChange={(e) => setDescripcion(e.target.value)}
        />
      </Campo>

      <label className="casilla">
        <input type="checkbox" checked={hay} onChange={(e) => setHay(e.target.checked)} />
        <span>
          <strong>Hay hoy</strong>
          <small>Si se acabó, no sale en la página hasta que lo vuelvas a marcar.</small>
        </span>
      </label>

      <div className="formulario__acciones">
        <button type="submit" className="boton" disabled={guardando}>
          {guardando ? 'Guardando…' : 'Guardar'}
        </button>
        <button type="button" className="boton boton--claro" onClick={onCancelar}>
          Cancelar
        </button>
      </div>

      {onBorrar && producto && (
        <Confirmar
          texto="Borrar producto"
          pregunta={`¿Borrar «${producto.name}» del menú? No se puede deshacer.`}
          confirmar="Sí, borrarlo"
          onConfirmar={onBorrar}
          onError={setGeneral}
        />
      )}
    </form>
  );
}
