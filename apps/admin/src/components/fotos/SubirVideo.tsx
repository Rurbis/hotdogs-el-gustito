/**
 * Un video nuevo: se convierte en cuanto se abre la ventana y, mientras, el dueño escribe qué se ve.
 * Cerrar la ventana cancela lo que se esté haciendo, sea convertir o subir.
 */
import { useEffect, useRef, useState, type SubmitEvent } from 'react';
import { agregarTamanos } from '../../lib/comprimir';
import type { Biblioteca } from '../../lib/fotos';
import { pesoLegible } from '../../lib/peso';
import { ErrorDeVideo, duracionLegible, type VideoListo } from '../../lib/video';
import { ErrorDeApi, pedir, subirConAvance } from '../comun/api';
import { MensajeGeneral } from '../comun/Campo';
import { Hoja } from '../comun/Hoja';
import { CamposFoto } from './CamposFoto';

interface Props {
  archivo: File;
  onSubido: (biblioteca: Biblioteca, enCarrusel: boolean) => void;
  onCerrar: () => void;
}

export function SubirVideo({ archivo, onSubido, onCerrar }: Props) {
  const [video, setVideo] = useState<VideoListo | null>(null);
  const [vista, setVista] = useState<string | null>(null);
  const [problema, setProblema] = useState('');
  const [avance, setAvance] = useState(0);
  const [valores, setValores] = useState({ alt: '', caption: '', credit: '' });
  const [enCarrusel, setEnCarrusel] = useState(true);
  const [errores, setErrores] = useState<Readonly<Record<string, string>>>({});
  const [general, setGeneral] = useState('');
  const [subiendo, setSubiendo] = useState(false);
  const cancelar = useRef<AbortController | null>(null);

  useEffect(() => {
    const control = new AbortController();
    cancelar.current = control;
    let url = '';
    // La librería que convierte pesa: se baja hasta que de verdad hace falta.
    import('../../lib/convertir-video')
      .then(({ prepararVideo }) => prepararVideo(archivo, setAvance, control.signal))
      .then(
        (listo) => {
          if (control.signal.aborted) return;
          url = URL.createObjectURL(listo.blob);
          setVista(url);
          setVideo(listo);
        },
        (error: unknown) => {
          if (control.signal.aborted) return;
          setProblema(
            error instanceof ErrorDeVideo
              ? error.message
              : 'No pude preparar el video. Revisa tu internet, recarga la página e intenta otra vez.',
          );
        },
      );
    return () => {
      control.abort();
      if (url) URL.revokeObjectURL(url);
    };
  }, [archivo]);

  async function subir(evento: SubmitEvent<HTMLFormElement>) {
    evento.preventDefault();
    const senal = cancelar.current?.signal;
    if (!video || subiendo || !senal) return;
    if (!valores.alt.trim()) {
      setErrores({ alt: 'Escribe qué se ve en el video.' });
      document.getElementById('foto-alt')?.focus();
      return;
    }
    setSubiendo(true);
    setAvance(0);
    setErrores({});
    setGeneral('');
    const datos = { ...valores, inCarousel: enCarrusel };
    const formulario = new FormData();
    formulario.set('datos', JSON.stringify(datos));
    agregarTamanos(formulario, video.miniatura);
    try {
      await pedir('POST', '/api/videos/revisar', {
        ...datos,
        video: video.blob.size,
        miniatura: video.miniatura.pesoDespues,
      });
      const nueva = await subirConAvance<Biblioteca>('/api/videos', formulario, video.blob, setAvance, senal);
      onSubido(nueva, enCarrusel);
    } catch (error) {
      if (senal.aborted) return;
      setSubiendo(false);
      if (error instanceof ErrorDeApi) {
        setErrores(error.campos);
        setGeneral(error.message);
      } else {
        setGeneral('No se pudo subir. Intenta otra vez.');
      }
    }
  }

  const trabajando = !problema && (!video || subiendo);
  const estado = subiendo ? 'Subiendo el video…' : 'Preparando el video…';

  return (
    <Hoja titulo="Video nuevo" onCerrar={onCerrar}>
      <form className="formulario" onSubmit={(e) => void subir(e)} noValidate>
        <figure className="vista">
          {vista && video ? (
            <video
              src={vista}
              width={video.ancho}
              height={video.alto}
              aria-label="Así queda tu video"
              controls
              loop
              muted
              playsInline
            />
          ) : (
            <div className={`vista__espera${problema ? ' vista__espera--mal' : ''}`} aria-hidden="true" />
          )}
          <figcaption className="vista__pie" role="status">
            {problema
              ? ''
              : trabajando
                ? estado
                : video &&
                  `Listo: dura ${duracionLegible(video.segundos)}, de ${pesoLegible(video.pesoAntes)} quedó en ${pesoLegible(video.blob.size)}.`}
          </figcaption>
          {trabajando && <progress className="avance" value={avance} max={1} aria-label={estado} />}
        </figure>

        {problema ? (
          <>
            <p className="formulario__error" role="alert">
              {problema}
            </p>
            <div className="formulario__acciones">
              <button type="button" className="boton" onClick={onCerrar}>
                Cerrar
              </button>
            </div>
          </>
        ) : (
          <>
            <CamposFoto valores={valores} errores={errores} onCambio={setValores} tipo="video" enfocar />
            <label className="casilla">
              <input
                type="checkbox"
                checked={enCarrusel}
                onChange={(e) => setEnCarrusel(e.currentTarget.checked)}
              />
              <span>
                <strong>Ponerlo en el carrusel del inicio</strong>
                <small>Sale al final, se repite solo y sin sonido.</small>
              </span>
            </label>
            <MensajeGeneral texto={general} />
            <div className="formulario__acciones">
              <button type="submit" className="boton" disabled={!video || subiendo}>
                {!video ? 'Preparando…' : subiendo ? 'Subiendo…' : 'Subir video'}
              </button>
              <button type="button" className="boton boton--claro" onClick={onCerrar}>
                {subiendo ? 'Cancelar la subida' : 'Cancelar'}
              </button>
            </div>
          </>
        )}
      </form>
    </Hoja>
  );
}
