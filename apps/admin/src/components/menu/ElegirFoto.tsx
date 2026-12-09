/**
 * La foto de una pestaña del menú, escogida entre las fotos ya guardadas.
 * Subir fotos nuevas es otra sección del panel (T13); aquí solo se escoge.
 */
import { MEDIA_WIDTHS, variantKey } from '@gustito/shared/media';
import type { FotoElegible } from '../../lib/menu';

export type FotoElegida = { key: string; cutout: boolean } | null;

interface Props {
  fotos: readonly FotoElegible[];
  elegida: FotoElegida;
  error?: string | undefined;
  onElegir: (foto: FotoElegida) => void;
}

const MINIATURA = MEDIA_WIDTHS[0];
const miniatura = (foto: FotoElegible) =>
  `/media/${foto.width > MINIATURA ? variantKey(foto.key, MINIATURA) : foto.key}`;

export function ElegirFoto({ fotos, elegida, error, onElegir }: Props) {
  const guardadaYaNoExiste = elegida !== null && !fotos.some((f) => f.key === elegida.key);
  return (
    <fieldset className="grupo">
      <legend className="grupo__titulo">Foto de la pestaña</legend>
      <p className="campo__ayuda">Sale junto a los precios. Sin foto, usa la de la pestaña de al lado.</p>
      {guardadaYaNoExiste && <p className="campo__error">La foto que tenía ya no está guardada.</p>}
      {error && <p className="campo__error">{error}</p>}

      <div className="fotos">
        <label className="foto foto--ninguna">
          <input
            type="radio"
            name="foto"
            className="sr"
            checked={elegida === null}
            onChange={() => onElegir(null)}
          />
          <span>Sin foto</span>
        </label>
        {fotos.map((foto) => (
          <label key={foto.key} className="foto">
            <input
              type="radio"
              name="foto"
              className="sr"
              checked={elegida?.key === foto.key}
              onChange={() => onElegir({ key: foto.key, cutout: false })}
            />
            <img
              src={miniatura(foto)}
              alt={foto.alt}
              width={120}
              height={120}
              loading="lazy"
              decoding="async"
            />
          </label>
        ))}
      </div>

      {elegida && (
        <label className="casilla">
          <input
            type="checkbox"
            checked={elegida.cutout}
            onChange={(e) => onElegir({ ...elegida, cutout: e.target.checked })}
          />
          <span>
            <strong>Es un recorte sin fondo</strong>
            <small>
              Actívalo solo si la foto no tiene fondo, como el dogo recortado. Se ve suelta, sin marco.
            </small>
          </span>
        </label>
      )}
    </fieldset>
  );
}
