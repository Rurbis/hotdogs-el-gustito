/**
 * Sucursales: una tarjeta por sucursal con su dirección, su horario y si tiene pin. Tocarla abre la
 * hoja para cambiarla; las flechas cambian el orden en la página y se guardan solas.
 */
import { describeWeek, type WeeklyHours } from '@gustito/shared';
import { useState } from 'react';
import type { SucursalEditable, SucursalesEditables } from '../../lib/sucursales';
import { AvisoFlotante, useAviso } from '../comun/AvisoFlotante';
import { Flechas, enfocarFlecha } from '../comun/Flechas';
import { Hoja } from '../comun/Hoja';
import { useGuardado } from '../comun/useGuardado';
import { mover } from '../menu/estado';
import { SucursalForm } from './SucursalForm';

type Abierta = { sucursal: SucursalEditable | null } | null;

function semanaDe(sucursal: SucursalEditable) {
  const weekly: WeeklyHours = Object.fromEntries(
    sucursal.hours.map((t) => [t.weekday, { opens: t.opens, closes: t.closes }]),
  );
  return describeWeek(weekly, true);
}

export default function Sucursales({ inicial, sitio }: { inicial: SucursalesEditables; sitio: string }) {
  const [estado, setEstado] = useState(inicial);
  const [abierta, setAbierta] = useState<Abierta>(null);
  const [aviso, setAviso] = useAviso();
  const { guardar, borrar } = useGuardado<SucursalesEditables>('/api/sucursales', setEstado, setAviso);
  const { sucursales } = estado;
  const cerrar = () => setAbierta(null);

  function moverSucursal(indice: number, paso: -1 | 1) {
    const lista = mover(sucursales, indice, paso);
    setEstado({ sucursales: lista });
    enfocarFlecha(`suc-${sucursales[indice]?.id}`, paso);
    guardar(
      'PUT',
      '/api/sucursales/orden',
      lista.map((s) => s.id),
      'Orden guardado',
      true,
    ).catch(() => undefined);
  }

  return (
    <>
      <div className="car-arriba">
        <p className="car-arriba__ayuda">
          Dónde te encuentran y a qué hora. «Abierto ahora» de tu página usa el horario de la primera sucursal
          que tenga horario.
        </p>
        <a
          className="boton boton--chico boton--claro"
          href={`${sitio}/#ubicaciones`}
          target="_blank"
          rel="noopener"
        >
          Ver en mi página <span className="sr">(se abre en otra pestaña)</span>
        </a>
      </div>

      <ol className="sucursales">
        {sucursales.map((sucursal, indice) => {
          const semana = semanaDe(sucursal);
          return (
            <li key={sucursal.id} className={`suc-tarjeta${sucursal.isActive ? '' : ' suc-tarjeta--oculta'}`}>
              <button
                type="button"
                id={`suc-${sucursal.id}-abrir`}
                className="suc-tarjeta__abrir"
                onClick={() => setAbierta({ sucursal })}
              >
                <span className="suc-tarjeta__nombre">{sucursal.name}</span>
                {!sucursal.isActive && <span className="suc-tarjeta__marca">No sale en la página</span>}
                <span className="suc-tarjeta__dir">
                  {sucursal.address}
                  {sucursal.reference && <> · {sucursal.reference}</>}
                </span>
                <span className="suc-tarjeta__horas">
                  {semana.length > 0 ? (
                    semana.map((linea) => (
                      <span key={linea.days}>
                        {linea.days} · {linea.hours ?? 'descansa'}
                      </span>
                    ))
                  ) : (
                    <span>Sin horario{sucursal.hoursNote ? `: «${sucursal.hoursNote}»` : ''}</span>
                  )}
                </span>
                <span
                  className={`suc-tarjeta__pin${sucursal.lat !== null ? ' suc-tarjeta__pin--puesto' : ''}`}
                >
                  {sucursal.lat !== null ? 'Pin exacto en el mapa' : 'Sin pin: el mapa busca la dirección'}
                </span>
                <span className="suc-tarjeta__editar" aria-hidden="true">
                  Cambiar
                </span>
              </button>
              {sucursales.length > 1 && (
                <Flechas
                  nombre={sucursal.name}
                  id={`suc-${sucursal.id}`}
                  arriba={indice > 0}
                  abajo={indice < sucursales.length - 1}
                  onMover={(paso) => moverSucursal(indice, paso)}
                />
              )}
            </li>
          );
        })}
      </ol>
      <button type="button" className="agregar" onClick={() => setAbierta({ sucursal: null })}>
        + Agregar sucursal
      </button>

      {abierta && (
        <Hoja titulo={abierta.sucursal ? abierta.sucursal.name : 'Sucursal nueva'} onCerrar={cerrar}>
          <SucursalForm
            sucursal={abierta.sucursal}
            onCancelar={cerrar}
            onGuardar={async (datos) => {
              const actual = abierta.sucursal;
              await (actual
                ? guardar('PUT', `/api/sucursales/${actual.id}`, datos, `${datos.name.trim()}: guardada`)
                : guardar('POST', '/api/sucursales', datos, `${datos.name.trim()}: agregada`));
              cerrar();
            }}
            onBorrar={
              abierta.sucursal && sucursales.length > 1
                ? async () => {
                    const actual = abierta.sucursal;
                    if (!actual) return;
                    borrar({
                      antes: estado,
                      quitar: (e) => ({ sucursales: e.sucursales.filter((s) => s.id !== actual.id) }),
                      metodo: 'DELETE',
                      ruta: `/api/sucursales/${actual.id}`,
                      listo: `${actual.name}: quitada`,
                    });
                    cerrar();
                  }
                : null
            }
          />
        </Hoja>
      )}
      <AvisoFlotante aviso={aviso} onCerrar={() => setAviso(null)} />
    </>
  );
}
