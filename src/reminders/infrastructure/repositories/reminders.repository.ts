import { Injectable } from '@nestjs/common';
import { DbService } from '@/shared/infrastructure/database/prisma/db.service';
import type { Reminder as ReminderRow } from '@/shared/infrastructure/database/prisma/generated/client';
import { ReminderStatus, NewReminder, Reminder } from '../../domain/entities/reminder.entity';
import { RemindersRepositoryPort } from '../../domain/ports/reminders-repository.port';

const toIsoDate = (d: Date): string => d.toISOString().slice(0, 10);
const toDbDate = (date: string): Date => new Date(`${date}T00:00:00Z`);

const map = (r: ReminderRow): Reminder => ({
  id: Number(r.id),
  appointmentId: r.appointmentId,
  patientId: r.patientId,
  identifierType: r.identifierType,
  centerId: r.centerId,
  appointmentDate: toIsoDate(r.appointmentDate),
  appointmentStartsAt: r.appointmentStartsAt,
  professional: r.professional,
  specialty: r.specialty,
  room: r.room,
  noShows90d: r.noShows90d,
  noShowRisk: r.noShowRisk,
  status: r.status as ReminderStatus,
  channel: r.channel,
  deliveryReference: r.deliveryReference,
  createdAt: r.createdAt,
  sentAt: r.sentAt,
  sentBy: r.sentBy,
});

const toRow = (r: NewReminder, createdAt: Date) => ({
  appointmentId: r.appointmentId,
  patientId: r.patientId,
  identifierType: r.identifierType,
  centerId: r.centerId,
  appointmentDate: toDbDate(r.appointmentDate),
  appointmentStartsAt: r.appointmentStartsAt,
  professional: r.professional,
  specialty: r.specialty,
  room: r.room,
  noShows90d: r.noShows90d,
  noShowRisk: r.noShowRisk,
  createdAt,
});

@Injectable()
export class RemindersRepository extends RemindersRepositoryPort {
  constructor(private readonly db: DbService) {
    super();
  }

  async upsertBatch(batch: NewReminder[], createdAt: Date) {
    return this.db.inTransaction(async (tx) => {
      const existing = new Map(
        (
          await tx.reminder.findMany({
            where: { appointmentId: { in: batch.map((r) => r.appointmentId) } },
            select: { appointmentId: true, status: true },
          })
        ).map((e) => [e.appointmentId, e.status]),
      );

      const toCreate = batch.filter((r) => !existing.has(r.appointmentId));
      const { count: created } = await tx.reminder.createMany({
        data: toCreate.map((r) => toRow(r, createdAt)),
        skipDuplicates: true,
      });

      const pending = batch.filter((r) => existing.get(r.appointmentId) === 'pending');
      for (const r of pending) {
        await tx.reminder.updateMany({
          where: { appointmentId: r.appointmentId, status: 'pending' },
          data: {
            noShows90d: r.noShows90d,
            noShowRisk: r.noShowRisk,
            appointmentStartsAt: r.appointmentStartsAt,
            appointmentDate: toDbDate(r.appointmentDate),
            professional: r.professional,
            specialty: r.specialty,
            room: r.room,
          },
        });
      }
      const skippedBySent = batch.length - toCreate.length - pending.length;
      return { created, updated: pending.length, skippedBySent };
    });
  }

  async list(
    filter: { centerId: string; date: string; status?: ReminderStatus; search?: string },
    limit: number,
    offset: number,
  ) {
    const base = { centerId: filter.centerId, appointmentDate: toDbDate(filter.date), ...(filter.status && { status: filter.status }) };
    const search = filter.search?.trim();
    const contains = (value: string) => ({ contains: value, mode: 'insensitive' as const });
    const where = search
      ? {
          ...base,
          OR: [
            { patientId: contains(search) },
            { appointmentId: contains(search) },
            { professional: contains(search) },
            { specialty: contains(search) },
            { room: contains(search) },
          ],
        }
      : base;
    const orderBy = [{ noShows90d: 'desc' as const }, { appointmentStartsAt: 'asc' as const }, { appointmentId: 'asc' as const }];
    const client = this.db.client;
    const [rows, total, ranking] = await Promise.all([
      client.reminder.findMany({ where, orderBy, take: limit, skip: offset }),
      client.reminder.count({ where }),
      search ? client.reminder.findMany({ where: base, orderBy, select: { id: true } }) : Promise.resolve(null),
    ]);
    const positions = ranking && new Map(ranking.map((r, i) => [r.id, i + 1]));
    return { total, items: rows.map((f, i) => ({ ...map(f), position: positions?.get(f.id) ?? offset + i + 1 })) };
  }

  async getForUpdate(id: number): Promise<Reminder | null> {
    const row = await this.db.client.reminder.findUnique({ where: { id } });
    return row ? map(row) : null;
  }

  async markSent(id: number, channel: string, reference: string, at: Date, por: string): Promise<Reminder> {
    const row = await this.db.client.reminder.update({
      where: { id },
      data: { status: 'sent', channel, deliveryReference: reference, sentAt: at, sentBy: por },
    });
    return map(row);
  }
}
