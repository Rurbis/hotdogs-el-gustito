/**
 * Logo y datos del negocio: nombre, lema, WhatsApp y redes (settings `business`), los textos de la
 * página (`texts`: la frase de arriba, la nota del menú y el servicio a domicilio; el de eventos va
 * en su pantalla), y el logo con sus íconos para la pestaña, el iPhone y Android.
 *
 * Cada cambio toca solo sus campos con json_set, para que guardar los datos y cambiar el logo al
 * mismo tiempo no se pisen.
 */
import {
  ANCHO_COMPARTIR,
  ICON_SIZES,
  TAMANOS_DEL_LOGO,
  TARJETA,
  businessSettingsSchema,
  displayPhone,
  textsSettingsSchema,
  variantKey,
  type BusinessSettings,
  type TextsSettings,
} from '@gustito/shared';
import { z } from 'zod';
import type { BaseD1 } from './d1.ts';
import { Rechazo } from './errores.ts';
import { claveNueva, contarSubida, leerArchivo, revisarTopeDiario, type CubetaR2 } from './fotos.ts';
import { medirImagen } from './imagen.ts';

/** Lado del logo que prepara el navegador (cuadrado). Menos de 256 se vería borroso en el ícono de 512. */
export const LOGO_MINIMO = 256;
export const LOGO_MAXIMO = 1024;

/** Lo que se edita en la pantalla, ya listo para los campos (los vacíos como ''). */
export interface DatosNegocio {
  readonly name: string;
  readonly tagline: string;
  readonly heroText: string;
  /** La nota al final del menú. */
  readonly menuNote: string;
  /** Lo que dice la parte "Servicio a domicilio". */
  readonly deliveryText: string;
  /** Como se dicta: "662 173 1333". */
  readonly whatsapp: string;
  readonly instagram: string;
  readonly tiktok: string;
  readonly facebook: string;
}

export interface NegocioEditable {
  readonly datos: DatosNegocio;
  readonly logoKey: string;
}

/** Acepta "@usuario", "usuario" o el enlace del perfil, y deja solo el usuario. Vacío es null. */
const usuarioDe = (perfil: RegExp) => (valor: unknown) => {
  if (typeof valor !== 'string') return valor;
  const limpio = valor.trim();
  const usuario = (perfil.exec(limpio)?.[1] ?? limpio).replace(/^@/, '');
  return usuario === '' ? null : usuario;
};
/** Vacío es null; "facebook.com/…" pegado sin https se completa. Lo que trae otro esquema (`javascript:`) se queda y se rechaza. */
const enlace = (valor: unknown) => {
  if (typeof valor !== 'string') return valor;
  const limpio = valor.trim();
  if (limpio === '') return null;
  return /^[a-z][a-z0-9+.-]*:/i.test(limpio) ? limpio : `https://${limpio}`;
};

const datosSchema = z.object({
  name: businessSettingsSchema.shape.name,
  tagline: businessSettingsSchema.shape.tagline,
  heroText: textsSettingsSchema.shape.heroText,
  menuNote: textsSettingsSchema.shape.menuNote,
  deliveryText: textsSettingsSchema.shape.deliveryText,
  whatsapp: businessSettingsSchema.shape.whatsapp,
  instagram: z.preprocess(
    usuarioDe(/^(?:https?:\/\/)?(?:www\.)?instagram\.com\/@?([^/?#]+)/i),
    businessSettingsSchema.shape.instagram,
  ),
  tiktok: z.preprocess(
    usuarioDe(/^(?:https?:\/\/)?(?:www\.)?tiktok\.com\/@?([^/?#]+)/i),
    businessSettingsSchema.shape.tiktok,
  ),
  facebook: z.preprocess(enlace, businessSettingsSchema.shape.facebook),
});

async function leerAjustes(db: BaseD1): Promise<{ negocio: BusinessSettings; textos: TextsSettings }> {
  const { results } = await db
    .prepare("SELECT key, value FROM settings WHERE key IN ('business', 'texts')")
    .all<{ key: string; value: string }>();
  const crudo = new Map(results.map((fila) => [fila.key, fila.value]));
  const negocio = businessSettingsSchema.safeParse(JSON.parse(crudo.get('business') ?? 'null'));
  const textos = textsSettingsSchema.safeParse(JSON.parse(crudo.get('texts') ?? 'null'));
  if (!negocio.success || !textos.success) throw new Error('Faltan los datos del negocio en settings');
  return { negocio: negocio.data, textos: textos.data };
}

export async function leerNegocio(db: BaseD1): Promise<NegocioEditable> {
  const { negocio, textos } = await leerAjustes(db);
  return {
    datos: {
      name: negocio.name,
      tagline: negocio.tagline,
      heroText: textos.heroText,
      menuNote: textos.menuNote,
      deliveryText: textos.deliveryText,
      whatsapp: displayPhone(negocio.whatsapp),
      instagram: negocio.instagram ?? '',
      tiktok: negocio.tiktok ?? '',
      facebook: negocio.facebook ?? '',
    },
    logoKey: negocio.logoKey,
  };
}

/** Guarda nombre, lema, textos de la página, WhatsApp y redes. El logo no se toca. */
export async function guardarDatos(db: BaseD1, entrada: unknown): Promise<NegocioEditable> {
  const datos = datosSchema.parse(entrada);
  await leerAjustes(db); // que existan antes de escribir
  await db.batch([
    db
      .prepare(
        `UPDATE settings SET value = json_set(value, '$.name', ?, '$.tagline', ?, '$.whatsapp', ?,
           '$.instagram', ?, '$.tiktok', ?, '$.facebook', ?) WHERE key = 'business'`,
      )
      .bind(datos.name, datos.tagline, datos.whatsapp, datos.instagram, datos.tiktok, datos.facebook),
    db
      .prepare(
        `UPDATE settings SET value = json_set(value, '$.heroText', ?, '$.menuNote', ?, '$.deliveryText', ?)
         WHERE key = 'texts'`,
      )
      .bind(datos.heroText, datos.menuNote, datos.deliveryText),
  ]);
  return leerNegocio(db);
}

const noEsLogo = () =>
  new Rechazo(415, {
    error: 'no-es-logo',
    mensaje: 'Ese archivo no es un logo. Sube el logo en PNG, SVG o WebP.',
  });
const sinPreparar = () =>
  new Rechazo(400, {
    error: 'logo-incompleto',
    mensaje: 'El logo llegó incompleto. Recarga la página e intenta otra vez.',
  });

/**
 * Cambia el logo. Llega del panel como formulario: `logo` (cuadrado, WebP o PNG, de 256 a 1024 px)
 * los íconos `32`, `180` y `512` en PNG y la imagen para compartir `1200` en JPG, todo hecho en el navegador. El logo anterior se borra
 * de R2 si lo subió el panel; el del seed se queda.
 */
export async function subirLogo(
  db: BaseD1,
  cubeta: CubetaR2,
  formulario: FormData,
  hoy: string,
): Promise<NegocioEditable> {
  const logo = await leerArchivo(formulario, 'logo');
  const medidas = logo && medirImagen(logo);
  if (!logo || !medidas || medidas.tipo === 'image/jpeg') throw noEsLogo();
  if (medidas.ancho !== medidas.alto || medidas.ancho < LOGO_MINIMO || medidas.ancho > LOGO_MAXIMO) {
    throw sinPreparar();
  }

  const archivos = [{ sufijo: null as number | null, bytes: logo, tipo: medidas.tipo as string }];
  for (const lado of ICON_SIZES) {
    const bytes = await leerArchivo(formulario, String(lado));
    const icono = bytes && medirImagen(bytes);
    if (!bytes || icono?.tipo !== 'image/png' || icono.ancho !== lado || icono.alto !== lado) {
      throw sinPreparar();
    }
    archivos.push({ sufijo: lado, bytes, tipo: 'image/png' });
  }
  const tarjeta = await leerArchivo(formulario, String(ANCHO_COMPARTIR));
  const medidaTarjeta = tarjeta && medirImagen(tarjeta);
  if (
    !tarjeta ||
    medidaTarjeta?.tipo !== 'image/jpeg' ||
    medidaTarjeta.ancho !== TARJETA.ancho ||
    medidaTarjeta.alto !== TARJETA.alto
  ) {
    throw sinPreparar();
  }
  archivos.push({ sufijo: ANCHO_COMPARTIR, bytes: tarjeta, tipo: 'image/jpeg' });

  await revisarTopeDiario(db, hoy);
  const { negocio } = await leerAjustes(db);
  const key = claveNueva(hoy, 'logos');
  const claves = archivos.map((a) => (a.sufijo === null ? key : variantKey(key, a.sufijo)));
  try {
    await Promise.all(
      archivos.map((a, i) =>
        cubeta.put(claves[i] ?? key, a.bytes, { httpMetadata: { contentType: a.tipo } }),
      ),
    );
    await db.batch([
      db
        .prepare("UPDATE settings SET value = json_set(value, '$.logoKey', ?) WHERE key = 'business'")
        .bind(key),
      contarSubida(db, hoy),
    ]);
  } catch (error) {
    await cubeta.delete(claves).catch((e: unknown) => console.error('No se pudo limpiar el logo nuevo', e));
    throw error;
  }

  const anterior = negocio.logoKey;
  if (anterior.startsWith('logos/')) {
    await cubeta
      .delete([anterior, ...TAMANOS_DEL_LOGO.map((lado) => variantKey(anterior, lado))])
      .catch((e: unknown) => console.error('No se pudo borrar el logo anterior', e));
  }
  return leerNegocio(db);
}
