/**
 * Contenido provisional con el que arranca el sitio (decisión D11 del SPEC).
 * Sale del menú de Instagram (docs/contenido-actual.md) y del prototype design/v2.
 * El dueño lo cambia todo desde el panel; nada de aquí es definitivo.
 */
import type {
  BusinessSettings,
  CarouselSettings,
  EventListKind,
  EventPackageInput,
  LocationInput,
  MediaInput,
  MenuCategoryInput,
  MenuItemInput,
  TextsSettings,
} from '../../packages/shared/src/schema.ts';

/** Fotos de la sesión del evento (diciembre 2026). */
const FOTOGRAFO = 'byFelixJR';

const SIETE_PM = 19 * 60;
const ONCE_PM = 23 * 60;
const MEDIANOCHE = 24 * 60;

/** Una foto del seed: `file` es el nombre en design/_ref/v2 (sin extensión). */
export type SeedMedia = Omit<MediaInput, 'r2Key' | 'contentType'> & { file: string };

export interface SeedData {
  business: Omit<BusinessSettings, 'logoKey'> & { logoFile: string };
  texts: TextsSettings;
  carousel: CarouselSettings;
  /** Foto de cada pestaña del menú: slug de la categoría → archivo del seed. */
  menuPhotos: Record<string, { file: string; cutout?: boolean }>;
  locations: LocationInput[];
  menu: (MenuCategoryInput & { items: MenuItemInput[] })[];
  eventPackages: EventPackageInput[];
  eventLists: Record<EventListKind, string[]>;
  /** Foto del panel "Cada dogo incluye" y las preguntas de /eventos. */
  events: { photoFile: string; faq: { question: string; answer: string }[] };
  media: SeedMedia[];
}

const dogo = (name: string, price: number, priceWithFries: number | null = price + 10): MenuItemInput => ({
  name,
  price,
  priceWithFries,
});

export const seedData: SeedData = {
  business: {
    name: "Hot Dog's El Gustito",
    tagline: '¡Date un Gustito!',
    whatsapp: '526621731333',
    instagram: 'hotdogselgustito_',
    facebook: null,
    tiktok: null,
    /** Lo pega el dueño en el panel (Reseñas): el link de "Compartir" de su ficha. */
    googleMaps: null,
    logoFile: 'logo',
  },
  texts: {
    heroText: 'Hot dogs estilo Sonora, todas las noches en Hermosillo. San Javier y Los Viñedos.',
    menuNote: 'Precios en pesos. Para llevar o a domicilio en área limitada.',
    deliveryText: 'Área limitada. Mándanos mensaje por WhatsApp y te decimos si llegamos hasta tu casa.',
    eventsIntro: 'Llevamos nuestros dogos hasta tu evento para que tú solamente te preocupes por disfrutar.',
  },
  carousel: { display: 'ambos', firstView: 'tira' },
  menuPhotos: {
    dogos: { file: 'dogo-recorte', cutout: true },
    papas: { file: 'papas-dogo' },
    boneless: { file: 'boneless-papas' },
    ensalada: { file: 'carrito-cocinero' },
    bebidas: { file: 'carrito-cocinero' },
  },
  locations: [
    {
      slug: 'san-javier',
      name: 'San Javier',
      address: 'Paseo de la Vid #687, Col. San Javier',
      mapsQuery: 'Paseo de la Vid 687, San Javier, Hermosillo, Sonora',
      // Domingo a jueves de 7 a 11 p.m.; viernes y sábado de 7 p.m. a 12 de la noche.
      hours: [0, 1, 2, 3, 4, 5, 6].map((weekday) => ({
        weekday,
        opens: SIETE_PM,
        closes: weekday >= 5 ? MEDIANOCHE : ONCE_PM,
      })),
    },
    {
      slug: 'los-vinedos',
      name: 'Los Viñedos',
      address: 'Blvd. Solidaridad #431',
      reference: 'Afuera de Zapatería Berlín',
      mapsQuery: 'Zapatería Berlín, Blvd. Solidaridad 431, Hermosillo, Sonora',
      // Su horario no está confirmado: el sitio muestra "Horario por confirmar".
      hoursNote: 'Pregunta el horario por WhatsApp',
      hours: [],
    },
  ],
  menu: [
    {
      slug: 'dogos',
      name: 'Dogos',
      items: [
        dogo('Sencillo', 60),
        dogo('Doble', 70),
        dogo('Jumbo', 70),
        dogo('Dogo boneless', 90),
        dogo('Chile dogo', 85),
        dogo('Dogo momia', 85),
        dogo('Momia', 50),
        dogo('Chile winie', 50),
        dogo('Salchicha embarazada', 60),
        dogo('Dogo embarazado', 90),
        dogo('Hot dog triple', 80),
        dogo('Winie rosarito', 15, null),
        dogo('Winie jumbo', 20, null),
      ],
    },
    {
      slug: 'papas',
      name: 'Papas',
      items: [
        { name: 'Orden', price: 60 },
        { name: '½ orden', price: 45 },
        { name: 'Salchipapas', price: 80 },
        { name: 'Papaboneless', price: 95 },
        { name: 'Salchipapa boneless', price: 110 },
        { name: 'Orden de papas sazonadas', price: 75 },
        { name: '½ orden sazonadas', price: 60 },
      ],
    },
    {
      slug: 'boneless',
      name: 'Boneless',
      extrasTitle: 'Salsas',
      extras: ['BBQ', 'Búfalo', 'Cookie', 'Mango habanero', 'Tamarindo habanero'],
      items: [
        { name: 'Orden de boneless', price: 140 },
        { name: 'Porción de boneless', price: 45 },
      ],
    },
    {
      slug: 'ensalada',
      name: 'Ensalada',
      items: [{ name: 'Ensalada', description: 'Winies, lechuga y tomate', price: 70 }],
    },
    {
      slug: 'bebidas',
      name: 'Bebidas',
      items: ['Coca-Cola', 'Peñafiel fresa', 'Manzanita', 'Té Arizona'].map((name) => ({ name, price: 35 })),
    },
  ],
  eventPackages: [
    {
      name: 'Paquete 1',
      includes: 'Lo de la lista',
      prices: { 60: 2200, 80: 2900, 100: 3300, 150: 4950, 200: 6600 },
    },
    {
      name: 'Paquete 2',
      includes: 'Lo de la lista + tocino y chorizo',
      prices: { 60: 2350, 80: 3150, 100: 3800, 150: 5700, 200: 7600 },
    },
    {
      name: 'Paquete 3',
      includes: 'Lo de la lista + tocino, chorizo y papas',
      prices: { 60: 2580, 80: 3440, 100: 4300, 150: 6450, 200: 8600 },
    },
  ],
  eventLists: {
    included: [
      'Pan del día',
      'Salchicha Rosarito con tocino',
      'Mayonesa Wilsey',
      'Tomate',
      'Lechuga',
      'Cebolla guisada',
      'Chiles caribe toreados',
    ],
    bar: [
      'Aguacate',
      'Pepino con crema y elote',
      'Pepinillos',
      'Champiñones',
      'Chiles cascabel en vinagre',
      'Salsa de jalapeño',
      'Cheddar en polvo',
      'Cotija en polvo',
      'Cheddar líquido',
      'Ranch',
      'Chipotle',
      'Catsup',
      'Mostaza',
      'Valentina',
      'Huichol',
      'Soya',
      'Salsa Sonora',
      'Polvo sazonador',
    ],
    extra_cost: ['Platos', 'Servilletas', 'Boletitos', 'Tocino', 'Chorizo', 'Papas'],
    occasion: ['Cumpleaños', 'Graduaciones', 'Fiestas', 'Reuniones', 'Eventos'],
    value: ['Sabor', 'Calidad', 'Buen servicio', 'Paquetes para eventos'],
  },
  // Anticipo, cobertura y con cuánta anticipación se aparta siguen sin confirmar (SPEC §14):
  // no se inventan respuestas, el dueño las captura en el panel.
  events: { photoFile: 'barra-toppings', faq: [] },
  media: [
    {
      file: 'dogo-papas-vapor',
      kind: 'photo',
      width: 720,
      height: 900,
      alt: 'Dogo estilo Sonora con papas a la francesa, recién servido, con el vapor de la plancha detrás',
      caption: 'Recién salido',
      inCarousel: true,
      credit: FOTOGRAFO,
    },
    {
      file: 'plancha-tocino',
      kind: 'photo',
      width: 720,
      height: 900,
      alt: 'Pinzas volteando las salchichas envueltas en tocino sobre la plancha',
      caption: 'Envueltos en tocino',
      inCarousel: true,
      credit: FOTOGRAFO,
    },
    {
      file: 'boneless-papas',
      kind: 'photo',
      width: 900,
      height: 900,
      alt: 'Dos órdenes de boneless bañados en salsa sobre papas a la francesa',
      caption: 'Papaboneless · $95',
      inCarousel: true,
    },
    {
      file: 'entrega-dogo',
      kind: 'photo',
      width: 720,
      height: 900,
      alt: 'Un dogo con chile güero asado y papas pasa de la mano del cocinero a las manos del cliente',
      caption: 'Directo a tu mano',
      inCarousel: true,
      credit: FOTOGRAFO,
    },
    {
      file: 'cocinero-logo',
      kind: 'photo',
      width: 720,
      height: 900,
      alt: 'El cocinero de El Gustito, con la camiseta del logo, atento a la plancha',
      caption: 'Hecho al momento',
      inCarousel: true,
      credit: FOTOGRAFO,
    },
    {
      file: 'carrito-mural',
      kind: 'photo',
      width: 507,
      height: 900,
      alt: 'El carrito frente al mural pintado a mano',
      caption: 'Frente al mural',
      focus: '50% 55%',
      inCarousel: true,
    },
    {
      file: 'dogo-chile-guero',
      kind: 'photo',
      width: 720,
      height: 900,
      alt: 'Dogo con chile güero asado encima y papas a la francesa, en la mano',
      caption: 'Con su chile güero',
      inCarousel: true,
      credit: FOTOGRAFO,
    },
    {
      file: 'sale-con-papas',
      kind: 'photo',
      width: 720,
      height: 900,
      alt: 'El cocinero, bajo el toldo rojo, sirve un dogo con papas en su charola',
      caption: 'Sale uno con papas',
      inCarousel: true,
      credit: FOTOGRAFO,
    },
    {
      file: 'carrito-dia',
      kind: 'photo',
      width: 900,
      height: 675,
      alt: 'El carrito de El Gustito de día, con su toldo rojo',
      caption: 'El carrito',
      focus: '42% 50%',
      inCarousel: true,
    },
    {
      file: 'equipo-noche',
      kind: 'photo',
      width: 720,
      height: 900,
      alt: 'Dos del equipo de El Gustito trabajando de noche en el carrito, uno con un dogo en la mano',
      caption: 'El equipo',
      inCarousel: true,
      credit: FOTOGRAFO,
    },
    {
      file: 'barra-toppings',
      kind: 'photo',
      width: 507,
      height: 900,
      alt: 'La barra de toppings y salsas para eventos',
      caption: 'La barra de toppings',
      focus: '50% 60%',
      inCarousel: true,
    },
    {
      file: 'logo-camiseta',
      kind: 'photo',
      width: 720,
      height: 900,
      alt: "El logo de Hot Dog's El Gustito en la camiseta negra del equipo",
      caption: 'Hecho con gusto',
      inCarousel: true,
      credit: FOTOGRAFO,
    },
    {
      file: 'dogo-recorte',
      kind: 'photo',
      width: 496,
      height: 700,
      alt: 'Dogo con tocino, lechuga, mayonesa y tocino dorado encima',
    },
    {
      file: 'papas-dogo',
      kind: 'photo',
      width: 720,
      height: 720,
      alt: 'Dogo recién armado sobre una cama de papas a la francesa',
      credit: FOTOGRAFO,
    },
    {
      file: 'carrito-cocinero',
      kind: 'photo',
      width: 720,
      height: 720,
      alt: 'El cocinero en el carrito de noche, bajo el toldo rojo y las luces',
      credit: FOTOGRAFO,
    },
  ],
};
