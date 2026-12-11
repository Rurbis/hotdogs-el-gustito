/**
 * Una foto nueva: se achica en cuanto se abre la ventana y, mientras, el dueño escribe qué se ve.
 * Si escogió varias, la ventana va de una en una ("Foto 2 de 3").
 */
import { useEffect, useState, type SubmitEvent } from 'react';
import { ErrorDeFoto, comprimirFoto, type FotoComprimida } from '../../lib/comprimir';
import type { Biblioteca } from '../../lib/fotos';
import { pesoLegible } from '../../lib/peso';
import { ErrorDeApi, pedir } from '../comun/api';
import { MensajeGeneral } from '../comun/Campo';
import { Hoja } from '../comun/Hoja';
import { CamposFoto } from './CamposFoto';

interface Props {
  archivo: File;
  numero: number;
  total: number;
  /** El crédito de la foto anterior del mismo lote: casi siempre es el mismo fotógrafo. */
  credito: string;
  onSubida: (biblioteca: Biblioteca, credito: string) => void;
  onSaltar: () => void;
  onCerrar: () => void;
}

const EXTENSION = { 'image/webp': 'webp', 'image/jpeg': 'jpg', 'image/png': 'png' } as const;

export function SubirFoto({ archivo, numero, total, credito, onSubida, onSaltar, onCerrar }: Props) {
  const [foto, setFoto] = useState<FotoComprimida | null>(null);
  const [vista, setVista] = useState<string | null>(null);
  const [problema, setProblema] = useState('');
  const [valores, setValores] = useState({ alt: '', caption: '', credit: credito });
  const [errores, setErrores] = useState<Readonly<Record<string, string>>>({});
  const [general, setGeneral] = useState('');
  const [subiendo, setSubiendo] = useState(false);

  useEffect(() => {
    let vigente = true;
    let url = '';
    comprimirFoto(archivo).then(
      (lista) => {
        if (!vigente) return;
        url = URL.createObjectURL(lista.archivos[0]?.blob ?? archivo);
        setVista(url);
        setFoto(lista);
      },
      (error: unknown) => {
        if (vigente) setProblema(error instanceof ErrorDeFoto ? error.message : 'No pude preparar la foto.');
      },
    );
    return () => {
      vigente = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [archivo]);

  async function subir(evento: SubmitEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (!foto || subiendo) return;
    if (!valores.alt.trim()) {
      setErrores({ alt: 'Escribe qué se ve en la foto.' });
      document.getElementById('foto-alt')?.focus();
      return;
    }
    setSubiendo(true);
    setErrores({});
    setGeneral('');
    const formulario = new FormData();
    formulario.set('datos', JSON.stringify(valores));
    for (const { ancho, blob } of foto.archivos) {
      const nombre = ancho === foto.ancho ? 'original' : String(ancho);
      formulario.set(nombre, blob, `${nombre}.${EXTENSION[foto.tipo]}`);
    }
    try {
      onSubida(await pedir<Biblioteca>('POST', '/api/fotos', formulario), valores.credit.trim());
    } catch (error) {
      setSubiendo(false);
      if (error instanceof ErrorDeApi) {
        setErrores(error.campos);
        setGeneral(error.message);
      } else {
        setGeneral('No se pudo subir. Intenta otra vez.');
      }
    }
  }

  const ultima = numero === total;
  const otra = ultima ? onCerrar : onSaltar;
  const grande = foto?.archivos[0]?.blob.size ?? 0;

  return (
    <Hoja titulo={total > 1 ? `Foto ${numero} de ${total}` : 'Foto nueva'} onCerrar={onCerrar}>
      <form className="formulario" onSubmit={(e) => void subir(e)} noValidate>
        <figure className="vista">
          {vista && foto ? (
            <img src={vista} alt="" width={foto.ancho} height={foto.alto} />
          ) : (
            <div className={`vista__espera${problema ? ' vista__espera--mal' : ''}`} aria-hidden="true" />
          )}
          <figcaption className="vista__pie" role="status">
            {problema
              ? ''
              : foto
                ? `Lista: de ${pesoLegible(foto.pesoAntes)} bajó a ${pesoLegible(grande)}.`
                : 'Preparando la foto…'}
          </figcaption>
        </figure>

        {problema ? (
          <>
            <p className="formulario__error" role="alert">
              {problema}
            </p>
            <div className="formulario__acciones">
              <button type="button" className="boton" onClick={otra}>
                {ultima ? 'Cerrar' : 'Seguir con la otra'}
              </button>
            </div>
          </>
        ) : (
          <>
            <CamposFoto valores={valores} errores={errores} onCambio={setValores} enfocar />
            <MensajeGeneral texto={general} />
            <div className="formulario__acciones">
              <button type="submit" className="boton" disabled={!foto || subiendo}>
                {!foto ? 'Preparando…' : subiendo ? 'Subiendo…' : ultima ? 'Subir foto' : 'Subir y seguir'}
              </button>
              <button type="button" className="boton boton--claro" onClick={otra}>
                {ultima ? 'Cancelar' : 'Saltar esta'}
              </button>
            </div>
          </>
        )}
      </form>
    </Hoja>
  );
}
