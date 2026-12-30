# ADR 0007 · Las pruebas de navegador corren contra los Workers compilados

- **Estado:** aceptada
- **Fecha:** 2026-12-29

## Contexto

La lógica (horarios, cotizador, mensajes de WhatsApp, validación) ya tenía pruebas. Faltaba revisar lo que ve la gente: que un pedido se arme y que un precio cambiado en el panel salga en la página. Eso cruza dos Workers, una base, un almacén de fotos y Cloudflare Access.

El atajo para entrar al panel sin Access solo existe en `astro dev` ([ADR 0002](0002-access.md)). Probar así dejaría fuera justo lo que se publica.

## Decisión

1. **[`e2e/servidores.ts`](../../e2e/servidores.ts) abre los dos Workers ya compilados** en Miniflare, sobre una base nueva con datos de demostración. No toca Cloudflare ni la base local de quien desarrolla.
2. **Access se simula, no se salta.** El script firma un JWT con llaves de un solo uso y contesta las llaves públicas en lugar de Cloudflare. El panel lo verifica como en producción, y una prueba revisa que sin él no abra.
3. **Playwright recorre lo que importa** ([`e2e/`](../../e2e/)): ver el menú, armar un pedido, cotizar un evento, cambiar un precio y subir una foto. Va primero en tamaño de celular. En cada pantalla revisa también accesibilidad (axe) y que nada se salga por los lados.
4. **Nada sale a internet.** WhatsApp se contesta en la prueba y se revisa el mensaje que habría llegado.
5. **[GitHub Actions](../../.github/workflows/ci.yml) corre cuatro trabajos a la vez** en cada PR y en cada push a `main`: código, panel, recorridos y Lighthouse. Lighthouse falla por debajo de 90 en rendimiento, 95 en accesibilidad y buenas prácticas, o 100 en SEO.
6. **La CI no tiene secretos ni permiso de escritura**, y sus acciones van fijadas a un commit exacto.

## Consecuencias

- ✅ La primera corrida encontró tres fallas que las pruebas de lógica no podían ver: fotos que tapaban los botones en laptops de pantalla baja, un título con poco contraste y una tira de fotos que no se podía recorrer con el teclado.
- ✅ El clon de cualquiera corre las mismas pruebas, sin cuentas ni llaves.
- ⚠️ **La CI avisa, pero no detiene la publicación.** Cloudflare publica cada push a `main` por su cuenta. Para que la CI sea requisito hay que trabajar con ramas y proteger `main` en GitHub.
- ⚠️ **`npm audit` solo falla con vulnerabilidades críticas.** Las seis que marca hoy vienen de `svgo`, que Astro usa al compilar los SVG del propio repo y que no llega al Worker. Se quitan cuando Astro lo actualice.
- ⚠️ Se prueba en Chrome. Safari y los celulares de verdad se revisan a mano.
