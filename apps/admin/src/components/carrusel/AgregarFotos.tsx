/**
 * Escoger fotos y videos para el carrusel: cada toque agrega uno al final y la hoja se queda abierta para
 * agregar más. Dentro de la hoja se avisa qué pasó (el aviso flotante queda detrás de la ventana).
 */
import type { FotoDeCarrusel } from '../../lib/carrusel';
import type { Aviso } from '../comun/AvisoFlotante';
import { Hoja } from '../comun/Hoja';
import { EsVideo } from '../fotos/EsVideo';
import { urlDeFoto } from '../fotos/url';

interface Props {
  otras: readonly FotoDeCarrusel[];
  enCarrusel: number;
  tope: number;
  aviso: Aviso | null;
  onAgregar: (foto: FotoDeCarrusel) => void;
  onCerrar: () => void;
}

export function AgregarFotos({ otras, enCarrusel, tope, aviso, onAgregar, onCerrar }: Props) {
  const lleno = enCarrusel >= tope;

  function agregar(foto: FotoDeCarrusel, indice: number) {
    onAgregar(foto);
    // El foco pasa a la foto que queda en su lugar, o a "Listo" si era la última.
    const siguiente = otras[indice + 1] ?? otras[indice - 1];
    setTimeout(() =>
      document.getElementById(siguiente ? `agregar-${siguiente.id}` : 'agregar-listo')?.focus(),
    );
  }

  return (
    <Hoja titulo="Agregar al carrusel" onCerrar={onCerrar}>
      {otras.length === 0 ? (
        <p className="agregar-hoja__nota">
          Todo lo que has subido ya está en el carrusel. Para tener más, sube en{' '}
          <a href="/fotos">Fotos y videos</a>.
        </p>
      ) : lleno ? (
        <p className="agregar-hoja__nota">
          Ya hay {tope} en el carrusel, el máximo. Quita una foto o video para poder agregar otro.
        </p>
      ) : (
        <p className="agregar-hoja__nota">Toca una foto o un video para ponerlo al final del carrusel.</p>
      )}

      {otras.length > 0 && (
        <ul className="galeria galeria--hoja">
          {otras.map((foto, indice) => (
            <li key={foto.id}>
              <button
                type="button"
                id={`agregar-${foto.id}`}
                className="galeria__foto"
                disabled={lleno}
                onClick={() => agregar(foto, indice)}
              >
                <img src={urlDeFoto(foto, 360)} alt="" loading="lazy" decoding="async" />
                {foto.kind === 'video' && <EsVideo />}
                <span className="sr">
                  Agregar{foto.kind === 'video' ? ' el video' : ''}: {foto.alt}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="agregar-hoja__pie">
        <p className="agregar-hoja__estado" role="status" aria-live="polite">
          {aviso?.tipo === 'error'
            ? aviso.texto
            : `${aviso ? 'Listo. ' : ''}Van ${enCarrusel} en el carrusel.`}
        </p>
        <button type="button" id="agregar-listo" className="boton" onClick={onCerrar}>
          Listo
        </button>
      </div>
    </Hoja>
  );
}
