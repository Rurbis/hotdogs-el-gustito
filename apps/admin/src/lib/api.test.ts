import { describe, expect, it, vi } from 'vitest';
import { menuItemSchema } from '@gustito/shared';
import { idDeRuta, leerJson, Rechazo, responder } from './api.ts';
import { Conflicto, DatosInvalidos, NoEncontrado } from './menu.ts';

const pedido = (cuerpo: string, tipo = 'application/json') =>
  new Request('https://panel.prueba/api/menu', {
    method: 'PUT',
    headers: { 'content-type': tipo },
    body: cuerpo,
  });

const cuerpoDe = async (respuesta: Response) => [respuesta.status, await respuesta.json()] as const;

describe('leerJson', () => {
  it('lee el JSON de la pantalla', async () => {
    await expect(leerJson(pedido('{"price":60}'))).resolves.toEqual({ price: 60 });
  });

  it('solo acepta application/json', async () => {
    const error = await leerJson(pedido('price=60', 'application/x-www-form-urlencoded')).catch(
      (e: unknown) => e,
    );
    expect(error).toBeInstanceOf(Rechazo);
    expect((error as Rechazo).status).toBe(415);
  });

  it('rechaza JSON roto y cuerpos enormes', async () => {
    await expect(leerJson(pedido('{"price":'))).rejects.toMatchObject({ status: 400 });
    await expect(leerJson(pedido(JSON.stringify({ name: 'x'.repeat(20_000) })))).rejects.toMatchObject({
      status: 413,
    });
  });
});

describe('idDeRuta', () => {
  it.each(['1', '27', '123456789'])('acepta %s', (valor) => {
    expect(idDeRuta(valor)).toBe(Number(valor));
  });

  it.each([undefined, '', '0', '-1', '1.5', 'abc', '1e3', '9999999999'])(
    '%s es como si no existiera',
    (valor) => {
      expect(() => idDeRuta(valor)).toThrow(Rechazo);
    },
  );
});

describe('responder', () => {
  it('devuelve el resultado como JSON', async () => {
    expect(await cuerpoDe(await responder(() => Promise.resolve({ ok: 1 })))).toEqual([200, { ok: 1 }]);
  });

  it('pone el mensaje de cada campo mal escrito', async () => {
    const respuesta = await responder(() => Promise.resolve(menuItemSchema.parse({ name: '', price: 'x' })));
    expect(await cuerpoDe(respuesta)).toEqual([
      400,
      {
        error: 'datos-invalidos',
        mensaje: 'Revisa lo que está marcado.',
        campos: { name: 'No puede quedar vacío', price: 'Escribe el precio con números' },
      },
    ]);
  });

  it('traduce los errores del menú', async () => {
    const fallar = (error: Error) => responder(() => Promise.reject(error));
    expect((await fallar(new NoEncontrado('El producto'))).status).toBe(404);
    expect(await cuerpoDe(await fallar(new DatosInvalidos({ key: 'Esa foto ya no está guardada' })))).toEqual(
      [
        400,
        {
          error: 'datos-invalidos',
          mensaje: 'Revisa lo que está marcado.',
          campos: { key: 'Esa foto ya no está guardada' },
        },
      ],
    );
    expect((await fallar(new Conflicto())).status).toBe(409);
  });

  it('un error inesperado no enseña detalles internos', async () => {
    const consola = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const respuesta = await responder(() => Promise.reject(new Error('D1_ERROR: no such table: menu_items')));
    const [status, cuerpo] = await cuerpoDe(respuesta);

    expect(status).toBe(500);
    expect(JSON.stringify(cuerpo)).not.toContain('D1_ERROR');
    expect(consola).toHaveBeenCalled();
    consola.mockRestore();
  });
});
