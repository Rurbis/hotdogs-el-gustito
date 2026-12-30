import { join } from 'node:path';

export const SITIO = 'http://localhost:4340';
export const PANEL = 'http://localhost:4341';

/** Base, fotos y pase de las pruebas: aparte de lo local de cada quien. No va al repo. */
export const ESTADO = join(import.meta.dirname, '.estado');
/** El JWT de Access que firma servidores.ts. Solo lo acepta el panel que abre ese mismo proceso. */
export const PASE = join(ESTADO, 'pase.txt');
