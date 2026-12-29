/** El link a la ficha de Google Maps: a donde lleva "Ver más reseñas en Google Maps". */
import { useState, type SubmitEvent } from 'react';
import { erroresDeForm } from '../comun/api';
import { Campo, MensajeGeneral, TextoLargo } from '../comun/Campo';

interface Props {
  ficha: string;
  /** Regresa el link ya limpio, como quedó guardado. */
  onGuardar: (link: string) => Promise<string>;
}

export function FichaForm({ ficha, onGuardar }: Props) {
  const [link, setLink] = useState(ficha);
  const [error, setError] = useState('');
  const [general, setGeneral] = useState('');
  const [guardando, setGuardando] = useState(false);

  async function enviar(evento: SubmitEvent<HTMLFormElement>) {
    evento.preventDefault();
    setError('');
    setGeneral('');
    setGuardando(true);
    try {
      setLink(await onGuardar(link.trim()));
    } catch (fallo) {
      const { porCampo, general: mensaje } = erroresDeForm(fallo, ['link']);
      setError(porCampo['link'] ?? '');
      setGeneral(mensaje);
      if (porCampo['link']) document.getElementById('ficha-link')?.focus();
    } finally {
      setGuardando(false);
    }
  }

  return (
    <form className="formulario res-ficha" onSubmit={enviar} noValidate>
      <Campo
        id="ficha-link"
        etiqueta="Link de tu negocio"
        ayuda="Abre tu negocio en Google Maps, toca «Compartir», copia el link y pégalo aquí. Vacío, el botón no sale."
        error={error || undefined}
      >
        <TextoLargo
          inputMode="url"
          autoCapitalize="none"
          spellCheck={false}
          maxLength={2000}
          value={link}
          onChange={(e) => setLink(e.target.value)}
        />
      </Campo>
      <MensajeGeneral texto={general} />
      <div className="res-ficha__botones">
        <button type="submit" className="boton" disabled={guardando}>
          {guardando ? 'Guardando…' : 'Guardar link'}
        </button>
        {ficha && (
          <a className="boton boton--claro" href={ficha} target="_blank" rel="noopener noreferrer">
            Probar el link <span className="sr">(se abre en otra pestaña)</span>
          </a>
        )}
      </div>
    </form>
  );
}
