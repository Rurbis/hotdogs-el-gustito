/**
 * Cómo se ve el logo fuera de la página: la pestaña del navegador (ícono de 32), la pantalla de
 * inicio del iPhone (ícono de 180) y la imagen que sale al compartir el link. Sirve igual para el logo actual y para uno que se va a subir.
 */
interface Props {
  nombre: string;
  icono32: string;
  icono180: string;
  tarjeta: string;
}

export function Muestras({ nombre, icono32, icono180, tarjeta }: Props) {
  return (
    <div className="muestras" aria-hidden="true">
      <figure className="muestra-icono">
        <span className="pestana">
          <img src={icono32} alt="" width="16" height="16" />
          <span className="pestana__nombre">{nombre}</span>
        </span>
        <figcaption>En la pestaña</figcaption>
      </figure>
      <figure className="muestra-icono">
        <span className="iphone">
          <img src={icono180} alt="" width="60" height="60" />
          <span className="iphone__nombre">{nombre}</span>
        </span>
        <figcaption>En el cel</figcaption>
      </figure>
      <figure className="muestra-icono">
        <img className="tarjeta-link" src={tarjeta} alt="" width="1200" height="630" />
        <figcaption>Al compartir tu link</figcaption>
      </figure>
    </div>
  );
}
