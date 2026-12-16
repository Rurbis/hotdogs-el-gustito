/**
 * Avisos del día: arriba los que están puestos (con cuándo aplican y qué le hacen al horario) y
 * abajo el formulario para poner uno. Se quitan solos al terminar; "Quitar aviso" es para antes.
 */
import { cuandoAviso, MAXIMO_AVISOS } from '@gustito/shared/avisos';
import { useRef, useState } from 'react';
import type { AvisoGuardado, AvisosEditables } from '../../lib/avisos';
import { AvisoFlotante, useAviso } from '../comun/AvisoFlotante';
import { Confirmar } from '../comun/Campo';
import { useGuardado } from '../comun/useGuardado';
import { AvisoNuevo } from './AvisoNuevo';
import { conPunto, fechaConDia, queHace } from './textos';

export default function Avisos({ inicial, sitio }: { inicial: AvisosEditables; sitio: string }) {
  const [estado, setEstado] = useState(inicial);
  const [aviso, setAviso] = useAviso();
  const { guardar, borrar } = useGuardado<AvisosEditables>('/api/avisos', setEstado, setAviso);
  const titulo = useRef<HTMLHeadingElement>(null);
  const { hoy, avisos, sucursales } = estado;
  const varias = sucursales.length > 1;

  /** Después de poner o quitar uno, la lista queda a la vista y el foco en su título. */
  const irALaLista = () => {
    titulo.current?.focus({ preventScroll: true });
    titulo.current?.scrollIntoView({ block: 'start' });
  };

  return (
    <>
      <div className="car-arriba">
        <p className="car-arriba__ayuda">
          Lo que pongas sale hasta arriba de tu página y se quita solo cuando termina.
        </p>
        <a className="boton boton--chico boton--claro" href={`${sitio}/`} target="_blank" rel="noopener">
          Ver en mi página <span className="sr">(se abre en otra pestaña)</span>
        </a>
      </div>

      <section className="cat" aria-labelledby="avisos-puestos">
        <h2 id="avisos-puestos" className="cat__titulo" tabIndex={-1} ref={titulo}>
          Avisos puestos
        </h2>
        {avisos.length === 0 ? (
          <p className="avisos-vacio">No hay avisos. Tu página muestra el horario de siempre.</p>
        ) : (
          <ul className="avisos-puestos">
            {avisos.map((a) => (
              <AvisoPuesto
                key={a.id}
                aviso={a}
                hoy={hoy}
                varias={varias}
                onQuitar={async () => {
                  borrar({
                    antes: estado,
                    quitar: (e) => ({ ...e, avisos: e.avisos.filter((otro) => otro.id !== a.id) }),
                    metodo: 'DELETE',
                    ruta: `/api/avisos/${a.id}`,
                    listo: 'Aviso quitado',
                  });
                  irALaLista();
                }}
                onError={(texto) => setAviso({ tipo: 'error', texto })}
              />
            ))}
          </ul>
        )}
      </section>

      <section className="cat" aria-labelledby="aviso-nuevo">
        <h2 id="aviso-nuevo" className="cat__titulo">
          Poner un aviso
        </h2>
        {avisos.length >= MAXIMO_AVISOS ? (
          <p className="cat__aviso">Ya tienes {MAXIMO_AVISOS} avisos puestos. Quita uno para poner otro.</p>
        ) : (
          <AvisoNuevo
            hoy={hoy}
            sucursales={sucursales}
            onPoner={async (datos) => {
              await guardar('POST', '/api/avisos', datos, 'Aviso puesto');
              irALaLista();
            }}
          />
        )}
      </section>
      <AvisoFlotante aviso={aviso} onCerrar={() => setAviso(null)} />
    </>
  );
}

interface AvisoPuestoProps {
  aviso: AvisoGuardado;
  hoy: string;
  varias: boolean;
  onQuitar: () => Promise<unknown>;
  onError: (texto: string) => void;
}

function AvisoPuesto({ aviso, hoy, varias, onQuitar, onError }: AvisoPuestoProps) {
  const donde = aviso.sucursal ?? (varias ? 'Todas las sucursales' : null);
  const vuelve = aviso.effect === 'none' ? '' : ' Tu página vuelve a su horario de siempre.';
  return (
    <li className="aviso-puesto">
      <p className="aviso-puesto__cuando">
        {cuandoAviso(aviso.startsOn, aviso.endsOn, hoy)}
        {donde && <span className="aviso-puesto__donde"> · {donde}</span>}
      </p>
      <p className="aviso-puesto__texto">{aviso.message}</p>
      <p className="aviso-puesto__nota">
        {conPunto(queHace(aviso))} Se quita solo al terminar el {fechaConDia(aviso.endsOn)}.
      </p>
      <Confirmar
        texto="Quitar aviso"
        pregunta={`¿Quitar «${aviso.message}»?${vuelve}`}
        confirmar="Sí, quitarlo"
        onConfirmar={onQuitar}
        onError={onError}
      />
    </li>
  );
}
