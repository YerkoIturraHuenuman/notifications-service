import { Injectable } from '@nestjs/common';
import { PageDto } from '@/shared/application/dto/page.dto';
import { toLocalIso } from '@/shared/application/dto/localTime';
import { ReminderRules } from '../../domain/rules/reminder.rules';
import { RemindersRepositoryPort } from '../../domain/ports/remindersRepository.port';
import { ListRemindersQuery, ReminderDto } from '../dto/reminders.dto';

@Injectable()
export class ListRemindersUseCase {
  constructor(private readonly reminders: RemindersRepositoryPort) {}

  async execute(q: ListRemindersQuery): Promise<PageDto<ReminderDto>> {
    const pageSize = q.pageSize ?? 50;
    const page = q.page ?? 1;
    const { items, total } = await this.reminders.list(
      { centerId: q.centerId, date: q.date, status: q.status, search: q.search },
      pageSize,
      (page - 1) * pageSize,
    );
    return {
      total,
      page,
      pageSize,
      items: items.map((r) => ({
        id: r.id,
        position: r.position,
        appointmentId: r.appointmentId,
        patientId: r.patientId,
        appointmentStartsAt: toLocalIso(r.appointmentStartsAt),
        professional: r.professional,
        specialty: r.specialty,
        room: r.room,
        noShows90d: r.noShows90d,
        noShowRisk: r.noShowRisk,
        reason: ReminderRules.explainPriority(r),
        status: r.status,
        channel: r.channel,
        sentAt: r.sentAt && toLocalIso(r.sentAt),
        sentBy: r.sentBy,
      })),
    };
  }
}
