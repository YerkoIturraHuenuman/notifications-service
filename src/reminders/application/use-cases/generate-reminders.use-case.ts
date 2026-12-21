import { Injectable } from '@nestjs/common';
import { parseLocalDateTime, toLocalDate } from '@/shared/application/dto/local-time';
import { ClockPort } from '@/shared/application/ports/clock.port';
import { RemindersRepositoryPort } from '../../domain/ports/reminders-repository.port';
import { GenerateRemindersBody } from '../dto/reminders.dto';

@Injectable()
export class GenerateRemindersUseCase {
  constructor(
    private readonly reminders: RemindersRepositoryPort,
    private readonly clock: ClockPort,
  ) {}

  async execute(body: GenerateRemindersBody) {
    const batch = body.appointments.map((c) => {
      const appointmentStartsAt = parseLocalDateTime(c.startsAt);
      return {
        appointmentId: c.appointmentId,
        patientId: c.patientId,
        identifierType: c.identifierType,
        centerId: body.centerId,
        appointmentDate: toLocalDate(appointmentStartsAt),
        appointmentStartsAt,
        professional: c.professional,
        specialty: c.specialty,
        room: c.room,
        noShows90d: c.noShows90d,
        noShowRisk: c.noShowRisk,
      };
    });
    const result = await this.reminders.upsertBatch(batch, this.clock.now());
    return { received: batch.length, ...result };
  }
}
