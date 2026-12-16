/**
 * Fotos: subir desde el cel, ver todas y editar o borrar cada una. Cada cambio devuelve la biblioteca
 * completa ya guardada (lib/fotos.ts), así la pantalla siempre queda igual que la base.
 */
import { useState, type CSSProperties } from 'react';
import { revisarArchivo } from '../../lib/comprimir';
import type { Biblioteca, UsoDeEspacio } from '../../lib/fotos';
import { pesoLegible } from '../../lib/peso';
import { AvisoFlotante, useAviso } from '../comun/AvisoFlotante';
import { useGuardado } from '../comun/useGuardado';
import { EditarFoto } from './EditarFoto';
import { SubirFoto } from './SubirFoto';
import { urlDeFoto } from './url';

/** La biblioteca sin esa foto, con su espacio ya libre: así se ve mientras se puede deshacer. */
function sinFoto(biblioteca: Biblioteca, id: number): Biblioteca {
  const foto = biblioteca.fotos.find((f) => f.id === id);
  if (!foto) return biblioteca;
  return {
    fotos: biblioteca.fotos.filter((f) => f.id !== id),
    uso: { ...biblioteca.uso, bytes: Math.max(0, biblioteca.uso.bytes - foto.bytes) },
  };
}

interface Lote {
  archivos: readonly File[];
  indice: number;
  credito: string;
  subidas: number;
}

export default function BibliotecaFotos({ inicial }: { inicial: Biblioteca }) {
  const [biblioteca, setBiblioteca] = useState(inicial);
  const [lote, setLote] = useState<Lote | null>(null);
  const [abierta, setAbierta] = useState<number | null>(null);
  const [aviso, setAviso] = useAviso();
  // Subir y editar llaman a la API desde su hoja; aquí solo se borra (con "Deshacer") y se aplica
  // lo que contestan sin lo que está por borrarse.
  const { borrar, alServidor, mandarPendiente } = useGuardado<Biblioteca>(
    '/api/fotos',
    setBiblioteca,
    setAviso,
  );

  const { fotos, uso } = biblioteca;
  const quedanHoy = Math.max(0, uso.topeDiario - uso.subidasHoy);
  const editando = fotos.find((foto) => foto.id === abierta);
  const actual = lote?.archivos[lote.indice];

  function escoger(entrada: HTMLInputElement) {
    mandarPendiente();
    const archivos = Array.from(entrada.files ?? []);
    entrada.value = ''; // para poder volver a escoger la misma
    const problemas = archivos.map(revisarArchivo).filter((p): p is string => p !== null);
    const buenas = archivos.filter((a) => revisarArchivo(a) === null);
    const caben = buenas.slice(0, quedanHoy);
    if (problemas.length > 0) setAviso({ tipo: 'error', texto: problemas.join(' ') });
    else if (caben.length < buenas.length)
      setAviso({ tipo: 'error', texto: `Hoy solo puedes subir ${quedanHoy} más.` });
    if (caben.length > 0) setLote({ archivos: caben, indice: 0, credito: '', subidas: 0 });
  }

  /** Pasa a la siguiente foto del lote, o cierra y dice cuántas se subieron. */
  function seguir(anterior: Lote, subida: boolean, credito = anterior.credito) {
    const subidas = anterior.subidas + (subida ? 1 : 0);
    if (anterior.indice + 1 < anterior.archivos.length) {
      setLote({ ...anterior, indice: anterior.indice + 1, credito, subidas });
      if (subida) setAviso({ tipo: 'ok', texto: 'Foto subida' });
      return;
    }
    setLote(null);
    if (subidas > 0)
      setAviso({ tipo: 'ok', texto: subidas === 1 ? 'Foto subida' : `${subidas} fotos subidas` });
  }

  return (
    <>
      <div className="fotos-arriba">
        <label className={`boton subir${quedanHoy === 0 ? ' subir--agotado' : ''}`}>
          <input
            type="file"
            accept="image/*"
            multiple
            className="sr"
            disabled={quedanHoy === 0 || lote !== null}
            onChange={(evento) => escoger(evento.currentTarget)}
          />
          <svg className="subir__mas" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M12 4v16M4 12h16" />
          </svg>
          Subir fotos
        </label>
        <Espacio uso={uso} quedanHoy={quedanHoy} />
      </div>

      <h2 className="fotos__titulo">
        Guardadas <span className="fotos__cuenta">{fotos.length}</span>
      </h2>
      <p className="fotos__nota">
        Toca una para cambiar lo que dice o borrarla. Las nuevas salen en la página cuando las escoges: para
        una pestaña, en <a href="/menu">Menú y precios</a>.
      </p>
      {fotos.length === 0 ? (
        <p className="cat__aviso">Todavía no hay fotos. Sube la primera con el botón de arriba.</p>
      ) : (
        <ul className="galeria">
          {fotos.map((foto) => (
            <li key={foto.id}>
              <button
                type="button"
                className="galeria__foto"
                onClick={() => {
                  mandarPendiente();
                  setAbierta(foto.id);
                }}
              >
                <img
                  src={urlDeFoto(foto, 360)}
                  alt=""
                  width={foto.width}
                  height={foto.height}
                  loading="lazy"
                  decoding="async"
                />
                <span className="sr">Editar: {foto.alt}</span>
                {foto.usos.length > 0 && <span className="galeria__uso">En la página</span>}
              </button>
            </li>
          ))}
        </ul>
      )}

      {lote && actual && (
        <SubirFoto
          key={lote.indice}
          archivo={actual}
          numero={lote.indice + 1}
          total={lote.archivos.length}
          credito={lote.credito}
          onSubida={(nueva, credito) => {
            alServidor(nueva);
            seguir(lote, true, credito);
          }}
          onSaltar={() => seguir(lote, false)}
          onCerrar={() => seguir({ ...lote, indice: lote.archivos.length - 1 }, false)}
        />
      )}

      {editando && (
        <EditarFoto
          key={editando.id}
          foto={editando}
          onListo={(nueva, texto) => {
            alServidor(nueva);
            setAbierta(null);
            setAviso({ tipo: 'ok', texto });
          }}
          onBorrar={() => {
            const id = editando.id;
            borrar({
              antes: biblioteca,
              quitar: (b) => sinFoto(b, id),
              metodo: 'DELETE',
              ruta: `/api/fotos/${id}`,
              listo: 'Foto borrada',
            });
            setAbierta(null);
          }}
          onCerrar={() => setAbierta(null)}
        />
      )}

      <AvisoFlotante aviso={aviso} onCerrar={() => setAviso(null)} />
    </>
  );
}

function Espacio({ uso, quedanHoy }: { uso: UsoDeEspacio; quedanHoy: number }) {
  const parte = Math.min(1, uso.bytes / uso.tope);
  return (
    <div className="espacio">
      <p className="espacio__texto">
        Usas <strong>{pesoLegible(uso.bytes)}</strong> de {pesoLegible(uso.tope)}
      </p>
      <div className="espacio__barra" aria-hidden="true">
        <span style={{ '--parte': Math.max(parte, 0.01) } as CSSProperties} />
      </div>
      <p className="espacio__nota">
        {quedanHoy === 0
          ? `Ya subiste ${uso.topeDiario} fotos hoy. Mañana puedes subir más.`
          : quedanHoy < 50
            ? `Hoy puedes subir ${quedanHoy} fotos más.`
            : 'El tope es para que el espacio siga siendo gratis.'}
      </p>
    </div>
  );
}
