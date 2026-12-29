/**
 * Fotos del inicio: cómo se muestran y qué fotos y videos pasan, en qué orden. Cada cambio se guarda al
 * momento y la pantalla se adelanta; si algo falla, se relee lo guardado y se avisa.
 */
import type { CarouselSettings } from '@gustito/shared';
import { useState } from 'react';
import type { CarruselEditable, FotoDeCarrusel } from '../../lib/carrusel';
import { AvisoFlotante, useAviso } from '../comun/AvisoFlotante';
import { Flechas, enfocarFlecha } from '../comun/Flechas';
import { useGuardado } from '../comun/useGuardado';
import { EsVideo } from '../fotos/EsVideo';
import { urlDeFoto } from '../fotos/url';
import { mover } from '../menu/estado';
import { AgregarFotos } from './AgregarFotos';
import { ComoSeMuestran } from './ComoSeMuestran';

/** "la foto 3", "el video 4": para los botones que solo se oyen. */
const cual = (foto: FotoDeCarrusel, indice: number) =>
  `${foto.kind === 'video' ? 'el video' : 'la foto'} ${indice + 1}`;

export default function FotosDelInicio({ inicial, sitio }: { inicial: CarruselEditable; sitio: string }) {
  const [carrusel, setCarrusel] = useState(inicial);
  const [agregando, setAgregando] = useState(false);
  const [aviso, setAviso] = useAviso();
  const { guardar } = useGuardado<CarruselEditable>('/api/carrusel', setCarrusel, setAviso);
  const { ajuste, enCarrusel, otras, tope } = carrusel;

  function cambiarAjuste(nuevo: CarouselSettings, listo: string) {
    setCarrusel((c) => ({ ...c, ajuste: nuevo }));
    guardar('PUT', '/api/carrusel/ajuste', nuevo, listo, true).catch(() => undefined);
  }

  function ponerFotos(lista: readonly FotoDeCarrusel[], resto: readonly FotoDeCarrusel[], listo: string) {
    setCarrusel((c) => ({ ...c, enCarrusel: lista, otras: resto }));
    guardar('PUT', '/api/carrusel/fotos', { ids: lista.map((f) => f.id) }, listo, true).catch(
      () => undefined,
    );
  }

  function moverFoto(indice: number, paso: -1 | 1) {
    ponerFotos(mover(enCarrusel, indice, paso), otras, 'Orden guardado');
    enfocarFlecha(`car-${enCarrusel[indice]?.id}`, paso);
  }

  function quitar(indice: number) {
    const foto = enCarrusel[indice];
    if (!foto) return;
    const lista = enCarrusel.filter((_, i) => i !== indice);
    ponerFotos(lista, [foto, ...otras], `${foto.kind === 'video' ? 'Quitado' : 'Quitada'} del carrusel`);
    const siguiente = lista[indice] ?? lista[indice - 1];
    setTimeout(() =>
      document.getElementById(siguiente ? `car-${siguiente.id}-quitar` : 'car-agregar')?.focus(),
    );
  }

  function agregar(foto: FotoDeCarrusel) {
    ponerFotos(
      [...enCarrusel, foto],
      otras.filter((f) => f.id !== foto.id),
      `${foto.kind === 'video' ? 'Agregado' : 'Agregada'} al carrusel`,
    );
  }

  return (
    <>
      <div className="car-arriba">
        <p className="car-arriba__ayuda">
          Las fotos y videos que pasan en la parte de arriba de tu página. Cada cambio se guarda solo.
        </p>
        <a className="boton boton--chico boton--claro" href={`${sitio}/`} target="_blank" rel="noopener">
          Ver en mi página <span className="sr">(se abre en otra pestaña)</span>
        </a>
      </div>

      <ComoSeMuestran
        ajuste={ajuste}
        fotos={enCarrusel.length > 0 ? enCarrusel : otras}
        onCambiar={cambiarAjuste}
      />

      <section className="cat" aria-labelledby="car-lista">
        <div className="cat__cabeza">
          <h2 id="car-lista" className="cat__titulo">
            En el carrusel
          </h2>
          <span className="fotos__cuenta">{enCarrusel.length}</span>
        </div>
        {enCarrusel.length === 0 ? (
          <p className="car-vacio">Está vacío, así que tu página no muestra fotos arriba. Agrega algunas.</p>
        ) : (
          <>
            <p className="car-nota">Pasan en este orden. Usa las flechas para cambiarlo.</p>
            <ol className="car-lista">
              {enCarrusel.map((foto, indice) => (
                <li key={foto.id} className="car-foto">
                  <span className="car-foto__img">
                    <img src={urlDeFoto(foto, 360)} alt="" loading="lazy" decoding="async" />
                    {foto.kind === 'video' && <EsVideo />}
                    <span className="car-foto__num" aria-hidden="true">
                      {indice + 1}
                    </span>
                  </span>
                  <span className="car-foto__alt">{foto.alt}</span>
                  <button
                    type="button"
                    id={`car-${foto.id}-quitar`}
                    className="car-foto__quitar"
                    onClick={() => quitar(indice)}
                  >
                    Quitar<span className="sr"> {cual(foto, indice)}</span>
                  </button>
                  <Flechas
                    nombre={cual(foto, indice)}
                    id={`car-${foto.id}`}
                    arriba={indice > 0}
                    abajo={indice < enCarrusel.length - 1}
                    onMover={(paso) => moverFoto(indice, paso)}
                  />
                </li>
              ))}
            </ol>
          </>
        )}
        <button
          type="button"
          id="car-agregar"
          className="agregar"
          aria-haspopup="dialog"
          onClick={() => setAgregando(true)}
        >
          + Agregar fotos o videos
        </button>
      </section>

      {agregando && (
        <AgregarFotos
          otras={otras}
          enCarrusel={enCarrusel.length}
          tope={tope}
          aviso={aviso}
          onAgregar={agregar}
          onCerrar={() => {
            setAgregando(false);
            setTimeout(() => document.getElementById('car-agregar')?.focus());
          }}
        />
      )}

      <AvisoFlotante aviso={agregando ? null : aviso} onCerrar={() => setAviso(null)} />
    </>
  );
}
