/**
 * Agregar o cambiar una sucursal: datos, pin del mapa y horario. Se guarda todo junto con un botón.
 */
import type { Punto } from '@gustito/shared/maps-link';
import { useState, type SubmitEvent } from 'react';
import type { SucursalEditable } from '../../lib/sucursales';
import { ErrorDeApi } from '../comun/api';
import { Campo, Confirmar, MensajeGeneral } from '../comun/Campo';
import { Horario } from './Horario';
import { problemaDelDia, semanaEditable, turnosParaGuardar } from './semana';
import { PinDelMapa } from './PinDelMapa';

export interface DatosSucursal {
  name: string;
  address: string;
  reference: string;
  mapsQuery: string;
  lat: number | null;
  lng: number | null;
  hoursNote: string;
  isActive: boolean;
  hours: { weekday: number; opens: string; closes: string }[];
}

interface Props {
  sucursal: SucursalEditable | null;
  onGuardar: (datos: DatosSucursal) => Promise<unknown>;
  onBorrar: (() => Promise<unknown>) | null;
  onCancelar: () => void;
}

const sugerida = (direccion: string) =>
  !direccion.trim()
    ? ''
    : /hermosillo/i.test(direccion)
      ? direccion.trim()
      : `${direccion.trim()}, Hermosillo, Sonora`;

export function SucursalForm({ sucursal, onGuardar, onBorrar, onCancelar }: Props) {
  const [nombre, setNombre] = useState(sucursal?.name ?? '');
  const [direccion, setDireccion] = useState(sucursal?.address ?? '');
  const [referencia, setReferencia] = useState(sucursal?.reference ?? '');
  const [busqueda, setBusqueda] = useState(sucursal?.mapsQuery ?? '');
  const [pin, setPin] = useState<Punto | null>(
    sucursal?.lat != null && sucursal.lng != null ? { lat: sucursal.lat, lng: sucursal.lng } : null,
  );
  const [semana, setSemana] = useState(() => semanaEditable(sucursal?.hours ?? []));
  const [nota, setNota] = useState(sucursal?.hoursNote ?? '');
  const [activa, setActiva] = useState(sucursal?.isActive ?? true);
  const [errores, setErrores] = useState<Record<string, string>>({});
  const [general, setGeneral] = useState('');
  const [revisar, setRevisar] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const sinHorario = !semana.some((d) => d.abre);

  async function enviar(evento: SubmitEvent<HTMLFormElement>) {
    evento.preventDefault();
    const locales: Record<string, string> = {};
    if (!nombre.trim()) locales['name'] = 'Escribe el nombre';
    if (!direccion.trim()) locales['address'] = 'Escribe la dirección';
    const diaMalo = semana.find((d) => problemaDelDia(d));
    setErrores(locales);
    setGeneral('');
    setRevisar(true);
    const primero = Object.keys(locales)[0];
    if (primero || diaMalo) {
      const id = primero ? `suc-${primero}` : `dia-${diaMalo?.weekday}-abre`;
      document.getElementById(id)?.focus();
      return;
    }

    setGuardando(true);
    try {
      await onGuardar({
        name: nombre,
        address: direccion,
        reference: referencia,
        mapsQuery: busqueda,
        lat: pin?.lat ?? null,
        lng: pin?.lng ?? null,
        hoursNote: nota,
        isActive: activa,
        hours: turnosParaGuardar(semana),
      });
    } catch (error) {
      setGuardando(false);
      if (error instanceof ErrorDeApi && Object.keys(error.campos).length > 0)
        setErrores({ ...error.campos });
      else setGeneral(error instanceof Error ? error.message : 'No se pudo guardar.');
    }
  }

  return (
    <form className="formulario" onSubmit={enviar} noValidate>
      <MensajeGeneral texto={general} />
      <Campo
        id="suc-name"
        etiqueta="Nombre"
        ayuda="Como le dicen tus clientes, por ejemplo «San Javier»."
        error={errores['name']}
      >
        <input
          data-enfoque={sucursal ? undefined : ''}
          maxLength={60}
          autoComplete="off"
          value={nombre}
          onChange={(e) => setNombre(e.target.value)}
        />
      </Campo>
      <Campo id="suc-address" etiqueta="Dirección" error={errores['address']}>
        <input
          maxLength={160}
          autoComplete="off"
          value={direccion}
          onChange={(e) => setDireccion(e.target.value)}
        />
      </Campo>
      <Campo
        id="suc-reference"
        etiqueta="Cómo encontrarla (opcional)"
        ayuda="Por ejemplo: Afuera de Zapatería Berlín."
        error={errores['reference']}
      >
        <input
          maxLength={160}
          autoComplete="off"
          value={referencia}
          onChange={(e) => setReferencia(e.target.value)}
        />
      </Campo>

      <PinDelMapa
        pin={pin}
        busqueda={busqueda}
        busquedaSugerida={sugerida(direccion)}
        onPin={setPin}
        onBusqueda={setBusqueda}
        error={errores['lat'] ?? errores['mapsQuery']}
      />

      <Horario semana={semana} onCambiar={setSemana} revisar={revisar} error={errores['hours']} />
      {sinHorario && (
        <Campo
          id="suc-hoursNote"
          etiqueta="Sin horario, tu página dice"
          ayuda="Por ejemplo: Pregunta el horario por WhatsApp."
          error={errores['hoursNote']}
        >
          <input maxLength={120} autoComplete="off" value={nota} onChange={(e) => setNota(e.target.value)} />
        </Campo>
      )}

      <label className="casilla">
        <input type="checkbox" checked={activa} onChange={(e) => setActiva(e.target.checked)} />
        <span>
          <strong>Sale en la página</strong>
          <small>Quítale la palomita para esconderla un tiempo sin borrar sus datos.</small>
        </span>
      </label>

      <div className="formulario__acciones">
        <button type="submit" className="boton" disabled={guardando}>
          {guardando ? 'Guardando…' : 'Guardar'}
        </button>
        <button type="button" className="boton boton--claro" onClick={onCancelar}>
          Cancelar
        </button>
      </div>

      {onBorrar && sucursal && (
        <Confirmar
          texto="Quitar sucursal"
          pregunta={`¿Quitar «${sucursal.name}» con su horario y sus avisos? No se puede deshacer.`}
          confirmar="Sí, quitarla"
          onConfirmar={onBorrar}
          onError={setGeneral}
        />
      )}
    </form>
  );
}
