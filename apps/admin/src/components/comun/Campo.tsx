/**
 * Piezas de los formularios del panel: campo con etiqueta, ayuda y error, el mensaje general y el
 * botón de borrar que pide confirmación antes de hacer nada.
 */
import {
  Children,
  cloneElement,
  isValidElement,
  useState,
  type ReactElement,
  type ReactNode,
  type TextareaHTMLAttributes,
} from 'react';
import { pideRecargar } from './api';

interface CampoProps {
  id: string;
  etiqueta: string;
  ayuda?: string | undefined;
  error?: string | undefined;
  /** Texto fijo antes del valor, como el signo de pesos. */
  prefijo?: string | undefined;
  children: ReactElement<Record<string, unknown>>;
}

export function Campo({ id, etiqueta, ayuda, error, prefijo, children }: CampoProps) {
  const descritoPor = [ayuda && `${id}-ayuda`, error && `${id}-error`].filter(Boolean).join(' ') || undefined;
  const control = Children.only(children);
  return (
    <div className={`campo${error ? ' campo--error' : ''}`}>
      <label className="campo__etiqueta" htmlFor={id}>
        {etiqueta}
      </label>
      <div className={prefijo ? 'campo__caja campo__caja--prefijo' : 'campo__caja'}>
        {prefijo && (
          <span className="campo__prefijo" aria-hidden="true">
            {prefijo}
          </span>
        )}
        {isValidElement(control)
          ? cloneElement(control, {
              // La etiqueta apunta a este id: el control lo lleva siempre, aunque no lo traiga.
              id,
              className: 'campo__control',
              'aria-invalid': error ? true : undefined,
              'aria-describedby': descritoPor,
            })
          : control}
      </div>
      {ayuda && (
        <p id={`${id}-ayuda`} className="campo__ayuda">
          {ayuda}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} className="campo__error">
          {error}
        </p>
      )}
    </div>
  );
}

/**
 * Un texto de un renglón que puede ser largo (una dirección, un aviso, lo que se ve en una foto).
 * En un campo normal, en el celular solo se ve el principio; este crece hacia abajo con lo escrito
 * y se lee completo. Por dentro sigue siendo un renglón: Enter guarda el formulario, como en un
 * campo normal, y si pegan algo con saltos de línea se vuelven espacios.
 */
export function TextoLargo({ onChange, onKeyDown, ...resto }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      rows={2}
      autoComplete="off"
      {...resto}
      data-texto-largo=""
      onChange={(e) => {
        if (e.target.value.includes('\n')) e.target.value = e.target.value.replace(/\s*\n+\s*/g, ' ');
        onChange?.(e);
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
          e.preventDefault();
          e.currentTarget.form?.requestSubmit();
        }
        onKeyDown?.(e);
      }}
    />
  );
}

/** El error de todo el formulario. Si pide recargar, trae el botón (el panel instalado no tiene otro). */
export function MensajeGeneral({ texto }: { texto: string }) {
  if (!texto) return null;
  return (
    <div className="formulario__error" role="alert">
      <p>{texto}</p>
      {pideRecargar(texto) && (
        <button type="button" className="boton boton--chico boton--claro" onClick={() => location.reload()}>
          Recargar
        </button>
      )}
    </div>
  );
}

interface ConfirmarProps {
  texto: string;
  pregunta: string;
  confirmar: string;
  onConfirmar: () => Promise<unknown>;
  onError: (mensaje: string) => void;
}

/** Borrar en dos pasos: el primer toque solo pregunta. */
export function Confirmar({ texto, pregunta, confirmar, onConfirmar, onError }: ConfirmarProps): ReactNode {
  const [preguntando, setPreguntando] = useState(false);
  const [borrando, setBorrando] = useState(false);

  if (!preguntando) {
    return (
      <button type="button" className="borrar" onClick={() => setPreguntando(true)}>
        {texto}
      </button>
    );
  }
  return (
    <div className="confirmar" role="group" aria-label={texto}>
      <p>{pregunta}</p>
      <div className="confirmar__botones">
        <button
          type="button"
          className="boton boton--peligro"
          disabled={borrando}
          onClick={() => {
            setBorrando(true);
            onConfirmar().catch((error: unknown) => {
              setBorrando(false);
              onError(error instanceof Error ? error.message : 'No se pudo borrar.');
            });
          }}
        >
          {borrando ? 'Borrando…' : confirmar}
        </button>
        <button type="button" className="boton boton--claro" onClick={() => setPreguntando(false)}>
          No
        </button>
      </div>
    </div>
  );
}
