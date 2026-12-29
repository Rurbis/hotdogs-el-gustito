import { describe, expect, it } from 'vitest';
import {
  duracionLegible,
  esH264Comun,
  medidaDeVideo,
  planear,
  revisarDuracion,
  revisarVideo,
} from './video.ts';

describe('revisarVideo', () => {
  it('deja pasar el video del cel, también si no dice el tipo', () => {
    expect(revisarVideo({ name: 'IMG_0001.MOV', type: 'video/quicktime', size: 90_000_000 })).toBeNull();
    expect(revisarVideo({ name: 'video.mp4', type: '', size: 9_000_000 })).toBeNull();
  });

  it('explica por qué no se puede', () => {
    expect(revisarVideo({ name: 'dogo.jpg', type: 'image/jpeg', size: 9 })).toBe(
      '“dogo.jpg” no es un video.',
    );
    expect(revisarVideo({ name: 'a.mp4', type: 'video/mp4', size: 0 })).toBe('“a.mp4” está vacío.');
    expect(revisarVideo({ name: 'fiesta.mp4', type: 'video/mp4', size: 1_250_000_000 })).toBe(
      '“fiesta.mp4” pesa 1.25 GB y el máximo es 500 MB. Recórtalo en la galería de tu cel.',
    );
  });
});

describe('revisarDuracion', () => {
  it('acepta hasta un minuto, con el medio segundo de más que graba el cel', () => {
    expect(revisarDuracion(8)).toBeNull();
    expect(revisarDuracion(60.03)).toBeNull();
  });

  it('dice cuánto dura y cuánto es lo máximo', () => {
    expect(revisarDuracion(75)).toBe(
      'El video dura 1:15 y el máximo es 1:00. Recórtalo en la galería de tu cel y escógelo otra vez.',
    );
    expect(revisarDuracion(60.6)).toContain('dura 1:01 y');
  });

  it('escribe la duración como en la galería', () => {
    expect([0.4, 8.2, 60, 125].map(duracionLegible)).toEqual(['0:01', '0:08', '1:00', '2:05']);
  });
});

describe('medidaDeVideo', () => {
  it('lo mete en 720p sin deformarlo, parado o acostado', () => {
    expect(medidaDeVideo(1080, 1920)).toEqual({ ancho: 720, alto: 1280 });
    expect(medidaDeVideo(3840, 2160)).toEqual({ ancho: 1280, alto: 720 });
    expect(medidaDeVideo(1080, 1080)).toEqual({ ancho: 720, alto: 720 });
    expect(medidaDeVideo(1080, 2400)).toEqual({ ancho: 576, alto: 1280 }); // celular alargado
  });

  it('no agranda uno chico y siempre da medidas pares', () => {
    expect(medidaDeVideo(480, 848)).toEqual({ ancho: 480, alto: 848 });
    expect(medidaDeVideo(1125, 2436)).toEqual({ ancho: 592, alto: 1280 });
    expect(medidaDeVideo(481, 853)).toEqual({ ancho: 482, alto: 854 });
  });
});

describe('planear', () => {
  const iphone = { ancho: 1080, alto: 1920, codec: 'hvc1.1.6.L120.90', bitsPorSegundo: 8_000_000 };

  it('convierte el del iPhone (HEVC) a 720p', () => {
    expect(planear(iphone)).toEqual({ ancho: 720, alto: 1280, yaEstaBien: false, bitsPorSegundo: 2_000_000 });
  });

  it('convierte uno que se ve en todos lados pero pesa mucho', () => {
    const { yaEstaBien, bitsPorSegundo } = planear({
      ancho: 720,
      alto: 1280,
      codec: 'avc1.64001f',
      bitsPorSegundo: 12_000_000,
    });
    expect({ yaEstaBien, bitsPorSegundo }).toEqual({ yaEstaBien: false, bitsPorSegundo: 2_000_000 });
  });

  it('al que llegó por WhatsApp no lo vuelve a comprimir', () => {
    const whatsapp = { ancho: 480, alto: 848, codec: 'avc1.64001f', bitsPorSegundo: 870_000 };
    expect(planear(whatsapp).yaEstaBien).toBe(true);
  });

  it('uno ligero en otro formato se convierte sin engordarlo', () => {
    const plan = planear({ ancho: 480, alto: 848, codec: 'hvc1.1.6.L93.90', bitsPorSegundo: 500_000 });
    expect(plan).toMatchObject({ yaEstaBien: false, bitsPorSegundo: 500_000 });
  });

  it('una medida impar se convierte aunque sea ligera', () => {
    expect(
      planear({ ancho: 1081, alto: 1919, codec: 'avc1.64001f', bitsPorSegundo: 900_000 }).yaEstaBien,
    ).toBe(false);
  });
});

describe('esH264Comun', () => {
  it('no confunde el H.264 de cámara profesional ni el HEVC', () => {
    expect(['avc1.42c029', 'avc1.4D401F', 'avc1.640028'].every(esH264Comun)).toBe(true);
    expect([null, 'avc1.6e0028', 'avc1.7a0029', 'hvc1.1.6.L120.90'].some(esH264Comun)).toBe(false);
  });
});
