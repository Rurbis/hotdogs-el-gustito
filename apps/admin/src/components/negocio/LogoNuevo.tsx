/**
 * Ventana para cambiar el logo: lo prepara en el cel (cuadrado, a 960 px, sus íconos y la imagen para
 * compartir el link), enseña cómo se verá y lo sube solo cuando el dueño dice "Guardar logo".
 */
import { ANCHO_COMPARTIR } from '@gustito/shared/media';
import { useEffect, useState } from 'react';
import { ErrorDeFoto } from '../../lib/comprimir';
import { prepararLogo, type LogoPreparado } from '../../lib/logo';
import type { NegocioEditable } from '../../lib/negocio';
import { pedir } from '../comun/api';
import { MensajeGeneral } from '../comun/Campo';
import { Hoja } from '../comun/Hoja';
import { Muestras } from './Muestras';

interface Props {
  archivo: File;
  nombre: string;
  onGuardado: (negocio: NegocioEditable) => void;
  onCerrar: () => void;
}

interface Listo {
  preparado: LogoPreparado;
  urls: { logo: string; icono32: string; icono180: string; tarjeta: string };
}

export function LogoNuevo({ archivo, nombre, onGuardado, onCerrar }: Props) {
  const [listo, setListo] = useState<Listo | null>(null);
  const [problema, setProblema] = useState('');
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    let vigente = true;
    let urls: string[] = [];
    prepararLogo(archivo).then(
      (preparado) => {
        if (!vigente) return;
        const url = (blob: Blob | undefined) => {
          const u = blob ? URL.createObjectURL(blob) : '';
          urls.push(u);
          return u;
        };
        setListo({
          preparado,
          urls: {
            logo: url(preparado.logo),
            icono32: url(preparado.iconos.get(32)),
            icono180: url(preparado.iconos.get(180)),
            tarjeta: url(preparado.tarjeta),
          },
        });
      },
      (error: unknown) => {
        if (vigente) setProblema(error instanceof ErrorDeFoto ? error.message : 'No pude preparar el logo.');
      },
    );
    return () => {
      vigente = false;
      urls.forEach((u) => u && URL.revokeObjectURL(u));
      urls = [];
    };
  }, [archivo]);

  async function guardar() {
    if (!listo) return;
    setGuardando(true);
    setProblema('');
    const formulario = new FormData();
    formulario.set('logo', listo.preparado.logo, 'logo');
    for (const [lado, blob] of listo.preparado.iconos) formulario.set(String(lado), blob, String(lado));
    formulario.set(String(ANCHO_COMPARTIR), listo.preparado.tarjeta, String(ANCHO_COMPARTIR));
    try {
      onGuardado(await pedir<NegocioEditable>('POST', '/api/negocio/logo', formulario));
    } catch (error) {
      setGuardando(false);
      setProblema(error instanceof Error ? error.message : 'No se pudo guardar el logo.');
    }
  }

  return (
    <Hoja titulo="Logo nuevo" onCerrar={onCerrar}>
      <MensajeGeneral texto={problema} />
      {listo ? (
        <div className="logo-nuevo">
          <span className="logo-placa logo-placa--grande">
            <img src={listo.urls.logo} alt={`El logo nuevo de ${nombre}`} />
          </span>
          <Muestras nombre={nombre} {...listo.urls} />
          <p className="campo__ayuda">
            También sale arriba en tu página, en la barra, en el pie y en las sucursales.
          </p>
        </div>
      ) : (
        !problema && (
          <p className="logo-nuevo__espera" role="status">
            Preparando el logo…
          </p>
        )
      )}
      <div className="formulario__acciones">
        {listo && (
          <button type="button" className="boton" disabled={guardando} onClick={() => void guardar()}>
            {guardando ? 'Guardando…' : 'Guardar logo'}
          </button>
        )}
        <button type="button" className="boton boton--claro" onClick={onCerrar}>
          {listo || !problema ? 'Cancelar' : 'Cerrar'}
        </button>
      </div>
    </Hoja>
  );
}
