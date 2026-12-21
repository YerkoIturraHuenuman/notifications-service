export type ReminderStatus = 'pending' | 'sent';

export interface Reminder {
  id: number;
  appointmentId: string;
  patientId: string;
  identifierType: number;
  centerId: string;
  appointmentDate: string;
  appointmentStartsAt: Date;
  professional: string;
  specialty: string;
  room: string;
  noShows90d: number;
  noShowRisk: boolean;
  status: ReminderStatus;
  channel: string | null;
  deliveryReference: string | null;
  createdAt: Date;
  sentAt: Date | null;
  sentBy: string | null;
}

export type NewReminder = Pick<
  Reminder,
  | 'appointmentId' | 'patientId' | 'identifierType' | 'centerId' | 'appointmentDate' | 'appointmentStartsAt'
  | 'professional' | 'specialty' | 'room' | 'noShows90d' | 'noShowRisk'
>;

export function compareByRisk(
  a: Pick<Reminder, 'noShows90d' | 'appointmentStartsAt' | 'appointmentId'>,
  b: Pick<Reminder, 'noShows90d' | 'appointmentStartsAt' | 'appointmentId'>,
): number {
  return (
    b.noShows90d - a.noShows90d ||
    a.appointmentStartsAt.getTime() - b.appointmentStartsAt.getTime() ||
    a.appointmentId.localeCompare(b.appointmentId)
  );
}

export function prioritize<T extends Pick<Reminder, 'noShows90d' | 'appointmentStartsAt' | 'appointmentId'>>(
  reminders: readonly T[],
): T[] {
  return [...reminders].sort(compareByRisk);
}

export function explainPriority(r: Pick<Reminder, 'noShows90d' | 'noShowRisk'>): string {
  if (r.noShowRisk) return `Riesgo de inasistencia: ${r.noShows90d} inasistencias en los últimos 90 días.`;
  if (r.noShows90d === 1) return '1 inasistencia en los últimos 90 días.';
  return 'Sin inasistencias en los últimos 90 días.';
}
