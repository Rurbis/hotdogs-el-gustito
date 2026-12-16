import { describe, expect, it } from 'vitest';
import {
  deliveryMessage,
  displayPhone,
  eventMessage,
  normalizePhone,
  orderMessage,
  whatsappLink,
} from './whatsapp.ts';

describe('normalizePhone', () => {
  it.each(['662 173 1333', '+52 662-173-1333', '526621731333', '(662) 173 13 33'])(
    'deja %s como 52 + 10 dígitos',
    (phone) => {
      expect(normalizePhone(phone)).toBe('526621731333');
    },
  );
});

describe('displayPhone', () => {
  it('muestra el número como se dicta, sin el 52', () => {
    expect(displayPhone('526621731333')).toBe('662 173 1333');
    expect(displayPhone('6621731333')).toBe('662 173 1333');
  });

  it('deja igual lo que no es un celular de México', () => {
    expect(displayPhone('15551234567')).toBe('15551234567');
  });
});

describe('whatsappLink', () => {
  it('sin mensaje abre el chat', () => {
    expect(whatsappLink('662 173 1333')).toBe('https://wa.me/526621731333');
  });

  it('codifica acentos, # y & para que el mensaje llegue completo', () => {
    const text = '¡Hola! ¿Tienen el combo #2 con piña & jalapeño?';
    const link = whatsappLink('6621731333', text);
    const [base, query] = link.split('?text=');

    expect(base).toBe('https://wa.me/526621731333');
    expect(query).toBeDefined();
    expect(query).not.toMatch(/[#&?¡¿ñ ]/);
    expect(query).toContain('%23');
    expect(query).toContain('%26');
    expect(new URL(link).searchParams.get('text')).toBe(text);
  });
});

describe('orderMessage', () => {
  it('pide sin sucursal', () => {
    expect(orderMessage()).toBe('¡Hola, El Gustito! Quiero hacer un pedido.');
  });

  it('menciona la sucursal cuando se conoce', () => {
    expect(orderMessage({ branch: 'San Javier' })).toBe(
      '¡Hola, El Gustito! Quiero hacer un pedido en San Javier.',
    );
  });
});

describe('deliveryMessage', () => {
  it('pregunta si llegan a domicilio', () => {
    expect(deliveryMessage()).toBe('¡Hola, El Gustito! ¿Llegan a domicilio hasta mi colonia?');
  });
});

describe('eventMessage', () => {
  it('arma el mensaje de cotización con paquete, cantidad y total', () => {
    const message = eventMessage({
      eventPackage: {
        name: 'Paquete 2',
        includes: 'Lo de la lista + tocino y chorizo',
        prices: { 60: 2350 },
      },
      quantity: 60,
      total: 2350,
    });
    expect(message).toBe(
      '¡Hola, El Gustito! Quiero cotizar un evento: Paquete 2 (lo de la lista + tocino y chorizo) para 60 dogos, $2,350. ¿Tienen fecha disponible?',
    );
  });

  it('escribe las cantidades grandes con coma, como el precio', () => {
    const message = eventMessage({
      eventPackage: { name: 'Paquete 1', includes: 'Lo de la lista', prices: { 1000: 33000 } },
      quantity: 1000,
      total: 33000,
    });
    expect(message).toContain('para 1,000 dogos, $33,000.');
  });
});
