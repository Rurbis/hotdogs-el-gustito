/**
 * Nombre, lema, los textos de la página, WhatsApp y redes. Se guardan juntos con un botón: son datos que
 * se cambian pocas veces y se revisan antes de que salgan en la página.
 */
import { normalizePhone } from '@gustito/shared/whatsapp';
import { useState, type SubmitEvent } from 'react';
import type { DatosNegocio, NegocioEditable } from '../../lib/negocio';
import { ErrorDeApi, pedir } from '../comun/api';
import { Campo, MensajeGeneral, TextoLargo } from '../comun/Campo';

interface Props {
  inicial: DatosNegocio;
  onGuardado: (negocio: NegocioEditable) => void;
}

type Clave = keyof DatosNegocio;

/** Lo que se puede revisar sin preguntarle al servidor. */
function revisar(datos: DatosNegocio): Partial<Record<Clave, string>> {
  const errores: Partial<Record<Clave, string>> = {};
  if (!datos.name.trim()) errores.name = 'Escribe el nombre';
  if (!datos.tagline.trim()) errores.tagline = 'Escribe el lema';
  if (!datos.heroText.trim()) errores.heroText = 'Escribe la frase';
  if (!datos.menuNote.trim()) errores.menuNote = 'Escribe la nota';
  if (!datos.deliveryText.trim()) errores.deliveryText = 'Escribe cómo es tu servicio a domicilio';
  if (!/^52\d{10}$/.test(normalizePhone(datos.whatsapp)))
    errores.whatsapp = 'El WhatsApp debe tener 10 dígitos';
  return errores;
}

export function DatosForm({ inicial, onGuardado }: Props) {
  const [datos, setDatos] = useState(inicial);
  const [errores, setErrores] = useState<Partial<Record<Clave, string>>>({});
  const [general, setGeneral] = useState('');
  const [guardando, setGuardando] = useState(false);
  const cambio = (Object.keys(datos) as Clave[]).some((clave) => datos[clave] !== inicial[clave]);

  const poner = (clave: Clave) => (evento: { target: { value: string } }) =>
    setDatos((d) => ({ ...d, [clave]: evento.target.value }));

  async function enviar(evento: SubmitEvent<HTMLFormElement>) {
    evento.preventDefault();
    const locales = revisar(datos);
    setErrores(locales);
    setGeneral('');
    const primero = Object.keys(locales)[0];
    if (primero) {
      document.getElementById(`dato-${primero}`)?.focus();
      return;
    }

    setGuardando(true);
    try {
      const guardado = await pedir<NegocioEditable>('PUT', '/api/negocio', datos);
      setDatos(guardado.datos);
      onGuardado(guardado);
    } catch (error) {
      if (error instanceof ErrorDeApi && Object.keys(error.campos).length > 0) {
        setErrores({ ...error.campos });
        document.getElementById(`dato-${Object.keys(error.campos)[0] ?? ''}`)?.focus();
      } else {
        setGeneral(error instanceof Error ? error.message : 'No se pudieron guardar los datos.');
      }
    } finally {
      setGuardando(false);
    }
  }

  return (
    <form className="formulario" onSubmit={enviar} noValidate>
      <MensajeGeneral texto={general} />
      <Campo id="dato-name" etiqueta="Nombre del negocio" error={errores.name}>
        <input autoComplete="organization" maxLength={60} value={datos.name} onChange={poner('name')} />
      </Campo>
      <Campo
        id="dato-tagline"
        etiqueta="Lema"
        ayuda="Sale en letras grandes arriba de tu página. La última palabra va más grande."
        error={errores.tagline}
      >
        <input autoComplete="off" maxLength={32} value={datos.tagline} onChange={poner('tagline')} />
      </Campo>
      <Campo
        id="dato-heroText"
        etiqueta="Frase de arriba"
        ayuda="Va debajo del lema: qué vendes y dónde."
        error={errores.heroText}
      >
        <TextoLargo maxLength={160} value={datos.heroText} onChange={poner('heroText')} />
      </Campo>
      <Campo
        id="dato-menuNote"
        etiqueta="Nota del menú"
        ayuda="Sale al final de tu menú, debajo de los precios."
        error={errores.menuNote}
      >
        <TextoLargo maxLength={160} value={datos.menuNote} onChange={poner('menuNote')} />
      </Campo>
      <Campo
        id="dato-deliveryText"
        etiqueta="Servicio a domicilio"
        ayuda="Hasta dónde llevas y cómo te piden. Sale arriba de tu WhatsApp."
        error={errores.deliveryText}
      >
        <TextoLargo maxLength={200} value={datos.deliveryText} onChange={poner('deliveryText')} />
      </Campo>
      <Campo
        id="dato-whatsapp"
        etiqueta="WhatsApp"
        ayuda="10 dígitos, como 662 173 1333. Ahí te llegan los pedidos."
        error={errores.whatsapp}
      >
        <input
          type="tel"
          inputMode="tel"
          autoComplete="off"
          value={datos.whatsapp}
          onChange={poner('whatsapp')}
        />
      </Campo>
      <Campo
        id="dato-instagram"
        etiqueta="Instagram"
        ayuda="Tu usuario, o pega el enlace de tu perfil. Vacío no sale en la página."
        error={errores.instagram}
      >
        <input
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          value={datos.instagram}
          onChange={poner('instagram')}
        />
      </Campo>
      <Campo id="dato-tiktok" etiqueta="TikTok" ayuda="Igual que Instagram." error={errores.tiktok}>
        <input
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          value={datos.tiktok}
          onChange={poner('tiktok')}
        />
      </Campo>
      <Campo
        id="dato-facebook"
        etiqueta="Facebook"
        ayuda="Pega el enlace de tu página de Facebook."
        error={errores.facebook}
      >
        <input
          type="url"
          inputMode="url"
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          value={datos.facebook}
          onChange={poner('facebook')}
        />
      </Campo>
      <div className="formulario__acciones">
        <button type="submit" className="boton" disabled={guardando || !cambio}>
          {guardando ? 'Guardando…' : cambio ? 'Guardar datos' : 'Sin cambios'}
        </button>
      </div>
    </form>
  );
}
