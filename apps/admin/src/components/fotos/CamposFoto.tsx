/**
 * Lo que el dueño escribe de cada foto o video, igual al subirlo que al editarlo.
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
  tipo?: 'photo' | 'video';
  /** Enfocar "¿Qué se ve?" al abrir (al subir sí; al editar no, para que el teclado no tape la foto). */
  enfocar?: boolean;
}

const TEXTOS = {
  photo: {
    alt: '¿Qué se ve en la foto?',
    ejemplo: '«Dogo con tocino y papas»',
    leen: 'Lo leen quienes no pueden verla, y Google.',
    pie: 'Pie de foto (opcional)',
    donde: 'Sale abajo de la foto en el carrusel del inicio.',
    quien: '¿Quién la tomó? (opcional)',
    credito: 'Solo si no fuiste tú. Sale al final de la página: «Fotos: …».',
  },
  video: {
    alt: '¿Qué se ve en el video?',
    ejemplo: '«Preparando un dogo en la plancha»',
    leen: 'Lo leen quienes no pueden verlo, y Google.',
    pie: 'Texto abajo del video (opcional)',
    donde: 'Sale abajo del video en el carrusel del inicio.',
    quien: '¿Quién lo grabó? (opcional)',
    credito: 'Solo si no fuiste tú. Sale al final de la página: «Fotos y video: …».',
  },
} as const;

export function CamposFoto({ valores, errores, onCambio, tipo = 'photo', enfocar = false }: Props) {
  const textos = TEXTOS[tipo];
  const cambiar =
    (campo: keyof ValoresFoto) => (evento: { currentTarget: HTMLInputElement | HTMLTextAreaElement }) =>
      onCambio({ ...valores, [campo]: evento.currentTarget.value });
  return (
    <>
      <Campo
        id="foto-alt"
        etiqueta={textos.alt}
        ayuda={`${textos.leen} Por ejemplo: ${textos.ejemplo}.`}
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
      <Campo id="foto-pie" etiqueta={textos.pie} ayuda={textos.donde} error={errores['caption']}>
        <input
          type="text"
          value={valores.caption}
          onChange={cambiar('caption')}
          maxLength={80}
          autoComplete="off"
        />
      </Campo>
      <Campo id="foto-credito" etiqueta={textos.quien} ayuda={textos.credito} error={errores['credit']}>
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
