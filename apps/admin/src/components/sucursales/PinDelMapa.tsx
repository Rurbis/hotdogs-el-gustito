/**
 * El pin del mapa: se pega el link que da "Compartir" en Google Maps (o las coordenadas) y se ve el
 * mapa como saldrá en la página. Sin pin, el mapa busca la dirección.
 */
import { mapaEmbebido, puntoDeLink, type Punto } from '@gustito/shared/maps-link';
import { useState } from 'react';
import { ErrorDeApi, pedir } from '../comun/api';
import { Campo, TextoLargo } from '../comun/Campo';

interface Props {
  pin: Punto | null;
  /** Lo que busca el mapa cuando no hay pin. */
  busqueda: string;
  /** Si no escriben qué buscar, se busca esto (la dirección). */
  busquedaSugerida: string;
  onPin: (pin: Punto | null) => void;
  onBusqueda: (busqueda: string) => void;
  error?: string | undefined;
}

export function PinDelMapa({ pin, busqueda, busquedaSugerida, onPin, onBusqueda, error }: Props) {
  const [link, setLink] = useState('');
  const [problema, setProblema] = useState('');
  const [buscando, setBuscando] = useState(false);
  const consulta = pin ? `${pin.lat},${pin.lng}` : busqueda.trim() || busquedaSugerida;

  async function ponerPin() {
    setProblema('');
    const texto = link.trim();
    if (!texto) {
      setProblema('Pega el link de Google Maps');
      return;
    }
    // Los links largos y las coordenadas se leen aquí mismo; lo demás (los links cortos) lo
    // resuelve el panel, que también explica por qué un link no sirve.
    const directo = puntoDeLink(texto);
    if (directo) {
      onPin(directo);
      setLink('');
      return;
    }
    setBuscando(true);
    try {
      onPin(await pedir<Punto>('POST', '/api/sucursales/pin', { link: texto }));
      setLink('');
    } catch (e) {
      setProblema(
        e instanceof ErrorDeApi
          ? (e.campos['link'] ?? e.message)
          : 'No pude leer ese link. Intenta otra vez.',
      );
    } finally {
      setBuscando(false);
    }
  }

  return (
    <fieldset className="grupo pin">
      <legend className="grupo__titulo">Pin del mapa</legend>
      {consulta ? (
        <iframe
          className="pin__mapa"
          title={pin ? 'Mapa con el pin de la sucursal' : 'Mapa buscando la dirección'}
          src={mapaEmbebido(consulta)}
          loading="lazy"
          referrerPolicy="no-referrer-when-downgrade"
        />
      ) : null}
      <p className="pin__estado" role="status">
        {pin ? (
          <>
            <strong>Pin exacto.</strong> Así sale en tu página y en «Cómo llegar».
          </>
        ) : (
          <>
            <strong>Sin pin:</strong> el mapa busca «{consulta || 'la dirección'}».
          </>
        )}
      </p>
      {pin && (
        <button type="button" className="enlace" onClick={() => onPin(null)}>
          Quitar el pin
        </button>
      )}

      <Campo
        id="suc-link"
        etiqueta={pin ? 'Cambiar el pin' : 'Poner el pin'}
        ayuda="En Google Maps mantén presionado el lugar hasta que salga el pin, toca «Compartir» y pega aquí el link. También sirven las coordenadas."
        error={problema || error}
      >
        <input
          type="url"
          inputMode="url"
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          placeholder="https://maps.app.goo.gl/…"
          value={link}
          onChange={(e) => setLink(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              void ponerPin();
            }
          }}
        />
      </Campo>
      <button
        type="button"
        className="boton boton--claro boton--chico pin__usar"
        disabled={buscando}
        onClick={() => void ponerPin()}
      >
        {buscando ? 'Leyendo el link…' : 'Usar este link'}
      </button>

      {!pin && (
        <Campo
          id="suc-busqueda"
          etiqueta="Sin pin, el mapa busca"
          ayuda="Si lo dejas vacío, busca la dirección. Sirve el nombre de un negocio de al lado."
        >
          <TextoLargo
            autoComplete="off"
            maxLength={200}
            placeholder={busquedaSugerida}
            value={busqueda}
            onChange={(e) => onBusqueda(e.target.value)}
          />
        </Campo>
      )}
    </fieldset>
  );
}
