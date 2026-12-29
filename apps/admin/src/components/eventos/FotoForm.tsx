/** La foto del panel "Cada dogo incluye", escogida entre las guardadas (o ninguna). */
import { useState, type SubmitEvent } from 'react';
import type { FotoElegible } from '../../lib/menu';
import { erroresDeForm } from '../comun/api';
import { MensajeGeneral } from '../comun/Campo';
import { ElegirFoto, type FotoElegida } from '../comun/ElegirFoto';

interface Props {
  fotos: readonly FotoElegible[];
  foto: string | null;
  onGuardar: (key: string | null) => Promise<unknown>;
  onCancelar: () => void;
}

export function FotoForm({ fotos, foto, onGuardar, onCancelar }: Props) {
  const [elegida, setElegida] = useState<FotoElegida>(foto ? { key: foto, cutout: false } : null);
  const [error, setError] = useState('');
  const [general, setGeneral] = useState('');
  const [guardando, setGuardando] = useState(false);

  async function enviar(evento: SubmitEvent<HTMLFormElement>) {
    evento.preventDefault();
    setGeneral('');
    setGuardando(true);
    try {
      await onGuardar(elegida?.key ?? null);
    } catch (fallo) {
      setGuardando(false);
      const { porCampo, general: mensaje } = erroresDeForm(fallo, ['key']);
      setError(porCampo['key'] ?? '');
      setGeneral(mensaje);
    }
  }

  return (
    <form className="formulario" onSubmit={enviar} noValidate>
      {fotos.length === 0 && (
        <p className="cat__aviso">
          Todavía no hay fotos guardadas. Súbelas en <a href="/fotos">Fotos y videos</a> y luego escoge una
          aquí.
        </p>
      )}
      <ElegirFoto
        titulo="Foto de «Cada dogo incluye»"
        ayuda="Sale junto a la lista, en el panel oscuro. Sin foto, el panel queda solo con el texto."
        fotos={fotos}
        elegida={elegida}
        error={error}
        onElegir={setElegida}
      />
      <MensajeGeneral texto={general} />
      <div className="formulario__acciones">
        <button type="submit" className="boton" disabled={guardando}>
          {guardando ? 'Guardando…' : 'Guardar foto'}
        </button>
        <button type="button" className="boton boton--claro" onClick={onCancelar}>
          Cancelar
        </button>
      </div>
    </form>
  );
}
