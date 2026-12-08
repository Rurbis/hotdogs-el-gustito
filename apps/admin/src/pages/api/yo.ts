import type { APIRoute } from 'astro';

/** Quién está usando el panel. Sirve para comprobar que el acceso funciona (ver test/acceso.test.ts). */
export const GET: APIRoute = ({ locals }) => Response.json({ email: locals.usuario.email });
