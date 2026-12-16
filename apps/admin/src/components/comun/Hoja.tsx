/**
 * Ventana para editar algo: pantalla completa en el cel, tarjeta al centro en compu.
 * Usa <dialog> nativo: atrapa el foco, Escape la cierra y el resto de la página queda inerte.
 */
import { useEffect, useId, useLayoutEffect, useRef, type ReactNode } from 'react';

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

  useEffect(() => {
    const dialogo = ref.current;
    if (!dialogo) return;

    // Al guardar con errores (de la pantalla o del servidor), el foco va al primer campo marcado:
    // en el cel queda a la vista el que hay que corregir. Solo cuando aparece un error nuevo y no
    // se está escribiendo ya en uno marcado, para no brincar a otro campo a medio teclear.
    const alMarcar = new MutationObserver((cambios) => {
      const nuevo = cambios.some(
        (c) => c.target instanceof HTMLElement && c.target.getAttribute('aria-invalid') === 'true',
      );
      if (!nuevo || document.activeElement?.getAttribute('aria-invalid') === 'true') return;
      dialogo.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
    });
    alMarcar.observe(dialogo, { subtree: true, attributeFilter: ['aria-invalid'] });

    // Si ya escribió algo y la página se va a cerrar o recargar, el navegador pregunta antes.
    let escribio = false;
    const alEscribir = () => {
      escribio = true;
    };
    const antesDeSalir = (evento: BeforeUnloadEvent) => {
      if (escribio) evento.preventDefault();
    };
    dialogo.addEventListener('input', alEscribir);
    addEventListener('beforeunload', antesDeSalir);
    return () => {
      alMarcar.disconnect();
      dialogo.removeEventListener('input', alEscribir);
      removeEventListener('beforeunload', antesDeSalir);
    };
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
