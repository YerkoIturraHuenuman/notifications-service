export type EstadoRecordatorio = 'pendiente' | 'enviado';

export interface Recordatorio {
  id: number;
  citaId: string;
  pacienteId: string;
  tipoIdentificador: number;
  centroId: string;
  fechaCita: string;
  inicioCita: Date;
  profesional: string;
  especialidad: string;
  box: string;
  inasistencias90d: number;
  riesgoInasistencia: boolean;
  estado: EstadoRecordatorio;
  canal: string | null;
  referenciaEnvio: string | null;
  creadoEn: Date;
  enviadoEn: Date | null;
  enviadoPor: string | null;
}

export type NuevoRecordatorio = Pick<
  Recordatorio,
  | 'citaId' | 'pacienteId' | 'tipoIdentificador' | 'centroId' | 'fechaCita' | 'inicioCita'
  | 'profesional' | 'especialidad' | 'box' | 'inasistencias90d' | 'riesgoInasistencia'
>;

/**
 * Orden de contacto: a quién recordar primero según su riesgo de inasistencia.
 * Más inasistencias recientes primero; a igual riesgo, la cita más próxima; luego por cita para ser estable.
 * Es la especificación; en la base el mismo criterio lo resuelve `recordatorios_cola_idx`.
 */
export function compararPorRiesgo(
  a: Pick<Recordatorio, 'inasistencias90d' | 'inicioCita' | 'citaId'>,
  b: Pick<Recordatorio, 'inasistencias90d' | 'inicioCita' | 'citaId'>,
): number {
  return (
    b.inasistencias90d - a.inasistencias90d ||
    a.inicioCita.getTime() - b.inicioCita.getTime() ||
    a.citaId.localeCompare(b.citaId)
  );
}

export function priorizar<T extends Pick<Recordatorio, 'inasistencias90d' | 'inicioCita' | 'citaId'>>(
  recordatorios: readonly T[],
): T[] {
  return [...recordatorios].sort(compararPorRiesgo);
}

/** Texto para la secretaria: por qué esta persona va en este lugar de la cola. */
export function explicarPrioridad(r: Pick<Recordatorio, 'inasistencias90d' | 'riesgoInasistencia'>): string {
  if (r.riesgoInasistencia) return `Riesgo de inasistencia: ${r.inasistencias90d} inasistencias en los últimos 90 días.`;
  if (r.inasistencias90d === 1) return '1 inasistencia en los últimos 90 días.';
  return 'Sin inasistencias en los últimos 90 días.';
}
