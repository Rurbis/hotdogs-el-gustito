/**
 * Lo que el dueño escribe de cada foto, igual al subirla que al editarla.
 */
import { Campo, TextoLargo } from '../comun/Campo';

export interface ValoresFoto {
  alt: string;
  caption: string;
  credit: string;
}

interface Props {
  valores: ValoresFoto;
  errores: Readonly<Record<string, string>>;
  onCambio: (valores: ValoresFoto) => void;
  /** Enfocar "¿Qué se ve?" al abrir (al subir sí; al editar no, para que el teclado no tape la foto). */
  enfocar?: boolean;
}

export function CamposFoto({ valores, errores, onCambio, enfocar = false }: Props) {
  const cambiar =
    (campo: keyof ValoresFoto) => (evento: { currentTarget: HTMLInputElement | HTMLTextAreaElement }) =>
      onCambio({ ...valores, [campo]: evento.currentTarget.value });
  return (
    <>
      <Campo
        id="foto-alt"
        etiqueta="¿Qué se ve en la foto?"
        ayuda="Lo leen quienes no pueden verla, y Google. Por ejemplo: «Dogo con tocino y papas»."
        error={errores['alt']}
      >
        <TextoLargo
          value={valores.alt}
          onChange={cambiar('alt')}
          maxLength={200}
          autoComplete="off"
          data-enfoque={enfocar ? '' : undefined}
        />
      </Campo>
      <Campo
        id="foto-pie"
        etiqueta="Pie de foto (opcional)"
        ayuda="Sale abajo de la foto en el carrusel del inicio."
        error={errores['caption']}
      >
        <input
          type="text"
          value={valores.caption}
          onChange={cambiar('caption')}
          maxLength={80}
          autoComplete="off"
        />
      </Campo>
      <Campo
        id="foto-credito"
        etiqueta="¿Quién la tomó? (opcional)"
        ayuda="Solo si no fuiste tú. Sale al final de la página: «Fotos: …»."
        error={errores['credit']}
      >
        <input
          type="text"
          value={valores.credit}
          onChange={cambiar('credit')}
          maxLength={80}
          autoComplete="off"
        />
      </Campo>
    </>
  );
}
