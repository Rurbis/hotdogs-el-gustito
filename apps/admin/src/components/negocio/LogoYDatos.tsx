/**
 * Logo y datos del negocio. El logo se cambia en una ventana que lo prepara y enseña antes de
 * subirlo; los datos se guardan con su botón.
 */
import { useRef, useState } from 'react';
import type { NegocioEditable } from '../../lib/negocio';
import { revisarLogo } from '../../lib/logo';
import { AvisoFlotante, useAviso } from '../comun/AvisoFlotante';
import { DatosForm } from './DatosForm';
import { LogoNuevo } from './LogoNuevo';
import { Muestras } from './Muestras';

const media = (key: string) => `/media/${key}`;

export default function LogoYDatos({ inicial, sitio }: { inicial: NegocioEditable; sitio: string }) {
  const [negocio, setNegocio] = useState(inicial);
  const [archivo, setArchivo] = useState<File | null>(null);
  const [aviso, setAviso] = useAviso();
  const elegir = useRef<HTMLInputElement>(null);
  const { logoKey, datos } = negocio;

  function escogido(lista: FileList | null) {
    const nuevo = lista?.[0];
    if (elegir.current) elegir.current.value = '';
    if (!nuevo) return;
    const problema = revisarLogo(nuevo);
    if (problema) setAviso({ tipo: 'error', texto: problema });
    else setArchivo(nuevo);
  }

  return (
    <>
      <div className="car-arriba">
        <p className="car-arriba__ayuda">
          Lo que dice tu página de ti: tu logo, tus textos y cómo te contactan.
        </p>
        <a className="boton boton--chico boton--claro" href={`${sitio}/`} target="_blank" rel="noopener">
          Ver en mi página <span className="sr">(se abre en otra pestaña)</span>
        </a>
      </div>

      <section className="cat" aria-labelledby="neg-logo">
        <div className="cat__cabeza">
          <h2 id="neg-logo" className="cat__titulo">
            Logo
          </h2>
        </div>
        <div className="logo-actual">
          <span className="logo-placa">
            <img src={media(logoKey)} alt={`El logo de ${datos.name}`} width="480" height="480" />
          </span>
          <Muestras
            nombre={datos.name}
            icono32={media(`${logoKey}@32`)}
            icono180={media(`${logoKey}@180`)}
            tarjeta={media(`${logoKey}@1200`)}
          />
        </div>
        <input
          ref={elegir}
          id="neg-archivo"
          className="sr"
          type="file"
          accept="image/png,image/webp,image/svg+xml,.png,.webp,.svg"
          onChange={(e) => escogido(e.target.files)}
        />
        <label htmlFor="neg-archivo" className="boton logo-cambiar">
          Cambiar logo
        </label>
        <p className="campo__ayuda">En PNG, SVG o WebP. Mejor si es cuadrado y con fondo transparente.</p>
      </section>

      <section className="cat" aria-labelledby="neg-datos">
        <div className="cat__cabeza">
          <h2 id="neg-datos" className="cat__titulo">
            Datos
          </h2>
        </div>
        <DatosForm
          key={JSON.stringify(datos)}
          inicial={datos}
          onGuardado={(guardado) => {
            setNegocio(guardado);
            setAviso({ tipo: 'ok', texto: 'Datos guardados. Ya salen en tu página.' });
          }}
        />
      </section>

      {archivo && (
        <LogoNuevo
          archivo={archivo}
          nombre={datos.name}
          onCerrar={() => {
            setArchivo(null);
            setTimeout(() => elegir.current?.focus());
          }}
          onGuardado={(guardado) => {
            setNegocio(guardado);
            setArchivo(null);
            setAviso({ tipo: 'ok', texto: 'Logo guardado. Ya sale en tu página.' });
            // La barra de arriba del panel no es parte de esta isla: se le cambia el logo a mano.
            const barra = document.querySelector<HTMLImageElement>('.barra__marca img');
            if (barra) barra.src = media(guardado.logoKey);
            setTimeout(() => elegir.current?.focus());
          }}
        />
      )}
      <AvisoFlotante aviso={aviso} onCerrar={() => setAviso(null)} />
    </>
  );
}
