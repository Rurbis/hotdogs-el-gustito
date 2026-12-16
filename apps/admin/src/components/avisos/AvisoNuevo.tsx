/**
 * Poner un aviso en pocos toques: qué pasa, cuándo y (con varias sucursales) dónde. El texto se
 * propone solo y se ve tal como saldrá arriba de la página. Lo más común ("No abrimos", hoy, todas)
 * ya viene escogido: basta con tocar "Poner aviso".
 */
import { cuandoAviso } from '@gustito/shared/avisos';
import { formatTime } from '@gustito/shared/schedule';
import { useState, type SubmitEvent } from 'react';
import type { EfectoAviso, SucursalDeAviso } from '../../lib/avisos';
import { ErrorDeApi } from '../comun/api';
import { Campo, TextoLargo, MensajeGeneral } from '../comun/Campo';
import { aMinutos } from '../sucursales/semana';
import {
  efectoEnElEstado,
  fechaConDia,
  fechasDe,
  horasDeSiempre,
  mensajeSugerido,
  problemasDelAviso,
  sumarDias,
  type Cuando,
} from './textos';

export interface DatosAviso {
  locationId: number | null;
  effect: EfectoAviso;
  startsOn: string;
  endsOn: string;
  message: string;
  hours: { opens: string; closes: string } | null;
}

interface Props {
  hoy: string;
  sucursales: readonly SucursalDeAviso[];
  onPoner: (datos: DatosAviso) => Promise<unknown>;
}

const EFECTOS: { valor: EfectoAviso; titulo: string; ayuda: string }[] = [
  { valor: 'closed', titulo: 'No abrimos', ayuda: '«Abierto ahora» dice que ese día no abres.' },
  { valor: 'hours', titulo: 'Abrimos con otro horario', ayuda: 'Por ejemplo, hoy abrimos a las 8.' },
  { valor: 'none', titulo: 'Otro aviso', ayuda: 'Por ejemplo, dónde andan hoy. El horario no cambia.' },
];
const CUANDO: { valor: Cuando; texto: string }[] = [
  { valor: 'hoy', texto: 'Hoy' },
  { valor: 'manana', texto: 'Mañana' },
  { valor: 'otras', texto: 'Otros días' },
];
/** Dónde se pone el foco para cada campo que marca un problema. */
const FOCO: Record<string, string> = {
  hours: 'aviso-abre',
  startsOn: 'aviso-desde',
  endsOn: 'aviso-hasta',
  message: 'aviso-mensaje',
  locationId: 'aviso-donde-todas',
};

/** "Cierra a la 1 a.m. del día siguiente" cuando la hora de cierre es antes que la de abrir. */
function notaDeCierre(abre: string, cierra: string): string | null {
  const a = aMinutos(abre);
  const c = aMinutos(cierra);
  if (a === null || c === null || a === c) return null;
  if (c === 0) return 'Cierra a las 12 de la noche';
  if (c > a) return null;
  return `Cierra ${c < 120 ? 'a la' : 'a las'} ${formatTime(c)} del día siguiente`;
}

export function AvisoNuevo({ hoy, sucursales, onPoner }: Props) {
  const [efecto, setEfecto] = useState<EfectoAviso>('closed');
  const [cuando, setCuando] = useState<Cuando>('hoy');
  const [desde, setDesde] = useState(hoy);
  const [hasta, setHasta] = useState(hoy);
  const [locationId, setLocationId] = useState<number | null>(null);
  // Mientras no las toque, las horas y el texto se proponen solos y siguen a lo que escoja.
  const [horas, setHoras] = useState<{ abre: string; cierra: string } | null>(null);
  const [mensajeEscrito, setMensajeEscrito] = useState<string | null>(null);
  const [servidor, setServidor] = useState<Record<string, string>>({});
  const [general, setGeneral] = useState('');
  const [revisar, setRevisar] = useState(false);
  const [guardando, setGuardando] = useState(false);

  const { startsOn, endsOn } = fechasDe({ cuando, desde, hasta }, hoy);
  const { abre, cierra } = horas ?? horasDeSiempre(sucursales, locationId, startsOn || hoy);
  const mensaje = mensajeEscrito ?? mensajeSugerido(efecto, abre, cierra);
  const enCurso = { efecto, cuando, desde, hasta, locationId, abre, cierra, mensaje };
  const errores = { ...servidor, ...(revisar ? problemasDelAviso(enCurso, hoy) : {}) };
  const fechasBien = Boolean(startsOn && endsOn && endsOn >= startsOn);
  const etiqueta = fechasBien ? cuandoAviso(startsOn, endsOn, hoy) : '';
  const sucursal = sucursales.find((s) => s.id === locationId)?.name;
  const nota = efecto === 'hours' ? notaDeCierre(abre, cierra) : null;

  /** Cualquier cambio borra lo que dijo el servidor sobre el aviso anterior. */
  const cambiar = (accion: () => void) => {
    accion();
    setServidor({});
    setGeneral('');
  };

  function reiniciar() {
    setEfecto('closed');
    setCuando('hoy');
    setDesde(hoy);
    setHasta(hoy);
    setLocationId(null);
    setHoras(null);
    setMensajeEscrito(null);
    setServidor({});
    setRevisar(false);
  }

  async function enviar(evento: SubmitEvent<HTMLFormElement>) {
    evento.preventDefault();
    setRevisar(true);
    setServidor({});
    setGeneral('');
    const problemas = problemasDelAviso(enCurso, hoy);
    const primero = Object.keys(problemas)[0];
    if (primero) {
      document.getElementById(FOCO[primero] ?? 'aviso-mensaje')?.focus();
      return;
    }
    setGuardando(true);
    try {
      await onPoner({
        locationId,
        effect: efecto,
        startsOn,
        endsOn,
        message: mensaje.trim(),
        hours: efecto === 'hours' ? { opens: abre, closes: cierra } : null,
      });
      reiniciar();
    } catch (error) {
      if (error instanceof ErrorDeApi && Object.keys(error.campos).length > 0) {
        setServidor({ ...error.campos });
        const campo = Object.keys(error.campos)[0] ?? '';
        document.getElementById(FOCO[campo] ?? 'aviso-mensaje')?.focus();
      } else {
        setGeneral(error instanceof Error ? error.message : 'No se pudo poner el aviso.');
      }
    } finally {
      setGuardando(false);
    }
  }

  return (
    <form className="formulario aviso-nuevo" onSubmit={enviar} noValidate>
      <MensajeGeneral texto={general} />

      <fieldset className="opciones-aviso">
        <legend className="opciones-aviso__titulo">¿Qué pasa?</legend>
        <div className="efectos">
          {EFECTOS.map((e) => (
            <label key={e.valor} className="efecto">
              <input
                type="radio"
                name="efecto"
                className="sr"
                checked={efecto === e.valor}
                onChange={() => cambiar(() => setEfecto(e.valor))}
              />
              <span className="efecto__titulo">{e.titulo}</span>
              <span className="efecto__ayuda">{e.ayuda}</span>
            </label>
          ))}
        </div>
      </fieldset>

      {efecto === 'hours' && (
        <fieldset className="opciones-aviso">
          <legend className="opciones-aviso__titulo">¿A qué hora?</legend>
          <div className="horas-aviso">
            {(['abre', 'cierra'] as const).map((cual) => (
              <label key={cual} className="hora-aviso">
                <span className="campo__etiqueta">{cual === 'abre' ? 'Abre' : 'Cierra'}</span>
                <input
                  id={`aviso-${cual}`}
                  type="time"
                  className="campo__control"
                  aria-invalid={errores['hours'] ? true : undefined}
                  aria-describedby={
                    errores['hours'] ? 'aviso-horas-error' : nota ? 'aviso-horas-nota' : undefined
                  }
                  value={cual === 'abre' ? abre : cierra}
                  onChange={(ev) =>
                    cambiar(() =>
                      setHoras(
                        cual === 'abre'
                          ? { abre: ev.target.value, cierra }
                          : { abre, cierra: ev.target.value },
                      ),
                    )
                  }
                />
              </label>
            ))}
          </div>
          {errores['hours'] ? (
            <p id="aviso-horas-error" className="campo__error">
              {errores['hours']}
            </p>
          ) : (
            nota && (
              <p id="aviso-horas-nota" className="campo__ayuda">
                {nota}
              </p>
            )
          )}
        </fieldset>
      )}

      <fieldset className="opciones-aviso">
        <legend className="opciones-aviso__titulo">¿Cuándo?</legend>
        <div className="segmento segmento--lleno">
          {CUANDO.map((c) => (
            <label key={c.valor} className="segmento__opcion">
              <input
                type="radio"
                name="cuando"
                className="sr"
                checked={cuando === c.valor}
                onChange={() => cambiar(() => setCuando(c.valor))}
              />
              {c.texto}
            </label>
          ))}
        </div>
        {cuando === 'otras' && (
          <div className="fechas-aviso">
            <Campo id="aviso-desde" etiqueta="Desde" error={errores['startsOn']}>
              <input
                type="date"
                min={hoy}
                value={desde}
                onChange={(ev) =>
                  cambiar(() => {
                    const nuevo = ev.target.value;
                    setDesde(nuevo);
                    // El fin se mueve solo para no quedar antes del inicio.
                    if (nuevo && (!hasta || hasta < nuevo)) setHasta(nuevo);
                  })
                }
              />
            </Campo>
            <Campo id="aviso-hasta" etiqueta="Hasta" error={errores['endsOn']}>
              <input
                type="date"
                min={desde || hoy}
                max={sumarDias(hoy, 366)}
                value={hasta}
                onChange={(ev) => cambiar(() => setHasta(ev.target.value))}
              />
            </Campo>
          </div>
        )}
      </fieldset>

      {sucursales.length > 1 && (
        <fieldset className="opciones-aviso">
          <legend className="opciones-aviso__titulo">¿En qué sucursal?</legend>
          <div className="chips">
            {[{ id: null, name: 'Todas' }, ...sucursales].map((s) => (
              <label key={s.id ?? 'todas'} className="chip">
                <input
                  type="radio"
                  name="donde"
                  id={s.id === null ? 'aviso-donde-todas' : undefined}
                  className="sr"
                  checked={locationId === s.id}
                  onChange={() => cambiar(() => setLocationId(s.id))}
                />
                {s.name}
              </label>
            ))}
          </div>
          {errores['locationId'] && <p className="campo__error">{errores['locationId']}</p>}
        </fieldset>
      )}

      <Campo
        id="aviso-mensaje"
        etiqueta="Lo que dice el aviso"
        ayuda="Arriba ya sale «Hoy» o la fecha: no hace falta escribirla."
        error={errores['message']}
      >
        <TextoLargo
          maxLength={140}
          autoComplete="off"
          placeholder={efecto === 'none' ? 'Por ejemplo: Estamos en la plaza, frente al kiosco…' : undefined}
          value={mensaje}
          onChange={(ev) => cambiar(() => setMensajeEscrito(ev.target.value))}
        />
      </Campo>

      <div className="vista-aviso">
        <p className="vista-aviso__titulo">Así sale hasta arriba de tu página</p>
        <p className="franja-aviso">
          <span className="franja-aviso__cuando">
            {etiqueta || '…'}
            {sucursal && sucursales.length > 1 ? ` · ${sucursal}` : ''}
          </span>{' '}
          <span className="franja-aviso__texto">{mensaje.trim() || '…'}</span>
        </p>
        <p className="vista-aviso__nota">
          {efectoEnElEstado(efecto, startsOn === endsOn)}
          {fechasBien && ` Se quita solo al terminar el ${fechaConDia(endsOn)}.`}
        </p>
      </div>

      <div className="formulario__acciones">
        <button type="submit" className="boton" disabled={guardando}>
          {guardando ? 'Poniendo el aviso…' : 'Poner aviso'}
        </button>
      </div>
    </form>
  );
}
