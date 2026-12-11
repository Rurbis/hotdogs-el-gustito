import { describe, expect, it } from 'vitest';
import { CALIDADES, ajustarCalidad, medidaGrande, revisarArchivo, tamanosChicos } from './comprimir.ts';
import { pesoLegible } from './peso.ts';

describe('medidaGrande', () => {
  it('mete la foto del cel en 1080 × 1350 sin deformarla', () => {
    expect(medidaGrande(4032, 3024)).toEqual({ ancho: 1080, alto: 810 }); // iPhone acostado
    expect(medidaGrande(3024, 4032)).toEqual({ ancho: 1012, alto: 1350 }); // iPhone parado
    expect(medidaGrande(6000, 4000)).toEqual({ ancho: 1080, alto: 720 }); // cámara del fotógrafo
    expect(medidaGrande(1080, 2400)).toEqual({ ancho: 608, alto: 1350 }); // captura de pantalla
    expect(medidaGrande(4000, 4000)).toEqual({ ancho: 1080, alto: 1080 });
  });

  it('nunca agranda una foto chica', () => {
    expect(medidaGrande(500, 700)).toEqual({ ancho: 500, alto: 700 });
    expect(medidaGrande(1080, 1350)).toEqual({ ancho: 1080, alto: 1350 });
  });
});

describe('tamanosChicos', () => {
  it('saca los anchos del sitio menores al grande, con el mismo corte', () => {
    expect(tamanosChicos({ ancho: 1012, alto: 1350 })).toEqual([
      { ancho: 360, alto: 480 },
      { ancho: 540, alto: 720 },
      { ancho: 720, alto: 960 },
    ]);
    expect(tamanosChicos({ ancho: 500, alto: 700 })).toEqual([{ ancho: 360, alto: 504 }]);
    expect(tamanosChicos({ ancho: 360, alto: 360 })).toEqual([]);
  });
});

describe('revisarArchivo', () => {
  it('deja pasar fotos de hasta 25 MB, también si el cel no dice el tipo', () => {
    expect(revisarArchivo({ name: 'IMG_1234.JPG', type: 'image/jpeg', size: 9_800_000 })).toBeNull();
    expect(revisarArchivo({ name: 'IMG_1234.HEIC', type: '', size: 3_000_000 })).toBeNull();
    expect(revisarArchivo({ name: 'DSC09285.jpg', type: 'image/jpeg', size: 25_000_000 })).toBeNull();
  });

  it('explica por qué no se puede', () => {
    expect(revisarArchivo({ name: 'menu.pdf', type: 'application/pdf', size: 90_000 })).toBe(
      '“menu.pdf” no es una foto.',
    );
    expect(revisarArchivo({ name: 'video.mp4', type: 'video/mp4', size: 9_000_000 })).toBe(
      '“video.mp4” no es una foto.',
    );
    expect(revisarArchivo({ name: 'enorme.jpg', type: 'image/jpeg', size: 30_721_987 })).toBe(
      `“enorme.jpg” pesa ${pesoLegible(30_721_987)} y el máximo es 25 MB.`,
    );
    expect(revisarArchivo({ name: 'vacia.jpg', type: 'image/jpeg', size: 0 })).toBe(
      '“vacia.jpg” está vacía.',
    );
  });
});

describe('ajustarCalidad', () => {
  // Un codificador de mentira: a menor calidad, menos pesa.
  const codificador = (pesoPorCalidad: (c: number) => number) => {
    const probadas: number[] = [];
    const codificar = (calidad: number) => {
      probadas.push(calidad);
      return Promise.resolve(new Blob([new Uint8Array(pesoPorCalidad(calidad))]));
    };
    return { codificar, probadas };
  };

  it('se queda con la primera calidad que pesa 250 KB o menos', async () => {
    const { codificar, probadas } = codificador((c) => Math.round(c * 320_000));
    const { blob, calidad } = await ajustarCalidad(codificar);
    expect(calidad).toBe(0.76);
    expect(blob.size).toBeLessThanOrEqual(250_000);
    expect(probadas).toEqual([0.82, 0.76]);
  });

  it('si ya cabe a la primera, no prueba más', async () => {
    const { codificar, probadas } = codificador(() => 120_000);
    expect((await ajustarCalidad(codificar)).calidad).toBe(0.82);
    expect(probadas).toHaveLength(1);
  });

  it('si ninguna alcanza, entrega la más baja', async () => {
    const { codificar } = codificador(() => 400_000);
    expect((await ajustarCalidad(codificar)).calidad).toBe(CALIDADES.at(-1));
  });
});
