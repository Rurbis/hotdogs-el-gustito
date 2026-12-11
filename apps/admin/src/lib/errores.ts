/**
 * Los errores que la API del panel convierte en respuestas (ver `responder` en api.ts).
 * Sus mensajes los lee el dueño: van en español y sin tecnicismos.
 */

/** Lo que se pidió cambiar ya no existe (lo borraron en otra pestaña o en otro cel). */
export class NoEncontrado extends Error {
  constructor(que: string) {
    super(`${que} ya no existe`);
    this.name = 'NoEncontrado';
  }
}

/** El menú cambió por otro lado mientras se editaba; el mensaje es para el dueño. */
export class Conflicto extends Error {
  constructor(mensaje = 'El menú cambió mientras lo editabas. Recarga la página y vuelve a intentarlo.') {
    super(mensaje);
    this.name = 'Conflicto';
  }
}

/** Un dato que pasó el esquema pero no cuadra con lo guardado. `campos`: campo → mensaje. */
export class DatosInvalidos extends Error {
  constructor(readonly campos: Readonly<Record<string, string>>) {
    super(Object.values(campos).join(' '));
    this.name = 'DatosInvalidos';
  }
}

export interface Fallo {
  readonly error: string;
  readonly mensaje: string;
  /** Campo → mensaje, para ponerlo junto al campo. */
  readonly campos?: Readonly<Record<string, string>>;
}

/** Error que ya trae su respuesta (cuerpo vacío, JSON roto, id que no es número…). */
export class Rechazo extends Error {
  constructor(
    readonly status: number,
    readonly cuerpo: Fallo,
  ) {
    super(cuerpo.mensaje);
    this.name = 'Rechazo';
  }
}
