import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import { medirImagen } from './imagen.ts';

// Fotos de verdad hechas con sharp, en cada variante que un navegador puede mandar.
const lienzo = (ancho: number, alto: number, alfa = false) =>
  sharp({
    create: {
      width: ancho,
      height: alto,
      channels: alfa ? 4 : 3,
      background: alfa ? { r: 248, g: 143, b: 33, alpha: 0.5 } : { r: 248, g: 143, b: 33 },
    },
  });
const bytes = async (foto: ReturnType<typeof sharp>) => new Uint8Array(await foto.toBuffer());

describe('medirImagen', () => {
  it('lee WebP con pérdida, sin pérdida y con transparencia', async () => {
    expect(medirImagen(await bytes(lienzo(1080, 1350).webp({ quality: 80 })))).toEqual({
      tipo: 'image/webp',
      ancho: 1080,
      alto: 1350,
    });
    expect(medirImagen(await bytes(lienzo(721, 403).webp({ lossless: true })))).toEqual({
      tipo: 'image/webp',
      ancho: 721,
      alto: 403,
    });
    expect(medirImagen(await bytes(lienzo(540, 675, true).webp({ quality: 80 })))).toEqual({
      tipo: 'image/webp',
      ancho: 540,
      alto: 675,
    });
  });

  it('lee JPEG normal y progresivo, aunque traiga metadatos antes', async () => {
    expect(medirImagen(await bytes(lienzo(1080, 810).jpeg({ quality: 80 })))).toEqual({
      tipo: 'image/jpeg',
      ancho: 1080,
      alto: 810,
    });
    const progresivo = lienzo(360, 450)
      .withMetadata({ exif: { IFD0: { Copyright: 'byFelixJR' } } })
      .jpeg({ progressive: true });
    expect(medirImagen(await bytes(progresivo))).toEqual({ tipo: 'image/jpeg', ancho: 360, alto: 450 });
  });

  it('lee PNG', async () => {
    expect(medirImagen(await bytes(lienzo(300, 200, true).png()))).toEqual({
      tipo: 'image/png',
      ancho: 300,
      alto: 200,
    });
  });

  it('no acepta lo que no es foto, ni una foto cortada', async () => {
    const texto = new TextEncoder();
    expect(medirImagen(texto.encode('%PDF-1.7\n%âãÏÓ\n1 0 obj'))).toBeNull();
    expect(medirImagen(texto.encode('<svg xmlns="http://www.w3.org/2000/svg"/>'))).toBeNull();
    expect(medirImagen(texto.encode('GIF89a\x01\x00\x01\x00'))).toBeNull();
    expect(medirImagen(new Uint8Array())).toBeNull();

    const jpeg = await bytes(lienzo(200, 100).jpeg());
    expect(medirImagen(jpeg.subarray(0, 20))).toBeNull();
    const webp = await bytes(lienzo(200, 100).webp());
    expect(medirImagen(webp.subarray(0, 16))).toBeNull();
  });
});
