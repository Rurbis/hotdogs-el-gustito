import { describe, expect, it } from 'vitest';
import { ICON_SIZES, MEDIA_WIDTHS, mediaSrcset, mediaWidths, parseVariantKey, variantKey } from './media.ts';

const url = (key: string) => `/media/${key}`;

describe('mediaWidths', () => {
  it('guarda los tres tamaños de menos que el original, y el original', () => {
    expect(MEDIA_WIDTHS).toEqual([360, 540, 720]);
    expect(mediaWidths(1080)).toEqual([360, 540, 720, 1080]);
    expect(mediaWidths(720)).toEqual([360, 540, 720]);
  });

  it('con una foto angosta no inventa tamaños más grandes que ella', () => {
    expect(mediaWidths(507)).toEqual([360, 507]);
    expect(mediaWidths(300)).toEqual([300]);
  });
});

describe('variantKey y parseVariantKey', () => {
  it('nombra cada tamaño con @ancho y lo sabe leer de vuelta', () => {
    expect(variantKey('seed/dogo', 540)).toBe('seed/dogo@540');
    expect(parseVariantKey('seed/dogo@540')).toEqual({ key: 'seed/dogo', width: 540 });
  });

  it('también reconoce los íconos del logo', () => {
    expect(ICON_SIZES).toEqual([32, 180, 512]);
    expect(parseVariantKey('logos/x@180')).toEqual({ key: 'logos/x', width: 180 });
  });

  it('solo reconoce los anchos que existen', () => {
    expect(parseVariantKey('seed/dogo')).toBeNull();
    expect(parseVariantKey('seed/dogo@541')).toBeNull();
    expect(parseVariantKey('@360')).toBeNull();
  });
});

describe('mediaSrcset', () => {
  it('apunta cada ancho a su archivo y el más grande al original', () => {
    expect(mediaSrcset(url, 'seed/dogo', 720)).toBe(
      '/media/seed/dogo@360 360w, /media/seed/dogo@540 540w, /media/seed/dogo 720w',
    );
  });

  it('una foto más chica que el primer tamaño solo trae el original', () => {
    expect(mediaSrcset(url, 'seed/logo', 300)).toBe('/media/seed/logo 300w');
  });
});
