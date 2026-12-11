/**
 * El aviso que flota abajo: "Guardado" se va solo; un error se queda hasta que lo cierren.
 */
import { useEffect, useState } from 'react';

export interface Aviso {
  tipo: 'ok' | 'error';
  texto: string;
}

/** El aviso actual y cómo cambiarlo. Los de "ok" se quitan solos a los 2.5 s. */
export function useAviso() {
  const [aviso, setAviso] = useState<Aviso | null>(null);
  useEffect(() => {
    if (aviso?.tipo !== 'ok') return;
    const reloj = setTimeout(() => setAviso(null), 2500);
    return () => clearTimeout(reloj);
  }, [aviso]);
  return [aviso, setAviso] as const;
}

export function AvisoFlotante({ aviso, onCerrar }: { aviso: Aviso | null; onCerrar: () => void }) {
  return (
    <div className="aviso-flotante" role="status" aria-live="polite">
      {aviso && (
        <p className={`aviso-flotante__texto aviso-flotante__texto--${aviso.tipo}`}>
          <span aria-hidden="true">{aviso.tipo === 'ok' ? '✓' : '!'}</span> {aviso.texto}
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
        </p>
      )}
    </div>
  );
}
