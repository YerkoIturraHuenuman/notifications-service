import { types } from 'pg';

/**
 * - timestamp (1114): hora de pared del centro -> Date con campos UTC (sin depender de la TZ del proceso).
 * - date (1082): se mantiene como string AAAA-MM-DD.
 * - int8 (20): count(*) y bigserial llegan como number (rango seguro para este dominio).
 */
export function configurePgTypes(): void {
  types.setTypeParser(1114, (v: string) => new Date(`${v.replace(' ', 'T')}Z`));
  types.setTypeParser(1082, (v: string) => v);
  types.setTypeParser(20, (v: string) => Number(v));
}
