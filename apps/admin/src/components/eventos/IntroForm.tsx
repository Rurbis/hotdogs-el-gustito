/** El texto debajo de "¡Tu evento necesita unos buenos dogos!" (ajuste `texts.eventsIntro`). */
import { useState, type SubmitEvent } from 'react';
import { erroresDeForm } from '../comun/api';
import { Campo, MensajeGeneral } from '../comun/Campo';

interface Props {
  intro: string;
  onGuardar: (texto: string) => Promise<unknown>;
  onCancelar: () => void;
}

export function IntroForm({ intro, onGuardar, onCancelar }: Props) {
  const [texto, setTexto] = useState(intro);
  const [error, setError] = useState('');
  const [general, setGeneral] = useState('');
  const [guardando, setGuardando] = useState(false);

  async function enviar(evento: SubmitEvent<HTMLFormElement>) {
    evento.preventDefault();
    setGeneral('');
    if (!texto.trim()) {
      setError('Escribe el texto');
      return;
    }
    setGuardando(true);
    try {
      await onGuardar(texto.trim());
    } catch (fallo) {
      setGuardando(false);
      const { porCampo, general: mensaje } = erroresDeForm(fallo, ['eventsIntro']);
      setError(porCampo['eventsIntro'] ?? '');
      setGeneral(mensaje);
    }
  }

  return (
    <form className="formulario" onSubmit={enviar} noValidate>
      <Campo
        id="eventos-intro"
        etiqueta="Texto de arriba"
        ayuda={`Va debajo de «¡Tu evento necesita unos buenos dogos!». ${texto.length} de 240 letras.`}
        error={error}
      >
        <textarea
          rows={4}
          maxLength={240}
          value={texto}
          onChange={(e) => {
            setTexto(e.target.value);
            setError('');
          }}
          data-enfoque=""
        />
      </Campo>
      <MensajeGeneral texto={general} />
      <div className="formulario__acciones">
        <button type="submit" className="boton" disabled={guardando}>
          {guardando ? 'Guardando…' : 'Guardar texto'}
        </button>
        <button type="button" className="boton boton--claro" onClick={onCancelar}>
          Cancelar
        </button>
      </div>
    </form>
  );
}
