/**
 * Reloj del centro. `now()` devuelve un Date cuyos campos UTC son la hora de pared
 * del centro (hora "ingenua"), igual que se guardan las columnas `timestamp` en Postgres.
 */
export abstract class ClockPort {
  abstract now(): Date;
}
