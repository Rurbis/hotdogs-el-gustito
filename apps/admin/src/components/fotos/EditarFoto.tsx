/**
 * Una foto o un video ya guardado: cambiar lo que dice o borrarlo. Antes de borrar dice dónde sale
 * en la página.
 */
import { useState, type SubmitEvent } from 'react';
import type { Biblioteca, FotoGuardada } from '../../lib/fotos';
import { pesoLegible } from '../../lib/peso';
import { ErrorDeApi, pedir } from '../comun/api';
import { Confirmar, MensajeGeneral } from '../comun/Campo';
import { Hoja } from '../comun/Hoja';
import { CamposFoto } from './CamposFoto';
import { urlDeFoto, urlDeVideo } from './url';

interface Props {
  foto: FotoGuardada;
  onListo: (biblioteca: Biblioteca, aviso: string) => void;
  /** Se quita al instante y se puede deshacer (BibliotecaFotos). */
  onBorrar: () => void;
  onCerrar: () => void;
}

const lista = new Intl.ListFormat('es-MX', { style: 'long', type: 'conjunction' });

export function EditarFoto({ foto, onListo, onBorrar, onCerrar }: Props) {
  const [valores, setValores] = useState({
    alt: foto.alt,
    caption: foto.caption ?? '',
    credit: foto.credit ?? '',
  });
  const [errores, setErrores] = useState<Readonly<Record<string, string>>>({});
  const [general, setGeneral] = useState('');
  const [guardando, setGuardando] = useState(false);
  const esVideo = foto.kind === 'video';

  async function guardar(evento: SubmitEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (guardando) return;
    setGuardando(true);
    setErrores({});
    setGeneral('');
    try {
      onListo(
        await pedir<Biblioteca>('PUT', `/api/fotos/${foto.id}`, valores),
        esVideo ? 'Video guardado' : 'Foto guardada',
      );
    } catch (error) {
      setGuardando(false);
      setGeneral(error instanceof Error ? error.message : 'No se pudo guardar.');
      if (error instanceof ErrorDeApi) setErrores(error.campos);
    }
  }

  const usos = lista.format(foto.usos);
  return (
    <Hoja titulo={esVideo ? 'Video' : 'Foto'} onCerrar={onCerrar}>
      <form className="formulario" onSubmit={(e) => void guardar(e)} noValidate>
        <figure className="vista">
          {esVideo ? (
            <video
              src={urlDeVideo(foto)}
              poster={urlDeFoto(foto, 720)}
              width={foto.width}
              height={foto.height}
              aria-label={foto.alt}
              controls
              loop
              muted
              playsInline
              preload="none"
            />
          ) : (
            <img src={urlDeFoto(foto, 720)} alt={foto.alt} width={foto.width} height={foto.height} />
          )}
          <figcaption className="vista__pie">
            {foto.width} × {foto.height} px · ocupa {pesoLegible(foto.bytes)}{' '}
            {esVideo ? 'con su miniatura' : 'con sus tamaños chicos'}
          </figcaption>
        </figure>
        <p className="donde">
          {foto.usos.length > 0 ? (
            <>
              Sale en: <strong>{usos}</strong>.
            </>
          ) : (
            'Todavía no sale en la página.'
          )}
        </p>

        <CamposFoto valores={valores} errores={errores} onCambio={setValores} tipo={foto.kind} />
        <MensajeGeneral texto={general} />
        <div className="formulario__acciones">
          <button type="submit" className="boton" disabled={guardando}>
            {guardando ? 'Guardando…' : 'Guardar'}
          </button>
          <button type="button" className="boton boton--claro" onClick={onCerrar}>
            Cancelar
          </button>
        </div>

        <Confirmar
          texto={esVideo ? 'Borrar video' : 'Borrar foto'}
          pregunta={
            foto.usos.length > 0
              ? `¿${esVideo ? 'Borrarlo' : 'Borrarla'}? También se quita de: ${usos}.`
              : `¿Borrar ${esVideo ? 'este video' : 'esta foto'}?`
          }
          confirmar="Sí, borrar"
          onConfirmar={async () => onBorrar()}
          onError={setGeneral}
        />
      </form>
    </Hoja>
  );
}
