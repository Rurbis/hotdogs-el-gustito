/**
 * Una pregunta de /eventos con su respuesta. Se guarda la lista completa con este cambio.
 * Las respuestas son del dueño: el panel no propone ninguna.
 */
import { useState, type SubmitEvent } from 'react';
import type { PreguntaEditable } from '../../lib/eventos';
import { erroresDeForm } from '../comun/api';
import { Campo, Confirmar, MensajeGeneral, TextoLargo } from '../comun/Campo';

interface Props {
  preguntas: readonly PreguntaEditable[];
  /** La que se cambia, o null si es nueva. */
  indice: number | null;
  onGuardar: (preguntas: PreguntaEditable[]) => Promise<unknown>;
  onBorrar: (preguntas: PreguntaEditable[]) => Promise<unknown>;
  onCancelar: () => void;
}

export function PreguntaForm({ preguntas, indice, onGuardar, onBorrar, onCancelar }: Props) {
  const actual = indice === null ? null : (preguntas[indice] ?? null);
  const [pregunta, setPregunta] = useState(actual?.question ?? '');
  const [respuesta, setRespuesta] = useState(actual?.answer ?? '');
  const [errores, setErrores] = useState<Record<string, string>>({});
  const [general, setGeneral] = useState('');
  const [guardando, setGuardando] = useState(false);

  async function enviar(evento: SubmitEvent<HTMLFormElement>) {
    evento.preventDefault();
    setGeneral('');
    const problemas: Record<string, string> = {};
    if (!pregunta.trim()) problemas['question'] = 'Escribe la pregunta';
    if (!respuesta.trim()) problemas['answer'] = 'Escribe la respuesta';
    setErrores(problemas);
    if (Object.keys(problemas).length > 0) return;

    const nueva = { question: pregunta.trim(), answer: respuesta.trim() };
    setGuardando(true);
    try {
      await onGuardar(
        indice === null ? [...preguntas, nueva] : preguntas.map((p, i) => (i === indice ? nueva : p)),
      );
    } catch (error) {
      setGuardando(false);
      const { porCampo, general: mensaje } = erroresDeForm(error, ['question', 'answer']);
      setErrores(porCampo);
      setGeneral(mensaje);
    }
  }

  return (
    <form className="formulario" onSubmit={enviar} noValidate>
      <Campo
        id="pregunta"
        etiqueta="Pregunta"
        ayuda="Como te la hacen por WhatsApp. Por ejemplo: ¿Cuánto es de anticipo?"
        error={errores['question']}
      >
        <TextoLargo
          maxLength={120}
          autoComplete="off"
          value={pregunta}
          onChange={(e) => setPregunta(e.target.value)}
          data-enfoque=""
        />
      </Campo>
      <Campo
        id="respuesta"
        etiqueta="Respuesta"
        ayuda={`${respuesta.length} de 600 letras.`}
        error={errores['answer']}
      >
        <textarea rows={5} maxLength={600} value={respuesta} onChange={(e) => setRespuesta(e.target.value)} />
      </Campo>

      <MensajeGeneral texto={general} />
      <div className="formulario__acciones">
        <button type="submit" className="boton" disabled={guardando}>
          {guardando ? 'Guardando…' : actual ? 'Guardar pregunta' : 'Agregar pregunta'}
        </button>
        <button type="button" className="boton boton--claro" onClick={onCancelar}>
          Cancelar
        </button>
        {actual && indice !== null && (
          <Confirmar
            texto="Borrar pregunta"
            pregunta="¿Borrar esta pregunta? Sale de tu página de eventos."
            confirmar="Sí, borrarla"
            onConfirmar={() => onBorrar(preguntas.filter((_, i) => i !== indice))}
            onError={setGeneral}
          />
        )}
      </div>
    </form>
  );
}
