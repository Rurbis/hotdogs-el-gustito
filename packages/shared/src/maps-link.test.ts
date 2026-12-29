import { describe, expect, it } from 'vitest';
import { linkCorto, linkDeFicha, mapaEmbebido, puntoDeLink } from './maps-link.ts';

describe('puntoDeLink', () => {
  it('lee el pin del link al que lleva un link corto (data !3d…!4d…)', () => {
    // Redirección real de https://maps.app.goo.gl/Q6ZugPBVWvuiVb8e8 (un pin soltado a mano).
    const largo =
      'https://www.google.com/maps/place/42.578496,1.895566/data=!4m6!3m5!1s0!7e2!8m2!3d42.5784957!4d1.8955661' +
      '?utm_source=mstt_1&entry=gps&coh=192189&g_ep=CAESBzI1LjIwLjEYACDl7Q0qfSw5NDI2NzcyOTk0Mjc1MzEyLDk0MjIzMjk5LDk0MjE2NDEzLDk0MjEyNDk2LDk0MjA3Mzk0LDk0MjA3NTA2LDk0MjA4NTA2LDk0MjE3NTIzLDk0MjE4NjUzLDk0MjI5ODM5LDQ3MDg0MzkzLDk0MjEzMjAwLDk0MjU4MzI1QgJERQ%3D%3D&g_st=ic';
    expect(puntoDeLink(largo)).toEqual({ lat: 42.578496, lng: 1.895566 });
  });

  it('en un lugar con nombre usa su pin, no el centro de la vista', () => {
    const lugar =
      'https://www.google.com/maps/place/Zapater%C3%ADa+Berl%C3%ADn/@29.0868,-110.9802,17z/data=!3m1!4b1!4m6!3m5!1s0x86ce8!8m2!3d29.0871234!4d-110.9798767!16s%2Fg%2F11';
    expect(puntoDeLink(lugar)).toEqual({ lat: 29.087123, lng: -110.979877 });
  });

  it('con solo la vista ("google.com/maps/@lat,lng"), usa el centro', () => {
    expect(puntoDeLink('https://www.google.com/maps/@29.0892,-110.9613,17z')).toEqual({
      lat: 29.0892,
      lng: -110.9613,
    });
    expect(puntoDeLink('google.com.mx/maps/@29.0892,-110.9613,15.5z?entry=ttu')).toEqual({
      lat: 29.0892,
      lng: -110.9613,
    });
  });

  it('lee el punto de la búsqueda o del destino', () => {
    expect(puntoDeLink('https://maps.google.com/?q=29.0892,-110.9613')).toEqual({
      lat: 29.0892,
      lng: -110.9613,
    });
    expect(puntoDeLink('https://www.google.com/maps/search/?api=1&query=29.0892%2C-110.9613')).toEqual({
      lat: 29.0892,
      lng: -110.9613,
    });
    expect(
      puntoDeLink('https://www.google.com/maps/dir/?api=1&destination=29.0892,-110.9613&travelmode=driving'),
    ).toEqual({ lat: 29.0892, lng: -110.9613 });
    expect(puntoDeLink('https://www.google.com/maps/search/29.0892,+-110.9613?entry=tts')).toEqual({
      lat: 29.0892,
      lng: -110.9613,
    });
  });

  it('acepta las coordenadas tal cual las copia Google Maps', () => {
    expect(puntoDeLink('29.0891234, -110.9612347')).toEqual({ lat: 29.089123, lng: -110.961235 });
    expect(puntoDeLink(' 29.08,-110.96 ')).toEqual({ lat: 29.08, lng: -110.96 });
  });

  it('pasa por la pantalla de cookies de Google', () => {
    const consentimiento =
      'https://consent.google.com/ml?continue=https://www.google.com/maps/place/29.0892,-110.9613/data%3D!3d29.0892!4d-110.9613&gl=MX';
    expect(puntoDeLink(consentimiento)).toEqual({ lat: 29.0892, lng: -110.9613 });
  });

  it('no inventa un punto', () => {
    for (const malo of [
      'https://maps.app.goo.gl/Q6ZugPBVWvuiVb8e8',
      'https://www.google.com/maps/place/Berlin,+Germany/',
      'https://maps.google.com/?q=Zapater%C3%ADa+Berl%C3%ADn&ftid=0x86ce:0x1',
      'https://example.com/maps/@29.0892,-110.9613,17z',
      'https://www.google.com/search?q=29.0892,-110.9613',
      '95, -110',
      '0, 0',
      'Paseo de la Vid 687',
      '',
    ]) {
      expect(puntoDeLink(malo), malo).toBeNull();
    }
  });
});

describe('linkCorto', () => {
  it('reconoce los links cortos de Google Maps y les quita lo que agrega el cel', () => {
    expect(linkCorto('https://maps.app.goo.gl/Q6ZugPBVWvuiVb8e8?g_st=ic')).toBe(
      'https://maps.app.goo.gl/Q6ZugPBVWvuiVb8e8',
    );
    expect(linkCorto('maps.app.goo.gl/Q6ZugPBVWvuiVb8e8')).toBe('https://maps.app.goo.gl/Q6ZugPBVWvuiVb8e8');
    expect(linkCorto('https://goo.gl/maps/AbCd1234')).toBe('https://goo.gl/maps/AbCd1234');
  });

  it('nada más esos', () => {
    for (const otro of [
      'https://goo.gl/AbCd1234',
      'https://maps.app.goo.gl/',
      'https://maps.app.goo.gl.malo.com/Q6Zu',
      'https://www.google.com/maps/@29.08,-110.96,17z',
      'http://169.254.169.254/latest',
      'Q6ZugPBVWvuiVb8e8',
    ]) {
      expect(linkCorto(otro), otro).toBeNull();
    }
  });
});

describe('linkDeFicha', () => {
  it('acepta lo que da "Compartir" en Google Maps, con todo y el nombre que pega el cel', () => {
    const corto = 'https://maps.app.goo.gl/Q6ZugPBVWvuiVb8e8';
    expect(linkDeFicha(`Hot Dogs El Gustito\n${corto}?g_st=ic`)).toBe(corto);
    expect(linkDeFicha('maps.app.goo.gl/Q6ZugPBVWvuiVb8e8')).toBe(corto);
    for (const ficha of [
      'https://www.google.com/maps/place/Hot+Dogs/@29.08,-110.96,17z/data=!3m1',
      'https://www.google.com.mx/maps?cid=1234567890',
      'https://maps.google.com/?cid=1234567890',
      'https://share.google/AbCd1234',
      'https://g.page/hotdogs-el-gustito',
      'https://g.co/kgs/AbCd12',
    ]) {
      expect(linkDeFicha(ficha), ficha).toBe(ficha);
    }
  });

  it('siempre sale con https', () => {
    expect(linkDeFicha('http://maps.google.com/?cid=1')).toBe('https://maps.google.com/?cid=1');
  });

  it('lo que no es una ficha de Google Maps, no', () => {
    for (const otro of [
      '',
      'Hot Dogs El Gustito',
      'https://www.google.com/',
      'https://www.google.com/maps',
      'https://www.google.com/search?q=hot+dogs',
      'https://maps.app.goo.gl.malo.com/Q6Zu',
      'https://maps.google.com@malo.com/?cid=1',
      'https://yo:clave@maps.google.com/?cid=1',
      'https://www.facebook.com/hotdogselgustito',
      'https://share.google/',
      'javascript:alert(1)',
      'javascript://maps.google.com/?cid=1%0aalert(1)',
      'ftp://maps.google.com/?cid=1',
    ]) {
      expect(linkDeFicha(otro), otro).toBeNull();
    }
  });
});

describe('mapaEmbebido', () => {
  it('arma el mapa público de Google sin llave', () => {
    expect(mapaEmbebido('29.0892,-110.9613')).toBe(
      'https://maps.google.com/maps?q=29.0892%2C-110.9613&z=16&output=embed',
    );
  });
});
