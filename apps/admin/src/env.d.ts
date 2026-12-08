/// <reference types="astro/client" />

declare namespace App {
  interface Locals {
    /** Quién entró al panel; lo pone src/middleware.ts después de verificar el JWT de Access. */
    usuario: import('./lib/acceso').Usuario;
  }
}
