/**
 * El principio de un MP4 armado a mano, para probar medidas, duraciones y formatos raros sin
 * guardar un archivo por cada caso. El de verdad está en datos/video-chico.mp4 (barras de prueba).
 */
interface Opciones {
  ancho?: number;
  alto?: number;
  segundos?: number;
  /** Las 4 letras del formato: `avc1` es H.264 y `hvc1`, el HEVC del iPhone. */
  codec?: string;
  /** Grabado de lado y marcado para girarse, como lo hacen los cel. */
  girado?: boolean;
  /** Los datos al final, como sale de la cámara. */
  datosAlFinal?: boolean;
  /** Lo que ocupa la imagen, para que pese lo que haga falta. */
  relleno?: number;
}

const unir = (...partes: Uint8Array[]) => {
  const todo = new Uint8Array(partes.reduce((suma, p) => suma + p.length, 0));
  let desde = 0;
  for (const parte of partes) {
    todo.set(parte, desde);
    desde += parte.length;
  }
  return todo;
};

function caja(tipo: string, ...contenido: Uint8Array[]): Uint8Array {
  const cabeza = new Uint8Array(8);
  const cuerpo = unir(...contenido);
  new DataView(cabeza.buffer).setUint32(0, 8 + cuerpo.length);
  cabeza.set(new TextEncoder().encode(tipo), 4);
  return unir(cabeza, cuerpo);
}

/** `largo` bytes en cero con algunos números de 32 bits puestos en su lugar. */
function campos(largo: number, valores: Record<number, number>): Uint8Array {
  const bytes = new Uint8Array(largo);
  const vista = new DataView(bytes.buffer);
  for (const [lugar, valor] of Object.entries(valores)) vista.setUint32(Number(lugar), valor);
  return bytes;
}

export function mp4({
  ancho = 720,
  alto = 1280,
  segundos = 10,
  codec = 'avc1',
  girado = false,
  datosAlFinal = false,
  relleno = 1000,
}: Opciones = {}): Uint8Array<ArrayBuffer> {
  const texto = (t: string) => new TextEncoder().encode(t);
  const UNO = 0x00010000;
  const matriz: Record<number, number> = girado ? { 44: UNO, 52: 0xffff0000 } : { 40: UNO, 56: UNO };
  const muestra = campos(78, {});
  new DataView(muestra.buffer).setUint16(24, ancho);
  new DataView(muestra.buffer).setUint16(26, alto);

  const ftyp = caja('ftyp', texto('isom'), new Uint8Array(4), texto('isomavc1'));
  const moov = caja(
    'moov',
    caja('mvhd', campos(100, { 12: 1000, 16: Math.round(segundos * 1000) })),
    // Una pista de sonido antes: la del video no siempre es la primera.
    caja('trak', caja('mdia', caja('hdlr', new Uint8Array(8), texto('soun'), new Uint8Array(13)))),
    caja(
      'trak',
      caja('tkhd', campos(84, matriz)),
      caja(
        'mdia',
        caja('hdlr', new Uint8Array(8), texto('vide'), new Uint8Array(13)),
        caja('minf', caja('stbl', caja('stsd', campos(8, { 4: 1 }), caja(codec, muestra)))),
      ),
    ),
  );
  const mdat = caja('mdat', new Uint8Array(relleno));
  return new Uint8Array(datosAlFinal ? unir(ftyp, mdat, moov) : unir(ftyp, moov, mdat));
}
