import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { mp4 } from '../../test/mp4-de-prueba.ts';
import { medirMp4 } from './mp4.ts';

describe('medirMp4', () => {
  it('lee un video de verdad', () => {
    const archivo = readFileSync(new URL('../../test/datos/video-chico.mp4', import.meta.url));
    expect(medirMp4(new Uint8Array(archivo))).toEqual({ ancho: 96, alto: 160, segundos: 1 });
  });

  it('lee las medidas y cuánto dura', () => {
    expect(medirMp4(mp4({ ancho: 1280, alto: 720, segundos: 12.5 }))).toEqual({
      ancho: 1280,
      alto: 720,
      segundos: 12.5,
    });
  });

  it('si el cel lo grabó de lado y lo marcó para girarse, da las medidas como se ve', () => {
    expect(medirMp4(mp4({ ancho: 1280, alto: 720, girado: true }))).toMatchObject({ ancho: 720, alto: 1280 });
  });

  it('con el principio basta: no necesita la imagen', () => {
    const completo = mp4({ relleno: 50_000 });
    expect(medirMp4(completo.subarray(0, 2000))).toMatchObject({ ancho: 720, alto: 1280 });
  });

  it.each([
    ['otro formato de video (HEVC)', mp4({ codec: 'hvc1' })],
    ['los datos al final', mp4({ datosAlFinal: true, relleno: 5000 }).subarray(0, 3000)],
    ['sin duración', mp4({ segundos: 0 })],
    ['sin medidas', mp4({ ancho: 0 })],
    ['cortado', mp4().subarray(0, 200)],
    ['vacío', new Uint8Array(0)],
    ['un PDF', new TextEncoder().encode('%PDF-1.7 no soy video, aunque diga ftyp y moov')],
    ['puros unos', new Uint8Array(500).fill(255)],
    ['puros ceros', new Uint8Array(500)],
  ])('rechaza %s', (_, bytes) => expect(medirMp4(bytes)).toBeNull());

  it('un archivo dañado en cualquier byte nunca truena', () => {
    const bueno = mp4({ relleno: 8 });
    for (let i = 0; i < bueno.length; i++) {
      for (const valor of [0, 1, 255]) {
        const malo = bueno.slice();
        malo[i] = valor;
        expect(() => medirMp4(malo)).not.toThrow();
      }
    }
  });
});
