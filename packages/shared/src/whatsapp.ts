import { formatCantidad, formatPesos } from './money.ts';
import type { EventQuote } from './quote.ts';

const GREETING = '¡Hola, El Gustito!';

/** Número en el formato de wa.me: 52 + 10 dígitos, sin espacios ni signos. */
export function normalizePhone(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  return digits.length === 10 ? `52${digits}` : digits;
}

/** Como se dicta en México: "662 173 1333". Un número que no es de 10 dígitos se deja igual. */
export function displayPhone(phone: string): string {
  const digits = normalizePhone(phone);
  const local = digits.startsWith('52') && digits.length === 12 ? digits.slice(2) : null;
  return local ? `${local.slice(0, 3)} ${local.slice(3, 6)} ${local.slice(6)}` : phone;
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

/** Para "Servicio a domicilio": el área es limitada, así que primero se pregunta. */
export function deliveryMessage(): string {
  return `${GREETING} ¿Llegan a domicilio hasta mi colonia?`;
}

export function eventMessage({ eventPackage, quantity, total }: EventQuote): string {
  return `${GREETING} Quiero cotizar un evento: ${eventPackage.name} (${eventPackage.includes.toLowerCase()}) para ${formatCantidad(quantity)} dogos, ${formatPesos(total)}. ¿Tienen fecha disponible?`;
}
