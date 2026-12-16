/**
 * Una lista de la sección de eventos (lo que incluye cada dogo, la barra, lo de costo extra, lo que
 * llevamos, las ocasiones): cada cosa en su renglón. Las flechas salen solo con "Cambiar el orden",
 * como en el menú: así los renglones quedan anchos. Se guarda completa.
 */
import type { EventListKind } from '@gustito/shared';
import { useRef, useState, type SubmitEvent } from 'react';
import { MAXIMO_EN_LISTA } from '../../lib/topes';
import { erroresDeForm } from '../comun/api';
import { Campo, MensajeGeneral } from '../comun/Campo';
import { enfocarFlecha, Flechas } from '../comun/Flechas';
import { mover } from '../menu/estado';
import { LISTAS, limpiarLista, problemaDeLista } from './tabla';

interface Props {
  tipo: EventListKind;
  lista: readonly string[];
  onGuardar: (lista: string[]) => Promise<unknown>;
  onCancelar: () => void;
}

interface Cosa {
  /** Para que React no revuelva los campos al mover un renglón. */
  clave: number;
  texto: string;
}

export function ListaForm({ tipo, lista, onGuardar, onCancelar }: Props) {
  const datos = LISTAS[tipo];
  const siguiente = useRef(lista.length);
  const [cosas, setCosas] = useState<Cosa[]>(() => lista.map((texto, clave) => ({ clave, texto })));
  const [nueva, setNueva] = useState('');
  const [error, setError] = useState('');
  const [general, setGeneral] = useState('');
  const [guardando, setGuardando] = useState(false);
  const [ordenando, setOrdenando] = useState(false);
  const llena = cosas.length >= MAXIMO_EN_LISTA;

  function agregar() {
    const texto = nueva.trim();
    if (!texto) return;
    const problema = problemaDeLista([...cosas.map((c) => c.texto), texto]);
    if (problema) {
      setError(problema.replace('está dos veces', 'ya está en la lista'));
      return;
    }
    setCosas([...cosas, { clave: siguiente.current++, texto }]);
    setNueva('');
    setError('');
  }

  function moverCosa(indice: number, paso: -1 | 1) {
    const clave = cosas[indice]?.clave;
    setCosas(mover(cosas, indice, paso));
    enfocarFlecha(`cosa-${clave}`, paso);
  }

  function quitar(indice: number) {
    setCosas(cosas.filter((_, i) => i !== indice));
    document.getElementById('cosa-nueva')?.focus();
  }

  async function enviar(evento: SubmitEvent<HTMLFormElement>) {
    evento.preventDefault();
    setGeneral('');
    // Lo que quedó escrito sin tocar "Agregar" también cuenta.
    const final = limpiarLista([...cosas.map((c) => c.texto), nueva]);
    const problema = problemaDeLista(final);
    if (problema) {
      setGeneral(problema);
      return;
    }
    setGuardando(true);
    try {
      await onGuardar(final);
    } catch (fallo) {
      setGuardando(false);
      setGeneral(erroresDeForm(fallo, []).general);
    }
  }

  return (
    <form className="formulario" onSubmit={enviar} noValidate>
      <p className="campo__ayuda">{datos.ayuda} Si la dejas vacía, no sale en tu página.</p>
      {cosas.length > 1 && (
        <div className="ev-orden">
          <button
            type="button"
            className={`boton boton--chico${ordenando ? '' : ' boton--claro'}`}
            aria-pressed={ordenando}
            onClick={() => setOrdenando(!ordenando)}
          >
            {ordenando ? 'Listo' : 'Cambiar el orden'}
          </button>
          {ordenando && <p className="ev-nota">Usa las flechas. Se guarda con «Guardar lista».</p>}
        </div>
      )}

      {cosas.length > 0 ? (
        <ol className="ev-cosas" aria-label={datos.titulo}>
          {cosas.map((cosa, i) => {
            const nombre = cosa.texto.trim() || `el renglón ${i + 1}`;
            return (
              <li key={cosa.clave} className="ev-cosa">
                <span className="campo__caja">
                  <input
                    className="campo__control"
                    aria-label={`Renglón ${i + 1}`}
                    maxLength={80}
                    autoComplete="off"
                    value={cosa.texto}
                    onChange={(e) =>
                      setCosas(
                        cosas.map((c) => (c.clave === cosa.clave ? { ...c, texto: e.target.value } : c)),
                      )
                    }
                  />
                </span>
                {ordenando ? (
                  <Flechas
                    nombre={nombre}
                    id={`cosa-${cosa.clave}`}
                    arriba={i > 0}
                    abajo={i < cosas.length - 1}
                    onMover={(paso) => moverCosa(i, paso)}
                  />
                ) : (
                  <button type="button" className="ev-cosa__quitar" onClick={() => quitar(i)}>
                    <span aria-hidden="true">✕</span>
                    <span className="sr">Quitar {nombre}</span>
                  </button>
                )}
              </li>
            );
          })}
        </ol>
      ) : (
        <p className="cat__aviso">La lista está vacía: esta parte no sale en tu página.</p>
      )}

      {llena ? (
        <p className="ev-nota">Ya tiene {MAXIMO_EN_LISTA}, el máximo. Quita una para agregar otra.</p>
      ) : (
        <div className="ev-agregar">
          <Campo
            id="cosa-nueva"
            etiqueta="Agregar a la lista"
            ayuda={`Por ejemplo: ${datos.ejemplo}`}
            error={error}
          >
            <input
              maxLength={80}
              autoComplete="off"
              value={nueva}
              onChange={(e) => {
                setNueva(e.target.value);
                setError('');
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  agregar();
                }
              }}
              data-enfoque={cosas.length === 0 ? '' : undefined}
            />
          </Campo>
          <button type="button" className="boton boton--claro" onClick={agregar}>
            Agregar
          </button>
        </div>
      )}

      <MensajeGeneral texto={general} />
      <div className="formulario__acciones">
        <button type="submit" className="boton" disabled={guardando}>
          {guardando ? 'Guardando…' : 'Guardar lista'}
        </button>
        <button type="button" className="boton boton--claro" onClick={onCancelar}>
          Cancelar
        </button>
      </div>
    </form>
  );
}
