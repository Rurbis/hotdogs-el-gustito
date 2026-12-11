/**
 * Guarda los cambios de una pantalla uno detrás de otro (dos toques rápidos a una flecha no se
 * cruzan). Cada respuesta trae el estado completo ya guardado; se aplica solo cuando no queda nada
 * pendiente, para que lo que la pantalla ya adelantó no "brinque" hacia atrás.
 */
import { useCallback, useRef } from 'react';
import { pedir, type Metodo } from './api';
import type { Aviso } from './AvisoFlotante';

export function useGuardado<T>(
  rutaEstado: string,
  aplicar: (estado: T) => void,
  avisar: (aviso: Aviso) => void,
) {
  const cola = useRef<Promise<unknown>>(Promise.resolve());
  const pendientes = useRef(0);

  /** Manda un cambio. `adelantado`: la pantalla ya lo muestra; si falla, se relee el estado. */
  return useCallback(
    (metodo: Metodo, ruta: string, cuerpo: unknown, listo: string, adelantado = false): Promise<T> => {
      pendientes.current++;
      const tarea = cola.current.then(async () => {
        try {
          const nuevo = await pedir<T>(metodo, ruta, cuerpo);
          if (--pendientes.current === 0) aplicar(nuevo);
          avisar({ tipo: 'ok', texto: listo });
          return nuevo;
        } catch (error) {
          pendientes.current--;
          if (adelantado) {
            avisar({ tipo: 'error', texto: error instanceof Error ? error.message : 'No se pudo guardar.' });
            pedir<T>('GET', rutaEstado)
              .then((guardado) => pendientes.current === 0 && aplicar(guardado))
              .catch(() => undefined);
          }
          throw error;
        }
      });
      cola.current = tarea.catch(() => undefined);
      return tarea;
    },
    [rutaEstado, aplicar, avisar],
  );
}
