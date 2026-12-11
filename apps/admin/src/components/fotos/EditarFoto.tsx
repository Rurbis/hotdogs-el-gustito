/**
 * Una foto ya guardada: cambiar lo que dice o borrarla. Antes de borrar dice dónde sale en la página.
 */
import { useState, type SubmitEvent } from 'react';
import type { Biblioteca, FotoGuardada } from '../../lib/fotos';
import { pesoLegible } from '../../lib/peso';
import { ErrorDeApi, pedir } from '../comun/api';
import { Confirmar, MensajeGeneral } from '../comun/Campo';
import { Hoja } from '../comun/Hoja';
import { CamposFoto } from './CamposFoto';
import { urlDeFoto } from './url';

interface Props {
  foto: FotoGuardada;
  onListo: (biblioteca: Biblioteca, aviso: string) => void;
  onCerrar: () => void;
}

const lista = new Intl.ListFormat('es-MX', { style: 'long', type: 'conjunction' });

export function EditarFoto({ foto, onListo, onCerrar }: Props) {
  const [valores, setValores] = useState({
    alt: foto.alt,
    caption: foto.caption ?? '',
    credit: foto.credit ?? '',
  });
  const [errores, setErrores] = useState<Readonly<Record<string, string>>>({});
  const [general, setGeneral] = useState('');
  const [guardando, setGuardando] = useState(false);

  async function guardar(evento: SubmitEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (guardando) return;
    setGuardando(true);
    setErrores({});
    setGeneral('');
    try {
      onListo(await pedir<Biblioteca>('PUT', `/api/fotos/${foto.id}`, valores), 'Foto guardada');
    } catch (error) {
      setGuardando(false);
      setGeneral(error instanceof Error ? error.message : 'No se pudo guardar.');
      if (error instanceof ErrorDeApi) setErrores(error.campos);
    }
  }

  const usos = lista.format(foto.usos);
  return (
    <Hoja titulo="Foto" onCerrar={onCerrar}>
      <form className="formulario" onSubmit={(e) => void guardar(e)} noValidate>
        <figure className="vista">
          <img src={urlDeFoto(foto, 720)} alt={foto.alt} width={foto.width} height={foto.height} />
          <figcaption className="vista__pie">
            {foto.width} × {foto.height} px · ocupa {pesoLegible(foto.bytes)} con sus tamaños chicos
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

        <CamposFoto valores={valores} errores={errores} onCambio={setValores} />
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
          texto="Borrar foto"
          pregunta={
            foto.usos.length > 0
              ? `¿Borrarla? También se quita de: ${usos}. No se puede deshacer.`
              : '¿Borrar esta foto? No se puede deshacer.'
          }
          confirmar="Sí, borrar"
          onConfirmar={async () =>
            onListo(await pedir<Biblioteca>('DELETE', `/api/fotos/${foto.id}`), 'Foto borrada')
          }
          onError={setGeneral}
        />
      </form>
    </Hoja>
  );
}
