/**
 * Guarda los cambios de una pantalla uno detrás de otro (dos toques rápidos a una flecha no se
 * cruzan). Cada respuesta trae el estado completo ya guardado; se aplica solo cuando no queda nada
 * pendiente, para que lo que la pantalla ya adelantó no "brinque" hacia atrás.
 *
 * Borrar se puede deshacer: la pantalla lo quita al instante y avisa con "Deshacer"; el borrado de
 * verdad se manda cuando se acaba ese plazo, o antes si hay otro cambio, si se borra otra cosa o si
 * la página se cierra o se va al fondo. Así nunca hay un borrado esperando mientras otro cambio
 * se guarda sin contar con él, y "Deshacer" solo sale mientras de verdad se puede.
 */
import { useCallback, useEffect, useRef, type Dispatch, type SetStateAction } from 'react';
import { mandarAlSalir, pedir, type Metodo } from './api';
import { avisoDeError, TIEMPO_PARA_DESHACER, type Aviso } from './AvisoFlotante';

/** Lo que tarda un cambio antes de que salga "Guardando…" (antes de eso sería un parpadeo). */
const TARDANZA = 700;

export interface Borrado<T> {
  /** La pantalla como está ahorita: "Deshacer" la regresa así. */
  antes: T;
  /** Lo quita de la pantalla, y de lo que conteste el servidor mientras no se mande. */
  quitar: (estado: T) => T;
  metodo: Metodo;
  ruta: string;
  cuerpo?: unknown;
  /** "Producto borrado" */
  listo: string;
}

interface Pendiente<T> extends Borrado<T> {
  reloj: ReturnType<typeof setTimeout>;
  aviso: Aviso;
  /** Lo último que contestó el servidor mientras esperaba (sin quitarle nada). */
  servidor: T | null;
}

export function useGuardado<T>(
  rutaEstado: string,
  aplicar: Dispatch<SetStateAction<T>>,
  avisar: Dispatch<SetStateAction<Aviso | null>>,
) {
  const cola = useRef<Promise<unknown>>(Promise.resolve());
  const enCurso = useRef(0);
  const pendiente = useRef<Pendiente<T> | null>(null);

  /** Lo que contesta el servidor, sin lo que está por borrarse. */
  const alServidor = useCallback(
    (estado: T) => {
      const espera = pendiente.current;
      if (!espera) return aplicar(estado);
      espera.servidor = estado;
      aplicar(espera.quitar(estado));
    },
    [aplicar],
  );

  const encolar = useCallback(
    (
      metodo: Metodo,
      ruta: string,
      cuerpo: unknown,
      listo: string | null,
      adelantado: boolean,
    ): Promise<T> => {
      enCurso.current++;
      const tarea = cola.current.then(async () => {
        const lento = setTimeout(() => avisar({ tipo: 'guardando', texto: 'Guardando…' }), TARDANZA);
        try {
          const nuevo = await pedir<T>(metodo, ruta, cuerpo);
          if (--enCurso.current === 0) alServidor(nuevo);
          // Sin texto propio (un borrado que ya avisó), solo se quita el "Guardando…".
          avisar((actual) =>
            listo ? { tipo: 'ok', texto: listo } : actual?.tipo === 'guardando' ? null : actual,
          );
          return nuevo;
        } catch (error) {
          enCurso.current--;
          if (adelantado) {
            avisar(avisoDeError(error));
            pedir<T>('GET', rutaEstado)
              .then((guardado) => enCurso.current === 0 && alServidor(guardado))
              .catch(() => undefined);
          } else {
            // El formulario enseña el error; aquí solo se quita el "Guardando…".
            avisar((actual) => (actual?.tipo === 'guardando' ? null : actual));
          }
          throw error;
        } finally {
          clearTimeout(lento);
        }
      });
      cola.current = tarea.catch(() => undefined);
      return tarea;
    },
    [rutaEstado, alServidor, avisar],
  );

  /** Saca el borrado que esperaba su "Deshacer" y quita ese aviso: ya no se puede deshacer. */
  const sacarPendiente = useCallback(() => {
    const espera = pendiente.current;
    if (!espera) return null;
    clearTimeout(espera.reloj);
    pendiente.current = null;
    avisar((actual) => (actual === espera.aviso ? null : actual));
    return espera;
  }, [avisar]);

  /** Manda ya el borrado que esperaba. Si falla, avisa y la pantalla vuelve a leer lo guardado. */
  const mandarPendiente = useCallback(() => {
    const espera = sacarPendiente();
    if (espera) encolar(espera.metodo, espera.ruta, espera.cuerpo, null, true).catch(() => undefined);
  }, [sacarPendiente, encolar]);

  /** Manda un cambio. `adelantado`: la pantalla ya lo muestra; si falla, se relee el estado. */
  const guardar = useCallback(
    (metodo: Metodo, ruta: string, cuerpo: unknown, listo: string, adelantado = false): Promise<T> => {
      mandarPendiente();
      return encolar(metodo, ruta, cuerpo, listo, adelantado);
    },
    [mandarPendiente, encolar],
  );

  /** Lo quita de la pantalla y avisa con "Deshacer"; se borra de verdad al acabarse el plazo. */
  const borrar = useCallback(
    (borrado: Borrado<T>) => {
      mandarPendiente();
      const aviso: Aviso = {
        tipo: 'ok',
        texto: borrado.listo,
        accion: {
          texto: 'Deshacer',
          hacer: () => {
            const espera = sacarPendiente();
            if (!espera) return;
            aplicar(espera.servidor ?? espera.antes);
            avisar({ tipo: 'ok', texto: 'Listo, se deshizo' });
          },
        },
      };
      pendiente.current = {
        ...borrado,
        aviso,
        servidor: null,
        reloj: setTimeout(mandarPendiente, TIEMPO_PARA_DESHACER),
      };
      aplicar(borrado.quitar);
      avisar(aviso);
    },
    [mandarPendiente, sacarPendiente, aplicar, avisar],
  );

  // Si la página se cierra, se va al fondo (otra app, el cel bloqueado) o se navega a otra
  // pantalla del panel, el borrado sale en ese momento: lo que el dueño ve es lo que queda.
  // Al navegar, "hidden" llega antes que "pagehide" y una petición normal se corta con la página:
  // por eso sale con keepalive. Solo si hay otro cambio en camino espera su turno en la cola.
  useEffect(() => {
    const alIrse = () => {
      const espera = sacarPendiente();
      if (!espera) return;
      if (enCurso.current === 0) mandarAlSalir(espera.metodo, espera.ruta, espera.cuerpo);
      else encolar(espera.metodo, espera.ruta, espera.cuerpo, null, true).catch(() => undefined);
    };
    const alOcultar = () => {
      if (document.visibilityState === 'hidden') alIrse();
    };
    document.addEventListener('visibilitychange', alOcultar);
    addEventListener('pagehide', alIrse);
    return () => {
      document.removeEventListener('visibilitychange', alOcultar);
      removeEventListener('pagehide', alIrse);
    };
  }, [sacarPendiente, encolar]);

  return { guardar, borrar, alServidor, mandarPendiente };
}
