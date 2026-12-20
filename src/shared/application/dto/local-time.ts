/** Fechas "ingenuas" del centro: un Date cuyos campos UTC son la hora de pared. */

export function parseLocalDateTime(value: string): Date {
  const normalized = value.trim().replace(' ', 'T');
  const withSeconds = normalized.length === 16 ? `${normalized}:00` : normalized;
  return new Date(`${withSeconds}Z`);
}

/** AAAA-MM-DDTHH:mm:ss (sin zona) */
export function toLocalIso(date: Date): string {
  return date.toISOString().slice(0, 19);
}

/** AAAA-MM-DD HH:mm:ss, formato para parámetros SQL de columnas timestamp */
export function toSqlTimestamp(date: Date): string {
  return date.toISOString().slice(0, 19).replace('T', ' ');
}

export function toLocalDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function addMinutes(date: Date, minutes: number): Date {
  return new Date(date.getTime() + minutes * 60_000);
}

export function addDays(date: Date, days: number): Date {
  return new Date(date.getTime() + days * 86_400_000);
}
