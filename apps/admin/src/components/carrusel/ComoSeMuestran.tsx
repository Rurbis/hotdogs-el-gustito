/**
 * "¿Cómo se muestran?" (tira, abanico o que el cliente escoja) y, si escoge el cliente, "¿Cuál ven
 * primero?". Cada opción trae una muestra chica hecha con las fotos de verdad, para que el dueño
 * sepa cuál es cuál sin tener que abrir la página.
 */
import type { CarouselSettings } from '@gustito/shared';
import type { FotoDeCarrusel } from '../../lib/carrusel';
import { urlDeFoto } from '../fotos/url';

type Forma = CarouselSettings['display'];
type Vista = CarouselSettings['firstView'];

const FORMAS: readonly { valor: Forma; titulo: string; texto: string }[] = [
  { valor: 'tira', titulo: 'Solo en tira', texto: 'Una fila inclinada que avanza sola.' },
  { valor: 'abanico', titulo: 'Solo en abanico', texto: 'Abiertas como baraja; pasan de una en una.' },
  { valor: 'ambos', titulo: 'Que el cliente escoja', texto: 'Sale un botón para cambiar entre las dos.' },
];

const NOMBRE: Record<Vista, string> = { tira: 'Tira', abanico: 'Abanico' };

interface Props {
  ajuste: CarouselSettings;
  /** Las fotos para las muestras: las del carrusel, o cualquiera si está vacío. */
  fotos: readonly FotoDeCarrusel[];
  onCambiar: (ajuste: CarouselSettings, listo: string) => void;
}

export function ComoSeMuestran({ ajuste, fotos, onCambiar }: Props) {
  return (
    <section className="cat" aria-labelledby="car-forma">
      <h2 id="car-forma" className="cat__titulo">
        ¿Cómo se muestran?
      </h2>
      <div className="formas" role="radiogroup" aria-labelledby="car-forma">
        {FORMAS.map((forma) => (
          <label key={forma.valor} className="forma">
            <input
              type="radio"
              name="forma"
              className="sr"
              value={forma.valor}
              checked={ajuste.display === forma.valor}
              onChange={() =>
                onCambiar(
                  { ...ajuste, display: forma.valor },
                  forma.valor === 'ambos'
                    ? 'Ahora el cliente escoge'
                    : `Ahora salen en ${forma.valor === 'tira' ? 'tira' : 'abanico'}`,
                )
              }
            />
            <span className="forma__dibujo">
              <Muestra forma={forma.valor === 'ambos' ? ajuste.firstView : forma.valor} fotos={fotos} />
              {forma.valor === 'ambos' && (
                <span className="muestra__botones" aria-hidden="true">
                  <span className={ajuste.firstView === 'tira' ? 'activo' : undefined}>Tira</span>
                  <span className={ajuste.firstView === 'abanico' ? 'activo' : undefined}>Abanico</span>
                </span>
              )}
            </span>
            <span className="forma__texto">
              <span className="forma__titulo">{forma.titulo}</span>
              <span className="forma__ayuda">{forma.texto}</span>
            </span>
          </label>
        ))}
      </div>

      {ajuste.display === 'ambos' && (
        <fieldset className="primero">
          <legend className="primero__titulo">¿Cuál ven primero?</legend>
          <p className="primero__ayuda">
            Cada cliente puede cambiarla; la próxima vez que entre vuelve a ver esta.
          </p>
          <div className="segmento">
            {(['tira', 'abanico'] as const).map((vista) => (
              <label key={vista} className="segmento__opcion">
                <input
                  type="radio"
                  name="primero"
                  className="sr"
                  value={vista}
                  checked={ajuste.firstView === vista}
                  onChange={() =>
                    onCambiar(
                      { ...ajuste, firstView: vista },
                      `Primero ven ${vista === 'tira' ? 'la tira' : 'el abanico'}`,
                    )
                  }
                />
                {NOMBRE[vista]}
              </label>
            ))}
          </div>
        </fieldset>
      )}
    </section>
  );
}

/** Dibujo chico de la forma, con las primeras fotos (se repiten si son pocas). */
function Muestra({ forma, fotos }: { forma: Vista; fotos: readonly FotoDeCarrusel[] }) {
  const cuantas = forma === 'tira' ? 5 : 3;
  const lista = Array.from({ length: cuantas }, (_, i) =>
    fotos.length > 0 ? fotos[i % fotos.length] : undefined,
  );
  return (
    <span className={`muestra muestra--${forma}`} aria-hidden="true">
      {lista.map((foto, i) => (
        <span key={i} className="muestra__foto">
          {foto && <img src={urlDeFoto(foto, 360)} alt="" decoding="async" />}
        </span>
      ))}
    </span>
  );
}
