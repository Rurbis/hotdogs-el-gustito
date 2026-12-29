/**
 * Una reseña: de dónde es, lo que dice, quién la escribió y, si es de Google, sus estrellas.
 * Se copia tal cual; el panel no propone ni completa ningún texto.
 */
import type { FuenteDeResena } from '@gustito/shared';
import { useState, type SubmitEvent } from 'react';
import type { ResenaEditable } from '../../lib/resenas';
import { erroresDeForm } from '../comun/api';
import { Campo, Confirmar, MensajeGeneral, TextoLargo } from '../comun/Campo';
import { Estrella } from './Estrella';
import { enEstrellas, FUENTES, ORDEN_FUENTES } from './fuentes';

export type DatosResena = Omit<ResenaEditable, 'id'>;

/** Dónde se pone el foco para cada campo que falta, en el orden de la pantalla. */
const FOCO: Record<string, string> = {
  body: 'resena-texto',
  author: 'resena-nombre',
  rating: 'resena-grupo-estrellas',
};

interface Props {
  /** La que se cambia, o null si es nueva. */
  resena: ResenaEditable | null;
  onGuardar: (datos: DatosResena) => Promise<unknown>;
  onBorrar: () => Promise<unknown>;
  onCancelar: () => void;
}

export function ResenaForm({ resena, onGuardar, onBorrar, onCancelar }: Props) {
  const [source, setSource] = useState<FuenteDeResena>(resena?.source ?? 'google');
  const [body, setBody] = useState(resena?.body ?? '');
  const [author, setAuthor] = useState(resena?.author ?? '');
  const [rating, setRating] = useState<number | null>(resena?.rating ?? null);
  const [sourceUrl, setSourceUrl] = useState(resena?.sourceUrl ?? '');
  const [errores, setErrores] = useState<Record<string, string>>({});
  const [general, setGeneral] = useState('');
  const [guardando, setGuardando] = useState(false);
  const fuente = FUENTES[source];
  const conEstrellas = source === 'google';

  async function enviar(evento: SubmitEvent<HTMLFormElement>) {
    evento.preventDefault();
    setGeneral('');
    const problemas: Record<string, string> = {};
    if (!body.trim()) problemas['body'] = 'Escribe lo que dice la reseña';
    if (!author.trim()) problemas['author'] = 'Escribe quién la escribió';
    if (conEstrellas && rating === null) problemas['rating'] = 'Escoge cuántas estrellas le dio';
    setErrores(problemas);
    const primero = Object.keys(problemas)[0];
    if (primero) {
      // La Hoja enfoca los errores nuevos; aquí también el que ya estaba marcado y sigue faltando.
      document.getElementById(FOCO[primero] ?? '')?.focus();
      return;
    }

    setGuardando(true);
    try {
      await onGuardar({
        source,
        body: body.trim(),
        author: author.trim(),
        rating: conEstrellas ? rating : null,
        sourceUrl: fuente.ayudaLink ? sourceUrl.trim() : '',
      });
    } catch (error) {
      setGuardando(false);
      const { porCampo, general: mensaje } = erroresDeForm(error, ['body', 'author', 'rating', 'sourceUrl']);
      setErrores(porCampo);
      setGeneral(mensaje);
    }
  }

  return (
    <form className="formulario" onSubmit={enviar} noValidate>
      <fieldset className="res-opciones">
        <legend className="campo__etiqueta">¿De dónde es?</legend>
        <div className="chips">
          {ORDEN_FUENTES.map((f) => (
            <label key={f} className="chip">
              <input
                type="radio"
                name="fuente"
                className="sr"
                checked={source === f}
                onChange={() => setSource(f)}
              />
              {FUENTES[f].nombre}
            </label>
          ))}
        </div>
      </fieldset>

      <Campo
        id="resena-texto"
        etiqueta="Lo que dice"
        ayuda={`Cópiala tal cual, sin cambiarle nada. ${body.length} de 600 letras.`}
        error={errores['body']}
      >
        <textarea
          rows={5}
          maxLength={600}
          value={body}
          onChange={(e) => setBody(e.target.value)}
          data-enfoque=""
        />
      </Campo>

      <Campo
        id="resena-nombre"
        etiqueta="¿Quién la escribió?"
        ayuda={fuente.ayudaNombre}
        error={errores['author']}
      >
        <input
          type="text"
          maxLength={60}
          autoComplete="off"
          value={author}
          onChange={(e) => setAuthor(e.target.value)}
        />
      </Campo>

      {conEstrellas && (
        <div
          id="resena-grupo-estrellas"
          className="res-opciones"
          role="radiogroup"
          tabIndex={-1}
          aria-labelledby="resena-estrellas"
          aria-invalid={errores['rating'] ? true : undefined}
          aria-describedby={errores['rating'] ? 'resena-estrellas-error' : undefined}
        >
          <p id="resena-estrellas" className="campo__etiqueta">
            ¿Cuántas estrellas le dio?
          </p>
          <div className="estrellas-elegir">
            {[1, 2, 3, 4, 5].map((n) => (
              <label key={n} className="estrellas-elegir__una">
                <input
                  type="radio"
                  name="estrellas"
                  className="sr"
                  checked={rating === n}
                  onChange={() => {
                    setRating(n);
                    setErrores((e) => ({ ...e, rating: '' }));
                  }}
                />
                <Estrella llena={rating !== null && n <= rating} />
                <span className="sr">{enEstrellas(n)}</span>
              </label>
            ))}
          </div>
          {errores['rating'] && (
            <p id="resena-estrellas-error" className="campo__error">
              {errores['rating']}
            </p>
          )}
        </div>
      )}

      {fuente.ayudaLink && (
        <Campo
          id="resena-link"
          etiqueta="Link de la reseña (opcional)"
          ayuda={fuente.ayudaLink}
          error={errores['sourceUrl']}
        >
          <TextoLargo
            inputMode="url"
            autoCapitalize="none"
            spellCheck={false}
            maxLength={2000}
            value={sourceUrl}
            onChange={(e) => setSourceUrl(e.target.value)}
          />
        </Campo>
      )}

      <MensajeGeneral texto={general} />
      <div className="formulario__acciones">
        <button type="submit" className="boton" disabled={guardando}>
          {guardando ? 'Guardando…' : resena ? 'Guardar reseña' : 'Agregar reseña'}
        </button>
        <button type="button" className="boton boton--claro" onClick={onCancelar}>
          Cancelar
        </button>
        {resena && (
          <Confirmar
            texto="Borrar reseña"
            pregunta="¿Borrar esta reseña? Sale de tu página."
            confirmar="Sí, borrarla"
            onConfirmar={onBorrar}
            onError={setGeneral}
          />
        )}
      </div>
    </form>
  );
}
