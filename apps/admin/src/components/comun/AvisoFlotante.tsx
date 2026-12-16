/**
 * El aviso que flota abajo:
 * - "Guardando…" sale solo si un cambio tarda (useGuardado) y se queda hasta que termina;
 * - "Guardado" se va solo; con "Deshacer" dura lo mismo que el plazo para deshacer;
 * - un error se queda hasta que lo cierren, y si pide recargar trae el botón (en el panel instalado
 *   en el iPhone no hay botón de recargar ni se puede jalar la pantalla).
 */
import { useEffect, useState } from 'react';
import { pideRecargar } from './api';

export interface Aviso {
  tipo: 'ok' | 'error' | 'guardando';
  texto: string;
  /** Un botón junto al texto: "Deshacer" o "Recargar". */
  accion?: { readonly texto: string; readonly hacer: () => void } | undefined;
}

/** Lo que dura el "Deshacer" después de borrar. El borrado de verdad sale al terminar. */
export const TIEMPO_PARA_DESHACER = 8000;
const TIEMPO_OK = 2500;

/** El aviso actual y cómo cambiarlo. Los de "ok" se quitan solos. */
export function useAviso() {
  const [aviso, setAviso] = useState<Aviso | null>(null);
  useEffect(() => {
    if (aviso?.tipo !== 'ok') return;
    const reloj = setTimeout(() => setAviso(null), aviso.accion ? TIEMPO_PARA_DESHACER : TIEMPO_OK);
    return () => clearTimeout(reloj);
  }, [aviso]);
  return [aviso, setAviso] as const;
}

/** El aviso de un error, con "Recargar" cuando el mensaje lo pide. */
export function avisoDeError(error: unknown, otro = 'No se pudo guardar.'): Aviso {
  const texto = error instanceof Error ? error.message : otro;
  return {
    tipo: 'error',
    texto,
    accion: pideRecargar(texto) ? { texto: 'Recargar', hacer: () => location.reload() } : undefined,
  };
}

const ICONO = { ok: '✓', error: '!', guardando: '…' } as const;

export function AvisoFlotante({ aviso, onCerrar }: { aviso: Aviso | null; onCerrar: () => void }) {
  return (
    <div className="aviso-flotante" role="status" aria-live="polite">
      {aviso && (
        <p className={`aviso-flotante__texto aviso-flotante__texto--${aviso.tipo}`}>
          <span className="aviso-flotante__mensaje">
            <span className="aviso-flotante__icono" aria-hidden="true">
              {ICONO[aviso.tipo]}
            </span>
            {aviso.texto}
          </span>
          {(aviso.accion !== undefined || aviso.tipo === 'error') && (
            <span className="aviso-flotante__botones">
              {aviso.accion && (
                <button type="button" className="aviso-flotante__accion" onClick={aviso.accion.hacer}>
                  {aviso.accion.texto}
                </button>
              )}
              {aviso.tipo === 'error' && (
                <button
                  type="button"
                  className="aviso-flotante__cerrar"
                  onClick={onCerrar}
                  aria-label="Cerrar aviso"
                >
                  <span aria-hidden="true">✕</span>
                </button>
              )}
            </span>
          )}
        </p>
      )}
    </div>
  );
}
