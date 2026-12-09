/**
 * La pantalla "Menú y precios" del panel. Guarda cada cambio al momento, uno tras otro (cola), y
 * se queda con el menú que devuelve el servidor cuando ya no hay nada pendiente.
 * El switch de "hay" y las flechas cambian la pantalla antes de que el servidor conteste; si falla,
 * se vuelve a leer el menú guardado y se avisa.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import type { MenuEditable, ProductoEditable } from '../../lib/menu';
import { pedir } from './api';
import { CategoriaForm } from './CategoriaForm';
import { cambiarProducto, cuerpoProducto, mover, ordenarCategoriasEn, ordenarProductosEn } from './estado';
import { Hoja } from './Hoja';
import { ProductoForm } from './ProductoForm';
import { SeccionCategoria } from './SeccionCategoria';

type Abierta =
  | { tipo: 'producto'; categoriaId: number; producto: ProductoEditable | null }
  | { tipo: 'categoria'; categoriaId: number | null }
  | null;

interface Aviso {
  tipo: 'ok' | 'error';
  texto: string;
}

type Metodo = Parameters<typeof pedir>[0];

export default function MenuEditor({ inicial, sitio }: { inicial: MenuEditable; sitio: string }) {
  const [menu, setMenu] = useState(inicial);
  const [abierta, setAbierta] = useState<Abierta>(null);
  const [ordenando, setOrdenando] = useState(false);
  const [aviso, setAviso] = useState<Aviso | null>(null);
  const cola = useRef<Promise<unknown>>(Promise.resolve());
  const pendientes = useRef(0);

  useEffect(() => {
    if (aviso?.tipo !== 'ok') return;
    const reloj = setTimeout(() => setAviso(null), 2500);
    return () => clearTimeout(reloj);
  }, [aviso]);

  /** Manda un cambio. `adelantado`: la pantalla ya lo muestra; si falla se relee el menú. */
  const guardar = useCallback(
    (metodo: Metodo, ruta: string, cuerpo: unknown, listo: string, adelantado = false) => {
      pendientes.current++;
      const tarea = cola.current.then(async () => {
        try {
          const nuevo = await pedir(metodo, ruta, cuerpo);
          if (--pendientes.current === 0) setMenu(nuevo);
          setAviso({ tipo: 'ok', texto: listo });
          return nuevo;
        } catch (error) {
          pendientes.current--;
          if (adelantado) {
            setAviso({
              tipo: 'error',
              texto: error instanceof Error ? error.message : 'No se pudo guardar.',
            });
            pedir('GET', '/api/menu')
              .then((guardado) => pendientes.current === 0 && setMenu(guardado))
              .catch(() => undefined);
          }
          throw error;
        }
      });
      cola.current = tarea.catch(() => undefined);
      return tarea;
    },
    [],
  );

  const enCola = (promesa: Promise<unknown>) => promesa.catch(() => undefined);
  const cerrar = () => setAbierta(null);
  const categoriaAbierta =
    abierta?.categoriaId != null ? menu.categorias.find((c) => c.id === abierta.categoriaId) : undefined;

  function cambiarHay(producto: ProductoEditable) {
    const nuevo = { ...producto, isAvailable: !producto.isAvailable };
    setMenu((m) => cambiarProducto(m, nuevo));
    const listo = nuevo.isAvailable ? `${producto.name}: ya sale en la página` : `${producto.name}: agotado`;
    void enCola(guardar('PUT', `/api/menu/productos/${producto.id}`, cuerpoProducto(nuevo), listo, true));
  }

  /** Después de mover, el foco sigue en la flecha (o en la otra, si ya llegó a la orilla). */
  function enfocar(id: string, paso: -1 | 1) {
    // setTimeout y no requestAnimationFrame: corre después de que React acomoda la lista, aun con la pestaña en segundo plano.
    setTimeout(() => {
      const flecha = document.getElementById(
        `${id}-${paso < 0 ? 'subir' : 'bajar'}`,
      ) as HTMLButtonElement | null;
      const otra = document.getElementById(`${id}-${paso < 0 ? 'bajar' : 'subir'}`);
      (flecha && !flecha.disabled ? flecha : otra)?.focus();
    });
  }

  function moverProducto(categoriaId: number, indice: number, paso: -1 | 1) {
    const categoria = menu.categorias.find((c) => c.id === categoriaId);
    if (!categoria) return;
    const ids = mover(
      categoria.items.map((i) => i.id),
      indice,
      paso,
    );
    setMenu((m) => ordenarProductosEn(m, categoriaId, ids));
    enfocar(`prod-${categoria.items[indice]?.id}`, paso);
    void enCola(guardar('PUT', `/api/menu/categorias/${categoriaId}/orden`, ids, 'Orden guardado', true));
  }

  function moverCategoria(indice: number, paso: -1 | 1) {
    const ids = mover(
      menu.categorias.map((c) => c.id),
      indice,
      paso,
    );
    setMenu((m) => ordenarCategoriasEn(m, ids));
    enfocar(`cat-${menu.categorias[indice]?.id}`, paso);
    void enCola(guardar('PUT', '/api/menu/categorias/orden', ids, 'Orden de las pestañas guardado', true));
  }

  return (
    <>
      <div className="menu-arriba">
        <p className="menu-arriba__ayuda">
          Toca un producto para cambiar su precio. Lo que guardes sale en tu página en cuanto la recargues.
        </p>
        <div className="menu-arriba__botones">
          <button
            type="button"
            className={`boton boton--chico${ordenando ? '' : ' boton--claro'}`}
            aria-pressed={ordenando}
            onClick={() => setOrdenando(!ordenando)}
          >
            {ordenando ? 'Listo' : 'Cambiar el orden'}
          </button>
          <a
            className="boton boton--chico boton--claro"
            href={`${sitio}/#menu`}
            target="_blank"
            rel="noopener"
          >
            Ver en mi página <span className="sr">(se abre en otra pestaña)</span>
          </a>
        </div>
        {ordenando && <p className="menu-arriba__nota">Usa las flechas. Cada movimiento se guarda solo.</p>}
      </div>

      <nav className="saltos" aria-label="Ir a una categoría">
        {menu.categorias.map((c) => (
          <a key={c.id} href={`#c-${c.slug}`} className="salto">
            {c.name}
          </a>
        ))}
      </nav>

      {menu.categorias.length === 0 && (
        <p className="cat__aviso">El menú está vacío. Agrega una categoría, como “Dogos”, para empezar.</p>
      )}

      {menu.categorias.map((categoria, indice) => (
        <SeccionCategoria
          key={categoria.id}
          categoria={categoria}
          ordenando={ordenando}
          primera={indice === 0}
          ultima={indice === menu.categorias.length - 1}
          onAbrir={(producto) => setAbierta({ tipo: 'producto', categoriaId: categoria.id, producto })}
          onAgregar={() => setAbierta({ tipo: 'producto', categoriaId: categoria.id, producto: null })}
          onEditar={() => setAbierta({ tipo: 'categoria', categoriaId: categoria.id })}
          onCambiarHay={cambiarHay}
          onMoverProducto={(i, paso) => moverProducto(categoria.id, i, paso)}
          onMoverCategoria={(paso) => moverCategoria(indice, paso)}
        />
      ))}

      {!ordenando && (
        <button
          type="button"
          className="agregar agregar--categoria"
          onClick={() => setAbierta({ tipo: 'categoria', categoriaId: null })}
        >
          + Nueva categoría
        </button>
      )}

      {abierta?.tipo === 'producto' && categoriaAbierta && (
        <Hoja
          titulo={abierta.producto ? abierta.producto.name : `Nuevo en ${categoriaAbierta.name}`}
          onCerrar={cerrar}
        >
          <ProductoForm
            producto={abierta.producto}
            conPapas={categoriaAbierta.items.some((i) => i.priceWithFries !== null)}
            onCancelar={cerrar}
            onGuardar={async (datos) => {
              const { producto } = abierta;
              await (producto
                ? guardar(
                    'PUT',
                    `/api/menu/productos/${producto.id}`,
                    datos,
                    `${datos.name.trim()}: guardado`,
                  )
                : guardar(
                    'POST',
                    `/api/menu/categorias/${abierta.categoriaId}/productos`,
                    datos,
                    'Producto agregado',
                  ));
              cerrar();
            }}
            onBorrar={
              abierta.producto
                ? async () => {
                    await guardar(
                      'DELETE',
                      `/api/menu/productos/${abierta.producto?.id}`,
                      undefined,
                      'Producto borrado',
                    );
                    cerrar();
                  }
                : null
            }
          />
        </Hoja>
      )}

      {abierta?.tipo === 'categoria' && (abierta.categoriaId === null || categoriaAbierta) && (
        <Hoja
          titulo={categoriaAbierta ? `Pestaña ${categoriaAbierta.name}` : 'Nueva categoría'}
          onCerrar={cerrar}
        >
          <CategoriaForm
            categoria={categoriaAbierta ?? null}
            fotos={menu.fotos}
            onCancelar={cerrar}
            onGuardar={async (datos, foto) => {
              if (!categoriaAbierta) {
                await guardar('POST', '/api/menu/categorias', datos, 'Categoría agregada');
              } else {
                await guardar(
                  'PUT',
                  `/api/menu/categorias/${categoriaAbierta.id}`,
                  datos,
                  'Pestaña guardada',
                );
                if (foto !== undefined) {
                  await guardar(
                    'PUT',
                    `/api/menu/categorias/${categoriaAbierta.id}/foto`,
                    foto ?? { key: null },
                    'Pestaña guardada',
                  );
                }
              }
              cerrar();
            }}
            onBorrar={
              categoriaAbierta
                ? async () => {
                    await guardar(
                      'DELETE',
                      `/api/menu/categorias/${categoriaAbierta.id}`,
                      undefined,
                      'Categoría borrada',
                    );
                    cerrar();
                  }
                : null
            }
          />
        </Hoja>
      )}

      <div className="aviso-flotante" role="status" aria-live="polite">
        {aviso && (
          <p className={`aviso-flotante__texto aviso-flotante__texto--${aviso.tipo}`}>
            <span aria-hidden="true">{aviso.tipo === 'ok' ? '✓' : '!'}</span> {aviso.texto}
            {aviso.tipo === 'error' && (
              <button
                type="button"
                className="aviso-flotante__cerrar"
                onClick={() => setAviso(null)}
                aria-label="Cerrar aviso"
              >
                <span aria-hidden="true">✕</span>
              </button>
            )}
          </p>
        )}
      </div>
    </>
  );
}
