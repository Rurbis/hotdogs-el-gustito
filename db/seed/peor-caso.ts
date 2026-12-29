/**
 * El peor caso realista para probar el panel y el sitio (npm run seed -- --peor-caso).
 *
 * Nada de "aaaa…": cada valor es algo que el dueño de verdad podría escribir, al tope que acepta
 * el esquema. Los casos van repartidos para que salgan en pantalla a la vez: nombres al límite y
 * nombres de dos letras, precios de $0 y de $99,999, listas llenas al máximo y listas vacías,
 * un link pegado donde va la dirección, emojis, horarios que pasan de medianoche, avisos que
 * cruzan de año y el espacio de fotos casi lleno.
 *
 * Solo para la base local. `npm run seed` deja todo como estaba.
 */
import type { MenuItemInput, NoticeInput, ReviewInput } from '../../packages/shared/src/schema.ts';
import { noticeSchema, reviewSchema } from '../../packages/shared/src/schema.ts';
import { seedData, type SeedData } from './data.ts';
import { insert, seedKey } from './sql.ts';

const h = (hora: number, minuto = 0) => hora * 60 + minuto;

const SALSAS = [
  'Búfalo',
  'BBQ',
  'Mango habanero',
  'Mango habanero con chamoy y Tajín extra',
  'Lemon pepper',
  'Parmesano con ajo',
  'Teriyaki',
  'Chipotle',
  'Ranch',
  'Valentina',
  'Huichol',
  'Tamarindo enchilado',
  'Chamoy',
  'Piña habanero',
  'Miel mostaza',
  'Buffalo ranch',
  'Cajún',
  'Sweet chili',
  'Salsa negra',
  'Macha de cacahuate',
  'Habanero rojo (la que pica de verdad)',
  'Chiltepín martajado',
  'Queso cheddar',
  'Chorizo con queso',
  'Jalapeño',
  'Ajo rostizado',
  'Limón con sal',
  'Tajín',
  'Mostaza dijon',
  'Sin salsa',
];

const dogos: MenuItemInput[] = [
  {
    name: 'Dogo jumbo con doble salchicha, tocino, chorizo y asadero',
    description:
      'Salchicha envuelta en tocino, frijoles, tomate, cebolla asada y cruda, chile güero, mayonesa, mostaza y salsa verde.',
    price: 185,
    priceWithFries: 99_999,
  },
  { name: 'Dogo', price: 5, priceWithFries: null },
  {
    name: '#ElGustitoChallenge3DogosJumboEnDiezMinutos',
    description: 'Si te los acabas en 10 minutos no pagas. Pregunta las reglas.',
    price: 99_999,
    priceWithFries: 99_999,
  },
  { name: 'Dogo navideño 🎄🌭 (solo diciembre)', price: 95, priceWithFries: 105, isAvailable: false },
  { name: 'Agua de la casa', price: 0, priceWithFries: null },
  ...[
    'Sencillo',
    'Doble',
    'Jumbo',
    'Dogo boneless',
    'Chile dogo',
    'Dogo momia',
    'Momia',
    'Chile winie',
    'Salchicha embarazada',
    'Dogo embarazado',
    'Hot dog triple',
    'Winie rosarito',
    'Winie jumbo',
    'Dogo de pavo',
    'Dogo sin pan (en plato)',
    'Dogo vegetariano con salchicha de soya',
    'Dogo con piña',
    'Dogo hawaiano con jamón, piña y queso derretido encima',
    'Dogo campechano',
    'Medio dogo para niños',
  ].map((name, i) => ({
    name,
    price: 60 + i * 5,
    priceWithFries: i % 3 === 0 ? null : 70 + i * 5,
    isAvailable: i % 4 !== 1,
  })),
];

export const peorCaso: SeedData = {
  business: {
    ...seedData.business,
    name: 'Dogos y Hamburguesas Estilo Sonora «El Gustito» San Javier',
    tagline: '¡Date un Gustito esta noche, va!',
    instagram: 'hotdogs.elgustito.hermosillo_2',
    facebook: 'https://www.facebook.com/hotdogs.elgustito.hermosillo.sonora.oficial',
    tiktok: 'elgustito.hermosillo.dogos_mx',
    googleMaps:
      'https://www.google.com/maps/place/Hot+Dogs+El+Gustito/@29.0891,-110.9612,17z/data=!3m1!4b1!4m6!3m5!1s0x86ce8',
  },
  texts: {
    heroText:
      'Hot dogs estilo Sonora todas las noches en Hermosillo: San Javier, Los Viñedos, Pitic y Colosio. Pide por WhatsApp y pasa por tu orden sin hacer fila, ¡ya!',
    menuNote:
      'Precios en pesos mexicanos, IVA incluido. Para llevar o a domicilio en área limitada; el envío se cobra aparte según la colonia. Aceptamos efectivo y tarjeta.',
    deliveryText:
      'Área limitada. Mándanos mensaje por WhatsApp con tu dirección completa y una referencia (color de la casa, entre qué calles) y te decimos si llegamos y cuánto cuesta el envío.',
    eventsIntro:
      'Llevamos el carrito a tu fiesta, boda, graduación, posada o evento de la empresa en Hermosillo y alrededores (Kino, San Pedro). Tú pones el lugar y la gente; nosotros la plancha, el pan, las salchichas y toda la barra de toppings.',
  },
  carousel: seedData.carousel,
  menuPhotos: {
    'dogos-estilo-sonora': { file: 'dogo-recorte', cutout: true },
    'boneless-y-alitas': { file: 'boneless-papas' },
  },
  locations: [
    {
      slug: 'colosio-y-reforma',
      name: 'Carrito afuera del Oxxo de Colosio y Reforma (Col. Centro)',
      address:
        'Blvd. Luis Donaldo Colosio Murrieta #1234 Poniente, esquina con Calle Reforma, entre Dr. Paliza y Blvd. Kino, Col. Centenario, C.P. 83260, Hermosillo, Sonora',
      reference:
        'Enfrente del Oxxo, junto al puesto de elotes. Si no nos ves, busca la lona naranja y el toldo café que dice Hot Dog’s El Gustito; ahí mismo está el carrito.',
      mapsQuery: 'Blvd. Luis Donaldo Colosio 1234, Centenario, Hermosillo, Sonora',
      hoursNote:
        'En temporada de calor (junio a septiembre) abrimos una hora más tarde; pregunta por WhatsApp antes de venir, porfa.',
      hours: [
        { weekday: 0, opens: h(12), closes: h(16, 30) },
        { weekday: 1, opens: h(18), closes: h(23, 30) },
        { weekday: 2, opens: h(18), closes: h(23, 30) },
        { weekday: 3, opens: h(18), closes: h(23, 30) },
        { weekday: 4, opens: h(18), closes: h(23, 30) },
        { weekday: 5, opens: h(19), closes: h(27) },
        { weekday: 6, opens: h(19), closes: h(27) },
      ],
    },
    {
      slug: 'pitic',
      name: 'Pitic',
      address: 'Calle 5 #12',
      mapsQuery: 'Calle 5 12, Pitic, Hermosillo',
      hours: [],
    },
    // Los Viñedos (sin horario, con nota) y San Javier, como en el seed.
    ...seedData.locations.toReversed(),
    {
      slug: 'villa-de-seris',
      name: 'Villa de Seris (cerrada por remodelación hasta nuevo aviso)',
      address: 'https://maps.app.goo.gl/Xy7aBcD9eFgH1iJk8?g_st=iw',
      mapsQuery: 'Villa de Seris, Hermosillo, Sonora',
      isActive: false,
      hours: [{ weekday: 5, opens: h(19), closes: h(23) }],
    },
  ],
  menu: [
    { slug: 'dogos-estilo-sonora', name: 'Dogos estilo Sonora y especiales de casa', items: dogos },
    {
      slug: 'boneless-y-alitas',
      name: 'Boneless y alitas',
      extrasTitle: 'Escoge la salsa de tus boneless (gratis)',
      extras: SALSAS,
      items: [
        { name: 'Boneless', price: 120 },
        { name: 'Papaboneless', description: 'Boneless sobre una cama de papas a la francesa.', price: 135 },
        { name: 'Alitas (10 piezas)', price: 140 },
        { name: 'Alitas (1 kilo) para compartir', price: 1_250 },
      ],
    },
    { slug: 'papas', name: 'Papas', items: [{ name: 'Papas a la francesa', price: 45 }] },
    { slug: 'postres', name: 'Postres', items: [] },
    {
      slug: 'hamburguesas',
      name: 'Hamburguesas',
      items: [{ name: 'Hamburguesa sencilla', price: 90 }],
    },
    {
      slug: 'bebidas',
      name: 'Bebidas',
      items: [
        { name: 'Coca-Cola de vidrio 355 ml', price: 35 },
        { name: 'Agua', price: 15 },
        { name: 'Té Arizona', price: 40, isAvailable: false },
      ],
    },
    {
      slug: 'extras-y-complementos',
      name: 'Extras y complementos para tu dogo',
      items: [
        { name: 'Tocino extra', price: 15 },
        { name: 'Queso', price: 10 },
      ],
    },
    { slug: 'ensalada', name: 'Ensalada', items: [{ name: 'Ensalada', price: 75 }] },
  ],
  eventPackages: [
    {
      name: 'Paquete Fiesta Grande con Barra Completa',
      includes:
        'Lo de la lista + tocino, chorizo, papas a la francesa, aguas frescas de 3 sabores, desechables y una persona para servir',
      prices: {
        30: 1_650,
        40: 2_150,
        50: 2_650,
        60: 3_100,
        80: 4_050,
        100: 4_950,
        120: 5_900,
        150: 7_300,
        200: 9_650,
        250: 12_000,
        300: 14_350,
        1_000: 99_999,
      },
    },
    { name: 'Paquete 1', includes: 'Lo de la lista', prices: { 60: 2_200 } },
    {
      name: 'Para la oficina (lunes a viernes)',
      includes: 'Lo de la lista, entregado en tu oficina a la hora de la comida',
      prices: { 30: 1_200, 60: 2_300, 100: 3_700 },
    },
    { name: 'Navideño 🎄', includes: 'Lo de la lista + ponche', prices: { 60: 2_500, 100: 4_000 } },
    { name: 'XL', includes: 'Todo', prices: { 1_000: 99_999 } },
    {
      name: 'Paquete 3',
      includes: 'Lo de la lista + tocino, chorizo y papas',
      prices: { 60: 2_580, 80: 3_440, 100: 4_300, 150: 6_450, 200: 8_600 },
    },
  ],
  eventLists: {
    included: [
      'Pan del día de la panadería de la esquina, horneado esa tarde para tu fiesta',
      'Salchicha Rosarito envuelta en tocino',
      'Pan',
      ...seedData.eventLists.included.slice(1),
      ...[
        'Frijoles',
        'Chile güero asado',
        'Salsa verde',
        'Salsa roja',
        'Mostaza',
        'Catsup',
        'Crema',
        'Queso rallado',
        'Elote',
        'Pepino',
        'Rábano',
        'Limones',
        'Cebolla morada',
        'Jalapeños en escabeche',
        'Champiñones salteados con mantequilla y un toque de ajo',
        'Guacamole',
        'Pico de gallo',
        'Salsa de cacahuate',
        'Aderezo de chipotle',
        'Aderezo ranch',
      ],
    ].slice(0, 30),
    bar: ['Aguacate'],
    extra_cost: [],
    occasion: [
      'Cumpleaños',
      'Bodas',
      'XV años',
      'Graduaciones',
      'Bautizos',
      'Posadas',
      'Fiestas de la empresa',
      'Kermés de la escuela',
      'Despedidas',
      'Reuniones',
      'Partidos (Super Bowl, final del Mundial)',
      'Eventos',
    ],
    value: ['Sabor 🔥', 'Calidad', 'Buen servicio', 'Paquetes para eventos de 30 a 1,000 personas'],
  },
  events: {
    photoFile: seedData.events.photoFile,
    faq: [
      {
        question:
          '¿Cuánto anticipo hay que dejar para apartar la fecha, y se regresa si se cancela la fiesta por lluvia o por otra razón?',
        answer:
          'Para apartar la fecha pedimos el 50% de anticipo por transferencia o en efectivo, y el resto el día del evento antes de empezar a servir. Si cancelas con más de 7 días de anticipación te regresamos todo el anticipo; si cancelas con menos de 7 días, el anticipo se queda como saldo a favor para otra fecha dentro de los siguientes 6 meses. Si llueve y el evento es al aire libre, podemos mover la fecha sin costo o instalar el carrito bajo techo si el lugar lo permite. Cualquier duda, mándanos mensaje por WhatsApp y lo platicamos con calma.',
      },
      { question: '¿Llevan mesas?', answer: 'No.' },
      ...[
        '¿Hasta dónde llegan?',
        '¿Con cuánta anticipación aparto?',
        '¿Cuánto dura el servicio?',
        '¿Qué necesitan en el lugar?',
        '¿Llevan luz o necesitan una toma de corriente cerca del carrito?',
        '¿Puedo cambiar los toppings?',
        '¿Hay opción vegetariana?',
        '¿Dan factura?',
        '¿Cobran el traslado?',
        '¿Qué pasa si llegan más invitados de los que contraté?',
      ].map((question) => ({
        question,
        answer: 'Mándanos mensaje por WhatsApp con la fecha, el lugar y cuántos invitados y te decimos.',
      })),
    ],
  },
  media: seedData.media.map((media, i) => {
    const conTodo = {
      ...media,
      inCarousel: true,
    };
    if (i === 0) {
      return {
        ...conTodo,
        alt: 'Dogo estilo Sonora recién servido sobre papel encerado, con salchicha envuelta en tocino, frijoles, tomate, cebolla, chile güero asado, mayonesa y mostaza, y una orden de papas a la francesa al lado',
        caption: 'Recién salido de la plancha, con todo y chile güero, como lo pide la raza',
        credit: 'Foto: María José de la Cruz y Fernández · Estudio Luz de Sonora',
      };
    }
    if (i === 1) return { ...conTodo, caption: '#dogosestilosonora#hermosillo#elgustito' };
    if (i === 2) return { ...conTodo, caption: null, credit: null };
    return conTodo;
  }),
};

/**
 * Lo que el seed no trae: avisos (seis activos, el tope, y uno vencido) y el espacio de fotos casi
 * lleno. Las fechas salen de `hoy` para que los avisos siempre caigan en la semana de la prueba.
 */
export function sqlPeorCaso(hoy: string): string {
  const dia = (n: number) => {
    const [a = 0, m = 1, d = 1] = hoy.split('-').map(Number);
    return new Date(Date.UTC(a, m - 1, d + n)).toISOString().slice(0, 10);
  };
  const avisos: (NoticeInput & { locationId: number | null })[] = [
    {
      locationId: null,
      effect: 'closed',
      startsOn: dia(0),
      endsOn: dia(0),
      message:
        'Hoy no abrimos en ninguna sucursal por la lluvia; mañana volvemos a la hora de siempre. ¡Gracias por la paciencia y por seguirnos apoyando!',
    },
    {
      locationId: 1,
      effect: 'hours',
      hours: { opens: h(20), closes: h(26) },
      startsOn: dia(0),
      endsOn: dia(20),
      message: 'Por las posadas abrimos de 8 p.m. a 2 de la mañana.',
    },
    { locationId: 2, effect: 'none', startsOn: dia(1), endsOn: dia(1), message: '2x1' },
    {
      locationId: 3,
      effect: 'closed',
      startsOn: dia(3),
      endsOn: dia(40),
      message: 'Cerramos por vacaciones de fin de año 🎄🌭 ¡nos vemos en enero!',
    },
    {
      locationId: 4,
      effect: 'hours',
      hours: { opens: h(18), closes: h(22) },
      startsOn: dia(-5),
      endsOn: dia(0),
      message: 'Esta semana cerramos temprano por la obra de la calle.',
    },
    {
      locationId: 5,
      effect: 'none',
      startsOn: dia(10),
      endsOn: dia(10),
      message: 'Reapertura con promo: el primer dogo va por nuestra cuenta.',
    },
    { locationId: null, effect: 'none', startsOn: dia(-3), endsOn: dia(-1), message: 'Aviso vencido' },
  ];
  const lineas = avisos.map(({ locationId, ...entrada }) => {
    const aviso = noticeSchema.parse({ ...entrada, locationId });
    return insert('notices', {
      location_id: locationId,
      message: aviso.message,
      starts_on: aviso.startsOn,
      ends_on: aviso.endsOn,
      effect: aviso.effect,
      opens: aviso.effect === 'hours' ? aviso.hours.opens : null,
      closes: aviso.effect === 'hours' ? aviso.hours.closes : null,
    });
  });
  // Reseñas de mentira, solo para la base local: el tope de 9 con textos de 1 palabra a 600 letras.
  const larga =
    'Fuimos en familia un viernes en la noche y estaba lleno, pero nos atendieron rapidísimo. Pedimos dos jumbos con papas, un winie rosarito y boneless con mango habanero. ';
  const resenas: ReviewInput[] = [
    { author: 'Jo', rating: 5, body: 'Ricos', source: 'google' },
    {
      author: 'María Guadalupe de los Ángeles Valenzuela-Bojórquez Encinas',
      rating: 1,
      body: larga.repeat(4).slice(0, 599) + '.',
      source: 'google',
      sourceUrl: 'https://maps.app.goo.gl/Q6ZugPBVWvuiVb8e8',
    },
    { author: 'dogos.y.mas_dogos.hermosillo.oficial_662', rating: 5, body: larga, source: 'instagram' },
    {
      author: '🌭 El Compa Beto 🌭',
      rating: 5,
      body: 'Muy buenos.\nEl pan, bien suavecito.\n\nVolvemos el sábado 🙌🔥',
      source: 'facebook',
      sourceUrl: 'https://www.facebook.com/hotdogs/posts/1234567890',
    },
    { author: 'Una vecina', rating: 5, body: 'Me los trajeron calientitos.', source: 'manual' },
    {
      author: 'Aleksandra Wiśniewska',
      rating: 3,
      body: 'Lo vi en https://www.instagram.com/hotdogselgustito_/reel/CxYz1234567890AbCdEfGhIjKlMnOp/ y sí es cierto',
      source: 'google',
    },
    { author: 'R.', rating: 4, body: 'x'.repeat(70).replace(/x{7}/g, 'mmmmm! '), source: 'google' },
    { author: 'Don Chuy', rating: 5, body: larga.slice(0, 71), source: 'manual' },
    { author: 'Ñoño Ibáñez', rating: 2, body: '¡¡¡BUENÍSIMOS!!!', source: 'google' },
  ];
  resenas.forEach((entrada, orden) => {
    const r = reviewSchema.parse(entrada);
    lineas.push(
      insert('reviews', {
        author: r.author,
        rating: r.rating,
        body: r.body,
        source: r.source,
        source_url: r.sourceUrl,
        sort_order: orden,
      }),
    );
  });
  // El espacio de fotos casi lleno (tope de 2 GB): la barra de uso y el aviso de "ya casi".
  lineas.push(
    `UPDATE media SET bytes = 1950000000 WHERE r2_key = '${seedKey(peorCaso.media[0]?.file ?? '')}';`,
  );
  return `${lineas.join('\n')}\n`;
}
