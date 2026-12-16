/**
 * La pantalla "Eventos" del panel: la tabla de precios por cantidad de dogos con sus paquetes, las
 * listas de la sección, el texto de arriba, la foto de "Cada dogo incluye" y las preguntas de
 * /eventos. Cada cambio se guarda al momento y regresa todo ya guardado.
 */
import type { EventListKind } from '@gustito/shared';
import { useState } from 'react';
import type { EventosEditables, PaqueteEditable, PreguntaEditable } from '../../lib/eventos';
import { formatCantidad } from '@gustito/shared/money';
import { MAXIMO_CANTIDADES, MAXIMO_PAQUETES, MAXIMO_PREGUNTAS } from '../../lib/topes';
import { AvisoFlotante, useAviso } from '../comun/AvisoFlotante';
import { miniatura } from '../comun/ElegirFoto';
import { enfocarFlecha, Flechas } from '../comun/Flechas';
import { Hoja } from '../comun/Hoja';
import { useGuardado } from '../comun/useGuardado';
import { mover } from '../menu/estado';
import { CantidadForm } from './CantidadForm';
import { FotoForm } from './FotoForm';
import { IntroForm } from './IntroForm';
import { ListaForm } from './ListaForm';
import { PaqueteForm } from './PaqueteForm';
import { PreguntaForm } from './PreguntaForm';
import { TablaPrecios } from './TablaPrecios';
import { cantidadesDe, cuerpoTabla, LISTAS, sinCantidad, type PaqueteEnTabla } from './tabla';

type Abierta =
  | { tipo: 'cantidad'; cantidad: number | null }
  | { tipo: 'paquete'; indice: number | null }
  | { tipo: 'lista'; lista: EventListKind }
  | { tipo: 'intro' }
  | { tipo: 'foto' }
  | { tipo: 'pregunta'; indice: number | null }
  | null;

/** "Pan del día, salchicha… y chiles caribe toreados.", como sale en la página. */
const enFrase = new Intl.ListFormat('es', { type: 'conjunction' });

interface BloqueProps {
  titulo: string;
  onCambiar: () => void;
  children: React.ReactNode;
}

/** Una parte de la sección: su título, cómo se ve ahora y el botón para cambiarla. */
function Bloque({ titulo, onCambiar, children }: BloqueProps) {
  return (
    <div className="ev-bloque">
      <div className="ev-bloque__cabeza">
        <h3 className="ev-bloque__titulo">{titulo}</h3>
        <button type="button" className="boton boton--chico boton--claro" onClick={onCambiar}>
          Cambiar<span className="sr"> «{titulo}»</span>
        </button>
      </div>
      {children}
    </div>
  );
}

function Lista({ lista }: { lista: readonly string[] }) {
  return lista.length > 0 ? (
    <p className="ev-bloque__texto">{enFrase.format(lista)}.</p>
  ) : (
    <p className="ev-bloque__vacio">Vacía: no sale en tu página.</p>
  );
}

export default function Eventos({ inicial, sitio }: { inicial: EventosEditables; sitio: string }) {
  const [eventos, setEventos] = useState(inicial);
  const [abierta, setAbierta] = useState<Abierta>(null);
  const [aviso, setAviso] = useAviso();
  const { guardar, borrar } = useGuardado<EventosEditables>('/api/eventos', setEventos, setAviso);
  const { paquetes, listas, preguntas, fotos } = eventos;
  const cantidades = cantidadesDe(paquetes);
  const foto = fotos.find((f) => f.key === eventos.foto);
  const cerrar = () => setAbierta(null);
  const abrirLista = (lista: EventListKind) => () => setAbierta({ tipo: 'lista', lista });

  async function guardarTabla(tabla: PaqueteEnTabla[], listo: string) {
    await guardar('PUT', '/api/eventos/paquetes', cuerpoTabla(tabla), listo);
    cerrar();
  }

  async function guardarPreguntas(lista: PreguntaEditable[], listo: string) {
    await guardar('PUT', '/api/eventos/preguntas', lista, listo);
    cerrar();
  }

  /** Quitar de la tabla también se puede deshacer: `tabla` es la que se manda al acabarse el plazo. */
  function borrarDeTabla(
    tabla: PaqueteEnTabla[],
    quitar: (paquetes: readonly PaqueteEditable[]) => PaqueteEditable[],
    listo: string,
  ) {
    borrar({
      antes: eventos,
      quitar: (e) => ({ ...e, paquetes: quitar(e.paquetes) }),
      metodo: 'PUT',
      ruta: '/api/eventos/paquetes',
      cuerpo: cuerpoTabla(tabla),
      listo,
    });
    cerrar();
  }

  function moverPregunta(indice: number, paso: -1 | 1) {
    const lista = mover(preguntas, indice, paso);
    setEventos((e) => ({ ...e, preguntas: lista }));
    enfocarFlecha(`pregunta-${indice + paso}`, paso);
    void guardar('PUT', '/api/eventos/preguntas', lista, 'Orden guardado', true).catch(() => undefined);
  }

  return (
    <>
      <div className="car-arriba">
        <p className="car-arriba__ayuda">
          Lo que cambies aquí sale en la sección de eventos del inicio y en tu página de eventos.
        </p>
        <a
          className="boton boton--chico boton--claro"
          href={`${sitio}/eventos`}
          target="_blank"
          rel="noopener"
        >
          Ver mi página de eventos <span className="sr">(se abre en otra pestaña)</span>
        </a>
      </div>

      <nav className="saltos" aria-label="Ir a una parte">
        <a className="salto" href="#precios">
          Precios
        </a>
        <a className="salto" href="#incluye">
          Lo que incluye
        </a>
        <a className="salto" href="#texto">
          Texto y ocasiones
        </a>
        <a className="salto" href="#preguntas">
          Preguntas
        </a>
      </nav>

      <section className="cat" id="precios" aria-labelledby="precios-t">
        <h2 className="cat__titulo" id="precios-t">
          Paquetes y precios
        </h2>
        <p className="ev-ayuda">
          El cotizador de tu página usa esta tabla. Toca una cantidad para cambiar sus precios.
        </p>
        <TablaPrecios
          paquetes={paquetes}
          onCantidad={(cantidad) => setAbierta({ tipo: 'cantidad', cantidad })}
        />
        {cantidades.length < MAXIMO_CANTIDADES ? (
          <button
            type="button"
            className="agregar"
            onClick={() => setAbierta({ tipo: 'cantidad', cantidad: null })}
          >
            + Agregar cantidad
          </button>
        ) : (
          <p className="ev-nota">Ya tienes {MAXIMO_CANTIDADES} cantidades, el máximo.</p>
        )}

        <h3 className="ev-subtitulo">Paquetes</h3>
        <p className="ev-ayuda">Toca uno para cambiar su nombre, lo que incluye o su lugar.</p>
        <ul className="ev-filas">
          {paquetes.map((p, i) => (
            <li key={p.id} className="ev-fila">
              <button
                type="button"
                className="ev-fila__dato"
                onClick={() => setAbierta({ tipo: 'paquete', indice: i })}
              >
                <span className="ev-fila__nombre">{p.name}</span>
                <span className="ev-fila__detalle">{p.includes}</span>
              </button>
            </li>
          ))}
        </ul>
        {paquetes.length < MAXIMO_PAQUETES ? (
          <button
            type="button"
            className="agregar"
            onClick={() => setAbierta({ tipo: 'paquete', indice: null })}
          >
            + Nuevo paquete
          </button>
        ) : (
          <p className="ev-nota">Ya tienes {MAXIMO_PAQUETES} paquetes, el máximo.</p>
        )}
      </section>

      <section className="cat" id="incluye" aria-labelledby="incluye-t">
        <h2 className="cat__titulo" id="incluye-t">
          Lo que incluye
        </h2>
        <p className="ev-ayuda">El panel oscuro que sale debajo del cotizador.</p>
        <div className="ev-bloques">
          <Bloque titulo={LISTAS.included.titulo} onCambiar={abrirLista('included')}>
            <Lista lista={listas.included} />
          </Bloque>
          <Bloque titulo="Foto del panel" onCambiar={() => setAbierta({ tipo: 'foto' })}>
            {foto ? (
              <img
                className="ev-foto"
                src={miniatura(foto)}
                alt={foto.alt}
                width={120}
                height={120}
                loading="lazy"
                decoding="async"
              />
            ) : (
              <p className="ev-bloque__vacio">Sin foto: el panel queda solo con el texto.</p>
            )}
          </Bloque>
          <Bloque titulo={LISTAS.bar.titulo} onCambiar={abrirLista('bar')}>
            <Lista lista={listas.bar} />
          </Bloque>
          <Bloque titulo={LISTAS.extra_cost.titulo} onCambiar={abrirLista('extra_cost')}>
            <Lista lista={listas.extra_cost} />
          </Bloque>
        </div>
      </section>

      <section className="cat" id="texto" aria-labelledby="texto-t">
        <h2 className="cat__titulo" id="texto-t">
          Texto y ocasiones
        </h2>
        <p className="ev-ayuda">Lo de arriba de la sección, antes del cotizador.</p>
        <div className="ev-bloques">
          <Bloque titulo="Texto de arriba" onCambiar={() => setAbierta({ tipo: 'intro' })}>
            <p className="ev-bloque__texto">{eventos.intro}</p>
          </Bloque>
          <Bloque titulo={LISTAS.value.titulo} onCambiar={abrirLista('value')}>
            <Lista lista={listas.value} />
          </Bloque>
          <Bloque titulo={LISTAS.occasion.titulo} onCambiar={abrirLista('occasion')}>
            <Lista lista={listas.occasion} />
          </Bloque>
        </div>
      </section>

      <section className="cat" id="preguntas" aria-labelledby="preguntas-t">
        <h2 className="cat__titulo" id="preguntas-t">
          Preguntas
        </h2>
        {preguntas.length === 0 ? (
          <p className="cat__aviso">
            Todavía no hay preguntas, así que esa parte no sale en tu página de eventos. Pon las que más te
            hacen: el anticipo, hasta dónde llegan, con cuánto tiempo apartar.
          </p>
        ) : (
          <>
            <p className="ev-ayuda">Salen al final de tu página de eventos. Toca una para cambiarla.</p>
            <ul className="ev-filas">
              {preguntas.map((p, i) => (
                <li key={i} className="ev-fila">
                  <button
                    type="button"
                    className="ev-fila__dato"
                    onClick={() => setAbierta({ tipo: 'pregunta', indice: i })}
                  >
                    <span className="ev-fila__nombre">{p.question}</span>
                    <span className="ev-fila__detalle ev-fila__detalle--corto">{p.answer}</span>
                  </button>
                  {preguntas.length > 1 && (
                    <Flechas
                      nombre={p.question}
                      id={`pregunta-${i}`}
                      arriba={i > 0}
                      abajo={i < preguntas.length - 1}
                      onMover={(paso) => moverPregunta(i, paso)}
                    />
                  )}
                </li>
              ))}
            </ul>
          </>
        )}
        {preguntas.length < MAXIMO_PREGUNTAS ? (
          <button
            type="button"
            className="agregar"
            onClick={() => setAbierta({ tipo: 'pregunta', indice: null })}
          >
            + Nueva pregunta
          </button>
        ) : (
          <p className="ev-nota">Ya tienes {MAXIMO_PREGUNTAS} preguntas, el máximo.</p>
        )}
      </section>

      {abierta?.tipo === 'cantidad' && (
        <Hoja
          titulo={abierta.cantidad === null ? 'Nueva cantidad' : `${formatCantidad(abierta.cantidad)} dogos`}
          onCerrar={cerrar}
        >
          <CantidadForm
            paquetes={paquetes}
            cantidad={abierta.cantidad}
            onCancelar={cerrar}
            onGuardar={(tabla, n) =>
              guardarTabla(
                tabla,
                abierta.cantidad === null
                  ? `${formatCantidad(n)} dogos agregados`
                  : `Precios de ${formatCantidad(n)} dogos guardados`,
              )
            }
            onQuitar={async (tabla) => {
              const n = abierta.cantidad;
              if (n !== null)
                borrarDeTabla(tabla, (p) => sinCantidad(p, n), `${formatCantidad(n)} dogos quitados`);
            }}
          />
        </Hoja>
      )}

      {abierta?.tipo === 'paquete' && (
        <Hoja
          titulo={abierta.indice === null ? 'Nuevo paquete' : (paquetes[abierta.indice]?.name ?? 'Paquete')}
          onCerrar={cerrar}
        >
          <PaqueteForm
            paquetes={paquetes}
            indice={abierta.indice}
            onCancelar={cerrar}
            onGuardar={(tabla, nombre) =>
              guardarTabla(tabla, abierta.indice === null ? `«${nombre}» agregado` : `«${nombre}» guardado`)
            }
            onBorrar={async (tabla) => {
              const paquete = paquetes[abierta.indice ?? -1];
              if (paquete) {
                borrarDeTabla(
                  tabla,
                  (p) => p.filter((x) => x.id !== paquete.id),
                  `«${paquete.name}» borrado`,
                );
              }
            }}
          />
        </Hoja>
      )}

      {abierta?.tipo === 'lista' && (
        <Hoja titulo={LISTAS[abierta.lista].titulo} onCerrar={cerrar}>
          <ListaForm
            tipo={abierta.lista}
            lista={listas[abierta.lista]}
            onCancelar={cerrar}
            onGuardar={async (lista) => {
              await guardar(
                'PUT',
                `/api/eventos/listas/${abierta.lista}`,
                lista,
                `«${LISTAS[abierta.lista].titulo}» guardada`,
              );
              cerrar();
            }}
          />
        </Hoja>
      )}

      {abierta?.tipo === 'intro' && (
        <Hoja titulo="Texto de arriba" onCerrar={cerrar}>
          <IntroForm
            intro={eventos.intro}
            onCancelar={cerrar}
            onGuardar={async (texto) => {
              await guardar('PUT', '/api/eventos/texto', { eventsIntro: texto }, 'Texto guardado');
              cerrar();
            }}
          />
        </Hoja>
      )}

      {abierta?.tipo === 'foto' && (
        <Hoja titulo="Foto del panel" onCerrar={cerrar}>
          <FotoForm
            fotos={fotos}
            foto={eventos.foto}
            onCancelar={cerrar}
            onGuardar={async (key) => {
              await guardar('PUT', '/api/eventos/foto', { key }, key ? 'Foto guardada' : 'Foto quitada');
              cerrar();
            }}
          />
        </Hoja>
      )}

      {abierta?.tipo === 'pregunta' && (
        <Hoja titulo={abierta.indice === null ? 'Nueva pregunta' : 'Pregunta'} onCerrar={cerrar}>
          <PreguntaForm
            preguntas={preguntas}
            indice={abierta.indice}
            onCancelar={cerrar}
            onGuardar={(lista) =>
              guardarPreguntas(lista, abierta.indice === null ? 'Pregunta agregada' : 'Pregunta guardada')
            }
            onBorrar={async (lista) => {
              const indice = abierta.indice;
              if (indice === null) return;
              borrar({
                antes: eventos,
                quitar: (e) => ({ ...e, preguntas: e.preguntas.filter((_, i) => i !== indice) }),
                metodo: 'PUT',
                ruta: '/api/eventos/preguntas',
                cuerpo: lista,
                listo: 'Pregunta borrada',
              });
              cerrar();
            }}
          />
        </Hoja>
      )}

      <AvisoFlotante aviso={aviso} onCerrar={() => setAviso(null)} />
    </>
  );
}
