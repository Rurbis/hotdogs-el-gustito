/**
 * Una categoría con sus productos. Normal: tocar un producto lo abre y el switch dice si hay.
 * En modo ordenar: flechas para subir y bajar productos y la categoría misma.
 */
import type { CategoriaEditable, ProductoEditable } from '../../lib/menu';
import { textoPrecios } from './estado';

interface Props {
  categoria: CategoriaEditable;
  ordenando: boolean;
  primera: boolean;
  ultima: boolean;
  onAbrir: (producto: ProductoEditable) => void;
  onAgregar: () => void;
  onEditar: () => void;
  onCambiarHay: (producto: ProductoEditable) => void;
  onMoverProducto: (indice: number, paso: -1 | 1) => void;
  onMoverCategoria: (paso: -1 | 1) => void;
}

export function SeccionCategoria(props: Props) {
  const { categoria, ordenando, primera, ultima } = props;
  const { items } = categoria;
  const hayAlgo = items.some((i) => i.isAvailable);

  return (
    <section className="cat" id={`c-${categoria.slug}`} aria-labelledby={`c-${categoria.slug}-t`}>
      <div className="cat__cabeza">
        <h2 className="cat__titulo" id={`c-${categoria.slug}-t`}>
          {categoria.name}
        </h2>
        {ordenando ? (
          <Flechas
            nombre={`la pestaña ${categoria.name}`}
            id={`cat-${categoria.id}`}
            arriba={!primera}
            abajo={!ultima}
            onMover={props.onMoverCategoria}
          />
        ) : (
          <button type="button" className="boton boton--chico boton--claro" onClick={props.onEditar}>
            Editar<span className="sr"> la pestaña {categoria.name}</span>
          </button>
        )}
      </div>

      {categoria.extras.length > 0 && (
        <p className="cat__extras">
          <strong>{categoria.extrasTitle ?? 'Opciones'}:</strong> {categoria.extras.join(' · ')}
        </p>
      )}
      {!hayAlgo && (
        <p className="cat__aviso">
          {items.length === 0 ? 'Todavía no tiene productos' : 'Todo está agotado'}, así que esta pestaña no
          sale en la página.
        </p>
      )}

      {items.length > 0 && (
        <ul className="productos">
          {items.map((producto, indice) => (
            <li key={producto.id} className={`producto${producto.isAvailable ? '' : ' producto--agotado'}`}>
              {ordenando ? (
                <>
                  <span className="producto__dato">
                    <span className="producto__nombre">{producto.name}</span>
                    <span className="producto__precios">{textoPrecios(producto)}</span>
                  </span>
                  <Flechas
                    nombre={producto.name}
                    id={`prod-${producto.id}`}
                    arriba={indice > 0}
                    abajo={indice < items.length - 1}
                    onMover={(paso) => props.onMoverProducto(indice, paso)}
                  />
                </>
              ) : (
                <>
                  <button type="button" className="producto__dato" onClick={() => props.onAbrir(producto)}>
                    <span className="producto__nombre">{producto.name}</span>
                    <span className="producto__precios">
                      {textoPrecios(producto)}
                      <span className="sr">. Toca para cambiarlo.</span>
                    </span>
                  </button>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={producto.isAvailable}
                    aria-label={`Hay ${producto.name}`}
                    className="hay"
                    onClick={() => props.onCambiarHay(producto)}
                  >
                    <span className="hay__punto" aria-hidden="true" />
                    <span aria-hidden="true">{producto.isAvailable ? 'Hay' : 'Agotado'}</span>
                  </button>
                </>
              )}
            </li>
          ))}
        </ul>
      )}

      {!ordenando && (
        <button type="button" className="agregar" onClick={props.onAgregar}>
          + Agregar a {categoria.name}
        </button>
      )}
    </section>
  );
}

interface FlechasProps {
  nombre: string;
  id: string;
  arriba: boolean;
  abajo: boolean;
  onMover: (paso: -1 | 1) => void;
}

function Flechas({ nombre, id, arriba, abajo, onMover }: FlechasProps) {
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
