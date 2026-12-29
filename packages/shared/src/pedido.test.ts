import { describe, expect, it } from 'vitest';
import type { MenuCategory } from './content.ts';
import {
  agregar,
  alternarExtra,
  alternarPapas,
  cambiarCantidad,
  catalogoDe,
  detallar,
  leerPedido,
  MAXIMO_POR_PRODUCTO,
  MAXIMO_RENGLONES,
  mensajeDePedido,
  piezasDe,
  totalDe,
  type Pedido,
} from './pedido.ts';
import { whatsappLink } from './whatsapp.ts';

const categoria = (
  id: number,
  name: string,
  items: [id: number, name: string, price: number, papas?: number][],
  extras: string[] = [],
): MenuCategory => ({
  id,
  slug: `c-${id}`,
  name,
  extrasTitle: extras.length ? 'Salsas' : null,
  extras,
  items: items.map(([itemId, itemName, price, papas]) => ({
    id: itemId,
    name: itemName,
    description: null,
    price,
    priceWithFries: papas ?? null,
  })),
});

const catalogo = catalogoDe([
  categoria(1, 'Dogos', [
    [11, 'Sencillo', 60, 70],
    [12, 'Jumbo', 70, 80],
    [13, 'Winie rosarito', 15],
  ]),
  categoria(2, 'Papas', [[21, 'Orden', 60]]),
  categoria(3, 'Boneless', [[31, 'Orden de boneless', 140]], ['BBQ', 'Búfalo', 'Mango habanero']),
  categoria(4, 'Bebidas', [[41, 'Coca-Cola', 35]]),
]);

const recoger = { modo: 'recoger', sucursal: 'San Javier' } as const;
const renglon = (id: number, cantidad = 1, papas = false, extras: string[] = []) => ({
  id,
  papas,
  cantidad,
  extras,
});

describe('catalogoDe', () => {
  it('lleva la categoría y las opciones de cada producto', () => {
    expect(catalogo.find((p) => p.id === 31)).toEqual({
      id: 31,
      nombre: 'Orden de boneless',
      categoria: 'Boneless',
      precio: 140,
      conPapas: null,
      extras: { titulo: 'Salsas', opciones: ['BBQ', 'Búfalo', 'Mango habanero'] },
    });
    expect(catalogo.find((p) => p.id === 11)).toMatchObject({ conPapas: 70, extras: null });
  });
});

describe('agregar y cambiar cantidades', () => {
  it('suma al mismo renglón, y con papas va aparte', () => {
    let pedido: Pedido = [];
    pedido = agregar(pedido, 11, false);
    pedido = agregar(pedido, 11, false);
    pedido = agregar(pedido, 11, true);
    expect(pedido).toEqual([renglon(11, 2), renglon(11, 1, true)]);
  });

  it('en el máximo regresa el mismo pedido, para poder avisar', () => {
    const lleno: Pedido = [renglon(11, MAXIMO_POR_PRODUCTO)];
    expect(agregar(lleno, 11, false)).toBe(lleno);

    const largo: Pedido = Array.from({ length: MAXIMO_RENGLONES }, (_, i) => renglon(100 + i));
    expect(agregar(largo, 11, false)).toBe(largo);
    expect(agregar(largo, 100, false)[0]).toMatchObject({ cantidad: 2 });
  });

  it('en cero se quita el renglón', () => {
    const pedido: Pedido = [renglon(11, 1), renglon(21, 3)];
    expect(cambiarCantidad(pedido, 11, false, 0)).toEqual([renglon(21, 3)]);
    expect(cambiarCantidad(pedido, 21, false, 2)).toEqual([renglon(11, 1), renglon(21, 2)]);
    expect(cambiarCantidad(pedido, 21, false, 999)[1]).toMatchObject({ cantidad: MAXIMO_POR_PRODUCTO });
  });
});

describe('alternarPapas', () => {
  it('cambia el renglón, y si ya había uno igual los junta', () => {
    expect(alternarPapas([renglon(11, 2)], 11, false)).toEqual([renglon(11, 2, true)]);
    expect(alternarPapas([renglon(11, 2), renglon(12), renglon(11, 1, true)], 11, false)).toEqual([
      renglon(11, 3, true),
      renglon(12),
    ]);
  });
});

describe('alternarExtra', () => {
  it('pone y quita la salsa', () => {
    const con = alternarExtra([renglon(31)], 31, false, 'BBQ');
    expect(con).toEqual([renglon(31, 1, false, ['BBQ'])]);
    expect(alternarExtra(con, 31, false, 'BBQ')).toEqual([renglon(31)]);
  });
});

describe('detallar', () => {
  it('ordena como el menú y calcula cada importe', () => {
    const detalle = detallar([renglon(41), renglon(11, 2, true), renglon(13, 3)], catalogo);
    expect(detalle.map((d) => [d.nombre, d.categoria, d.importe])).toEqual([
      ['Sencillo con papas', 'Dogos', 140],
      ['Winie rosarito', 'Dogos', 45],
      ['Coca-Cola', 'Bebidas', 35],
    ]);
    expect(totalDe(detalle)).toBe(220);
    expect(piezasDe(detalle)).toBe(6);
  });

  it('no cuenta un producto que ya no está en el menú', () => {
    expect(detallar([renglon(999, 4)], catalogo)).toEqual([]);
  });
});

describe('leerPedido', () => {
  it('recupera lo guardado y lo ajusta al menú de hoy', () => {
    const guardado = [
      renglon(11, 2, true),
      renglon(13, 1, true), // ya no se vende con papas
      renglon(31, 1, false, ['BBQ', 'Salsa que quitaron']),
      renglon(999), // ya no está
      renglon(21, 5000),
    ];
    expect(leerPedido(guardado, catalogo)).toEqual([
      renglon(11, 2, true),
      renglon(13, 1),
      renglon(31, 1, false, ['BBQ']),
      renglon(21, MAXIMO_POR_PRODUCTO),
    ]);
  });

  it('junta renglones repetidos', () => {
    expect(leerPedido([renglon(13), renglon(13, 2, true)], catalogo)).toEqual([renglon(13, 3)]);
  });

  it.each([
    null,
    'hola',
    {},
    [null, 7, {}],
    [{ id: 11, cantidad: -1 }],
    [{ id: 11, cantidad: 1.5 }],
    [{ id: '11', cantidad: 1 }],
  ])('con datos raros (%j) empieza vacío', (dato) => {
    expect(leerPedido(dato, catalogo)).toEqual([]);
  });
});

describe('mensajeDePedido', () => {
  it('para recoger: productos por categoría, total, sucursal y nota', () => {
    const detalle = detallar(
      [renglon(11, 2, true), renglon(12), renglon(21), renglon(31, 2, false, ['BBQ', 'Búfalo'])],
      catalogo,
    );
    expect(mensajeDePedido({ detalle, entrega: recoger, nota: ' uno sin cebolla ' })).toBe(
      [
        '¡Hola, El Gustito! Quiero hacer un pedido:',
        '',
        '*Dogos*',
        '2 × Sencillo con papas: $140',
        '1 × Jumbo: $70',
        '',
        '*Papas*',
        '1 × Orden: $60',
        '',
        '*Boneless*',
        '2 × Orden de boneless: $280',
        'Salsas: BBQ y Búfalo',
        '',
        '*Total: $550*',
        'Para recoger en San Javier',
        'Nota: uno sin cebolla',
      ].join('\n'),
    );
  });

  it('a domicilio: lleva la dirección en un renglón y pregunta si llegan', () => {
    const detalle = detallar([renglon(41, 2)], catalogo);
    const mensaje = mensajeDePedido({
      detalle,
      entrega: { modo: 'domicilio', direccion: 'Calle Uno #2\nCol. Centro\n\n portón café ' },
    });
    expect(mensaje).toBe(
      [
        '¡Hola, El Gustito! Quiero hacer un pedido:',
        '',
        '*Bebidas*',
        '2 × Coca-Cola: $70',
        '',
        '*Total: $70*',
        'A domicilio: Calle Uno #2, Col. Centro, portón café',
        '¿Llegan hasta ahí? ¿Tiene costo el envío?',
      ].join('\n'),
    );
  });

  it('sin sucursal elegida solo dice que es para recoger', () => {
    const detalle = detallar([renglon(41)], catalogo);
    const mensaje = mensajeDePedido({ detalle, entrega: { modo: 'recoger', sucursal: null } });
    expect(mensaje.endsWith('*Total: $35*\nPara recoger')).toBe(true);
  });

  it('llega completo en el link, con # y &', () => {
    const detalle = detallar([renglon(31)], catalogo);
    const mensaje = mensajeDePedido({
      detalle,
      entrega: { modo: 'domicilio', direccion: 'Blvd. Solidaridad #431 & Reforma' },
    });
    expect(new URL(whatsappLink('6621731333', mensaje)).searchParams.get('text')).toBe(mensaje);
  });

  it('el pedido más largo que se puede armar cabe en un link', () => {
    const enorme = catalogoDe([
      categoria(
        1,
        'Categoría de cuarenta letras, más o menos',
        Array.from({ length: MAXIMO_RENGLONES }, (_, i) => [
          i + 1,
          `Dogo jumbo con doble salchicha, tocino, chorizo y asadero ${i}`,
          99_999,
          99_999,
        ]),
      ),
    ]);
    const detalle = detallar(
      enorme.map((p) => renglon(p.id, MAXIMO_POR_PRODUCTO, true)),
      enorme,
    );
    const mensaje = mensajeDePedido({
      detalle,
      entrega: { modo: 'domicilio', direccion: 'ñ'.repeat(200) },
      nota: 'ñ'.repeat(200),
    });
    expect(whatsappLink('6621731333', mensaje).length).toBeLessThan(8000);
  });
});
