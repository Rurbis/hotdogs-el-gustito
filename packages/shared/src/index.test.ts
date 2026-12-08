import { describe, expect, it } from 'vitest';
import { BUSINESS_TIME_ZONE, BUSINESS_UTC_OFFSET_MINUTES } from './index.ts';

describe('zona horaria del negocio', () => {
  it('es una zona IANA que el runtime reconoce', () => {
    expect(() => new Intl.DateTimeFormat('es-MX', { timeZone: BUSINESS_TIME_ZONE })).not.toThrow();
  });

  it.each(['2026-01-15T12:00:00Z', '2026-07-15T12:00:00Z'])(
    'está en UTC−7 en invierno y en verano (%s)',
    (iso) => {
      const hour = new Intl.DateTimeFormat('en-US', {
        timeZone: BUSINESS_TIME_ZONE,
        hour: 'numeric',
        hourCycle: 'h23',
      }).format(new Date(iso));
      expect(Number(hour)).toBe(12 + BUSINESS_UTC_OFFSET_MINUTES / 60);
    },
  );
});
