/**
 * Reseñas del inicio: las que el dueño escogió, en su orden, y el link a su ficha de Google Maps.
 * Sin ninguna, esa parte no sale en la página.
 */
import { useState } from 'react';
import type { ResenaEditable, ResenasEditables } from '../../lib/resenas';
import { MAXIMO_RESENAS } from '../../lib/topes';
import { AvisoFlotante, useAviso } from '../comun/AvisoFlotante';
import { enfocarFlecha, Flechas } from '../comun/Flechas';
import { Hoja } from '../comun/Hoja';
import { useGuardado } from '../comun/useGuardado';
import { mover } from '../menu/estado';
import { Estrella } from './Estrella';
import { FichaForm } from './FichaForm';
import { enEstrellas, FUENTES } from './fuentes';
import { ResenaForm } from './ResenaForm';

function DeDonde({ resena }: { resena: ResenaEditable }) {
  const { rating } = resena;
  return (
    <span className="res-fila__fuente">
      {FUENTES[resena.source].nombre}
      {rating !== null && (
        <span className="estrellas">
          {[1, 2, 3, 4, 5].map((n) => (
            <Estrella key={n} llena={n <= rating} />
          ))}
          <span className="sr"> {enEstrellas(rating)}</span>
        </span>
      )}
    </span>
  );
}

export default function Resenas({ inicial, sitio }: { inicial: ResenasEditables; sitio: string }) {
  const [estado, setEstado] = useState(inicial);
  /** La reseña abierta, 'nueva' o ninguna. */
  const [abierta, setAbierta] = useState<ResenaEditable | 'nueva' | null>(null);
  const [aviso, setAviso] = useAviso();
  const { guardar, borrar } = useGuardado<ResenasEditables>('/api/resenas', setEstado, setAviso);
  const { resenas, ficha } = estado;
  const cerrar = () => setAbierta(null);

  function moverResena(indice: number, paso: -1 | 1) {
    const lista = mover(resenas, indice, paso);
    setEstado((e) => ({ ...e, resenas: lista }));
    enfocarFlecha(`resena-${indice + paso}`, paso);
    void guardar(
      'PUT',
      '/api/resenas/orden',
      lista.map((r) => r.id),
      'Orden guardado',
      true,
    ).catch(() => undefined);
  }

  return (
    <>
      <div className="car-arriba">
        <p className="car-arriba__ayuda">
          Escoge las que más te gusten y cópialas aquí. Con 3 a 6 basta para que se vean bien.
        </p>
        {resenas.length > 0 && (
          <a
            className="boton boton--chico boton--claro"
            href={`${sitio}/#resenas`}
            target="_blank"
            rel="noopener"
          >
            Ver en mi página <span className="sr">(se abre en otra pestaña)</span>
          </a>
        )}
      </div>

      <section className="cat" aria-labelledby="puestas-t">
        <h2 className="cat__titulo" id="puestas-t">
          Tus reseñas
        </h2>
        {resenas.length === 0 ? (
          <p className="cat__aviso">
            Todavía no hay reseñas, así que esa parte no sale en tu página. En cuanto pongas la primera, sale
            sola.
          </p>
        ) : (
          <ul className="ev-filas">
            {resenas.map((r, i) => (
              <li key={r.id} className="ev-fila">
                <button type="button" className="ev-fila__dato" onClick={() => setAbierta(r)}>
                  <span className="ev-fila__nombre">{r.author}</span>
                  <DeDonde resena={r} />
                  <span className="ev-fila__detalle ev-fila__detalle--corto">{r.body}</span>
                </button>
                {resenas.length > 1 && (
                  <Flechas
                    nombre={`la reseña de ${r.author}`}
                    id={`resena-${i}`}
                    arriba={i > 0}
                    abajo={i < resenas.length - 1}
                    onMover={(paso) => moverResena(i, paso)}
                  />
                )}
              </li>
            ))}
          </ul>
        )}
        {resenas.length < MAXIMO_RESENAS ? (
          <button type="button" className="agregar" onClick={() => setAbierta('nueva')}>
            + Nueva reseña
          </button>
        ) : (
          <p className="ev-nota">Ya tienes {MAXIMO_RESENAS} reseñas, el máximo.</p>
        )}
      </section>

      <section className="cat" aria-labelledby="ficha-t">
        <h2 className="cat__titulo" id="ficha-t">
          Tu ficha de Google Maps
        </h2>
        <p className="ev-ayuda">
          Debajo de tus reseñas sale un botón para ver las demás en Google, o dejarte una.
        </p>
        <FichaForm
          ficha={ficha}
          onGuardar={async (link) => {
            const nuevo = await guardar(
              'PUT',
              '/api/resenas/ficha',
              { link },
              link ? 'Link guardado' : 'Link quitado',
            );
            return nuevo.ficha;
          }}
        />
      </section>

      {abierta && (
        <Hoja titulo={abierta === 'nueva' ? 'Nueva reseña' : 'Reseña'} onCerrar={cerrar}>
          <ResenaForm
            resena={abierta === 'nueva' ? null : abierta}
            onCancelar={cerrar}
            onGuardar={async (datos) => {
              if (abierta === 'nueva') await guardar('POST', '/api/resenas', datos, 'Reseña agregada');
              else await guardar('PUT', `/api/resenas/${abierta.id}`, datos, 'Reseña guardada');
              cerrar();
            }}
            onBorrar={async () => {
              if (abierta === 'nueva') return;
              const { id } = abierta;
              borrar({
                antes: estado,
                quitar: (e) => ({ ...e, resenas: e.resenas.filter((r) => r.id !== id) }),
                metodo: 'DELETE',
                ruta: `/api/resenas/${id}`,
                listo: 'Reseña borrada',
              });
              cerrar();
            }}
          />
        </Hoja>
      )}

      <AvisoFlotante aviso={aviso} onCerrar={() => setAviso(null)} />
    </>
  );
}
