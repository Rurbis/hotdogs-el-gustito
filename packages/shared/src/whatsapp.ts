import { formatPesos } from './money.ts';
import type { EventQuote } from './quote.ts';

const GREETING = '¡Hola, El Gustito!';

/** Número en el formato de wa.me: 52 + 10 dígitos, sin espacios ni signos. */
export function normalizePhone(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  return digits.length === 10 ? `52${digits}` : digits;
}

/** Link que abre el chat, con el mensaje ya escrito si se pasa uno. */
export function whatsappLink(phone: string, text?: string): string {
  const base = `https://wa.me/${normalizePhone(phone)}`;
  return text ? `${base}?text=${encodeURIComponent(text)}` : base;
}

export function orderMessage(options: { branch?: string } = {}): string {
  return options.branch
    ? `${GREETING} Quiero hacer un pedido en ${options.branch}.`
    : `${GREETING} Quiero hacer un pedido.`;
}

export function eventMessage({ eventPackage, quantity, total }: EventQuote): string {
  return `${GREETING} Quiero cotizar un evento: ${eventPackage.name} (${eventPackage.includes.toLowerCase()}) para ${quantity} dogos, ${formatPesos(total)}. ¿Tienen fecha disponible?`;
}
