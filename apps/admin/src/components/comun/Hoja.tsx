/**
 * Ventana para editar algo: pantalla completa en el cel, tarjeta al centro en compu.
 * Usa <dialog> nativo: atrapa el foco, Escape la cierra y el resto de la página queda inerte.
 */
import { useId, useLayoutEffect, useRef, type ReactNode } from 'react';

interface Props {
  titulo: string;
  onCerrar: () => void;
  children: ReactNode;
}

export function Hoja({ titulo, onCerrar, children }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const idTitulo = useId();

  // En el mismo toque que la abre: así el cel sí saca el teclado al enfocar el precio.
  useLayoutEffect(() => {
    const dialogo = ref.current;
    if (!dialogo) return;
    if (!dialogo.open) dialogo.showModal();
    const campo = dialogo.querySelector<HTMLElement>('[data-enfoque]');
    if (campo) {
      campo.focus();
      if (campo instanceof HTMLInputElement) campo.select();
    }
    return () => dialogo.close();
  }, []);

  return (
    <dialog
      ref={ref}
      className="hoja"
      aria-labelledby={idTitulo}
      onClose={onCerrar}
      onClick={(evento) => {
        // Un toque afuera de la tarjeta (en el fondo oscuro) la cierra.
        if (evento.target === ref.current) onCerrar();
      }}
    >
      <div className="hoja__cabeza">
        <h2 id={idTitulo} className="hoja__titulo">
          {titulo}
        </h2>
        <button type="button" className="hoja__cerrar" onClick={onCerrar} aria-label="Cerrar sin guardar">
          <span aria-hidden="true">✕</span>
        </button>
      </div>
      <div className="hoja__cuerpo">{children}</div>
    </dialog>
  );
}
