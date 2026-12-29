/** Una estrella dibujada: llena o vacía (la vacía es solo el contorno, no depende del color). */
export function Estrella({ llena }: { llena: boolean }) {
  return (
    <svg className={`estrella${llena ? ' estrella--llena' : ''}`} viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 2.8l2.8 5.9 6.4.8-4.7 4.4 1.2 6.4L12 17.2l-5.7 3.1 1.2-6.4-4.7-4.4 6.4-.8z" />
    </svg>
  );
}
