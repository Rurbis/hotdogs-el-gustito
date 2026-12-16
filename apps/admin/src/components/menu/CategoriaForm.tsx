/**
 * Cambiar o agregar una categoría (una pestaña del menú): nombre, su lista de opciones
 * (las salsas del boneless) y la foto que sale junto a sus precios.
 */
import { useState, type SubmitEvent } from 'react';
import type { CategoriaEditable, FotoElegible } from '../../lib/menu';
import { MAXIMO_OPCIONES } from '../../lib/topes';
import { ErrorDeApi } from '../comun/api';
import { Campo, Confirmar, MensajeGeneral } from '../comun/Campo';
import { ElegirFoto, type FotoElegida } from '../comun/ElegirFoto';

export interface DatosCategoria {
  name: string;
  extrasTitle: string | null;
  extras: string[];
}

interface Props {
  categoria: CategoriaEditable | null;
  fotos: readonly FotoElegible[];
  onGuardar: (datos: DatosCategoria, foto: FotoElegida | undefined) => Promise<unknown>;
  onBorrar: (() => Promise<unknown>) | null;
  onCancelar: () => void;
}

export function CategoriaForm({ categoria, fotos, onGuardar, onBorrar, onCancelar }: Props) {
  const [nombre, setNombre] = useState(categoria?.name ?? '');
  const [tituloLista, setTituloLista] = useState(categoria?.extrasTitle ?? '');
  const [opciones, setOpciones] = useState<string[]>([...(categoria?.extras ?? [])]);
  const [nueva, setNueva] = useState('');
  const [foto, setFoto] = useState<FotoElegida>(categoria?.foto ?? null);
  const [errores, setErrores] = useState<Record<string, string>>({});
  const [general, setGeneral] = useState('');
  const [guardando, setGuardando] = useState(false);

  function agregarOpcion() {
    const texto = nueva.trim();
    if (!texto) return;
    if (opciones.some((o) => o.toLocaleLowerCase('es-MX') === texto.toLocaleLowerCase('es-MX'))) {
      setErrores((e) => ({ ...e, extras: `«${texto}» ya está en la lista` }));
      return;
    }
    setOpciones([...opciones, texto]);
    setNueva('');
    setErrores((anteriores) => {
      const resto = { ...anteriores };
      delete resto['extras'];
      return resto;
    });
  }

  async function enviar(evento: SubmitEvent<HTMLFormElement>) {
    evento.preventDefault();
    setGeneral('');
    if (!nombre.trim()) {
      setErrores({ name: 'Escribe el nombre de la pestaña' });
      return;
    }
    // Lo que quedó escrito sin tocar "Agregar" también cuenta.
    const extras = nueva.trim() ? [...opciones, nueva.trim()] : opciones;
    const cambioFoto =
      categoria && (foto?.key !== categoria.foto?.key || foto?.cutout !== categoria.foto?.cutout)
        ? foto
        : undefined;

    setGuardando(true);
    try {
      await onGuardar({ name: nombre, extrasTitle: tituloLista, extras }, cambioFoto);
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
      <Campo id="categoria" etiqueta="Nombre de la pestaña" error={errores['name']}>
        <input
          id="categoria"
          data-enfoque=""
          maxLength={40}
          autoComplete="off"
          value={nombre}
          onChange={(e) => setNombre(e.target.value)}
        />
      </Campo>

      <fieldset className="grupo">
        <legend className="grupo__titulo">Lista de opciones (opcional)</legend>
        <p className="campo__ayuda">Para cosas como las salsas del boneless. Sale debajo de los precios.</p>
        <Campo
          id="lista"
          etiqueta="Título de la lista"
          ayuda="Por ejemplo: Salsas"
          error={errores['extrasTitle']}
        >
          <input
            id="lista"
            maxLength={40}
            autoComplete="off"
            value={tituloLista}
            onChange={(e) => setTituloLista(e.target.value)}
          />
        </Campo>
        {opciones.length > 0 && (
          <ul className="opciones" aria-label="Opciones de la lista">
            {opciones.map((opcion) => (
              <li key={opcion} className="opcion">
                <span>{opcion}</span>
                <button
                  type="button"
                  className="opcion__quitar"
                  aria-label={`Quitar ${opcion}`}
                  onClick={() => setOpciones(opciones.filter((o) => o !== opcion))}
                >
                  <span aria-hidden="true">✕</span>
                </button>
              </li>
            ))}
          </ul>
        )}
        {opciones.length >= MAXIMO_OPCIONES ? (
          <p className="campo__ayuda">Ya tiene {MAXIMO_OPCIONES}, el máximo. Quita una para agregar otra.</p>
        ) : (
          <div className="agregar-opcion">
            <Campo id="nueva" etiqueta="Agregar opción" error={errores['extras']}>
              <input
                id="nueva"
                maxLength={40}
                autoComplete="off"
                enterKeyHint="enter"
                value={nueva}
                onChange={(e) => setNueva(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    agregarOpcion();
                  }
                }}
              />
            </Campo>
            <button type="button" className="boton boton--claro" onClick={agregarOpcion}>
              Agregar
            </button>
          </div>
        )}
      </fieldset>

      {categoria ? (
        <ElegirFoto
          titulo="Foto de la pestaña"
          ayuda="Sale junto a los precios. Sin foto, usa la de la pestaña de al lado."
          fotos={fotos}
          elegida={foto}
          error={errores['key']}
          conRecorte
          onElegir={setFoto}
        />
      ) : (
        <p className="campo__ayuda">La foto de la pestaña se escoge después de crearla.</p>
      )}

      <div className="formulario__acciones">
        <button type="submit" className="boton" disabled={guardando}>
          {guardando ? 'Guardando…' : 'Guardar'}
        </button>
        <button type="button" className="boton boton--claro" onClick={onCancelar}>
          Cancelar
        </button>
      </div>

      {onBorrar && categoria && (
        <Confirmar
          texto="Borrar categoría"
          pregunta={
            categoria.items.length > 0
              ? `¿Borrar «${categoria.name}» y sus ${categoria.items.length} productos?`
              : `¿Borrar «${categoria.name}»?`
          }
          confirmar="Sí, borrarla"
          onConfirmar={onBorrar}
          onError={setGeneral}
        />
      )}
    </form>
  );
}
