/**
 * La semana de una sucursal: cada día abierto o de descanso, con su hora de abrir y de cerrar.
 * Si cierra después de medianoche se dice de una vez ("Cierra a la 1 a.m. del sábado").
 */
import { DIAS, copiarHoras, notaDeCierre, problemaDelDia, type DiaEditable } from './semana';

interface Props {
  semana: readonly DiaEditable[];
  onCambiar: (semana: DiaEditable[]) => void;
  /** Mostrar los problemas de cada día (después de intentar guardar). */
  revisar: boolean;
  /** El error del servidor para el horario completo. */
  error?: string | undefined;
}

export function Horario({ semana, onCambiar, revisar, error }: Props) {
  const cambiar = (weekday: number, cambio: Partial<DiaEditable>) =>
    onCambiar(semana.map((d) => (d.weekday === weekday ? { ...d, ...cambio } : d)));
  const abiertos = semana.filter((d) => d.abre);
  const primero = abiertos[0];
  const distintos = abiertos.some((d) => d.opens !== primero?.opens || d.closes !== primero?.closes);
  const nombreDe = (weekday: number) => DIAS.find((d) => d.weekday === weekday)?.nombre ?? '';

  return (
    <fieldset className="grupo horario">
      <legend className="grupo__titulo">Horario</legend>
      <p className="campo__ayuda">
        Marca los días que abres. Si cierras después de medianoche, pon la hora tal cual.
      </p>
      <ul className="dias">
        {semana.map((dia) => {
          const nombre = nombreDe(dia.weekday);
          const id = `dia-${dia.weekday}`;
          const problema = revisar ? problemaDelDia(dia) : null;
          const nota = notaDeCierre(dia);
          const descritoPor =
            [problema && `${id}-error`, nota && `${id}-nota`].filter(Boolean).join(' ') || undefined;
          return (
            <li
              key={dia.weekday}
              className={`dia${dia.abre ? '' : ' dia--descansa'}${problema ? ' dia--error' : ''}`}
            >
              <label className="dia__nombre">
                <input
                  type="checkbox"
                  checked={dia.abre}
                  onChange={(e) => cambiar(dia.weekday, { abre: e.target.checked })}
                />
                {nombre}
              </label>
              {dia.abre ? (
                <div className="dia__horas" role="group" aria-label={`Horas del ${nombre.toLowerCase()}`}>
                  <input
                    id={`${id}-abre`}
                    type="time"
                    aria-label={`${nombre}: abre`}
                    aria-invalid={problema ? true : undefined}
                    aria-describedby={descritoPor}
                    value={dia.opens}
                    onChange={(e) => cambiar(dia.weekday, { opens: e.target.value })}
                  />
                  <span aria-hidden="true">a</span>
                  <input
                    id={`${id}-cierra`}
                    type="time"
                    aria-label={`${nombre}: cierra`}
                    aria-invalid={problema ? true : undefined}
                    aria-describedby={descritoPor}
                    value={dia.closes}
                    onChange={(e) => cambiar(dia.weekday, { closes: e.target.value })}
                  />
                </div>
              ) : (
                <span className="dia__descansa">Descansa</span>
              )}
              {nota && !problema && (
                <p id={`${id}-nota`} className="dia__nota">
                  {nota}
                </p>
              )}
              {problema && (
                <p id={`${id}-error`} className="campo__error dia__nota">
                  {problema}
                </p>
              )}
            </li>
          );
        })}
      </ul>
      {primero && distintos && (
        <button
          type="button"
          className="enlace"
          onClick={() => onCambiar(copiarHoras(semana, primero.weekday))}
        >
          Poner el horario del {nombreDe(primero.weekday).toLowerCase()} en todos los días abiertos
        </button>
      )}
      {error && <p className="campo__error">{error}</p>}
    </fieldset>
  );
}
