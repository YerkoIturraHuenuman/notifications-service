import { Injectable } from '@nestjs/common';
import { toLocalIso } from '@/shared/application/dto/local-time';
import { ClockPort } from '@/shared/application/ports/clock.port';
import { UnitOfWorkPort } from '@/shared/application/ports/unit-of-work.port';
import { ReminderNotFoundError, ReminderAlreadySentError } from '../../domain/errors/reminder-errors';
import { ReminderChannelPort } from '../../domain/ports/reminder-channel.port';
import { RemindersRepositoryPort } from '../../domain/ports/reminders-repository.port';

@Injectable()
export class SendReminderUseCase {
  constructor(
    private readonly reminders: RemindersRepositoryPort,
    private readonly channel: ReminderChannelPort,
    private readonly unitOfWork: UnitOfWorkPort,
    private readonly clock: ClockPort,
  ) {}

  async execute(id: number, userId: string) {
    return this.unitOfWork.run(async () => {
      const r = await this.reminders.getForUpdate(id);
      if (!r) throw new ReminderNotFoundError(id);
      if (r.status === 'sent') throw new ReminderAlreadySentError(id);

      const { channel, reference } = await this.channel.send(r);
      const sent = await this.reminders.markSent(id, channel, reference, this.clock.now(), userId);
      return {
        id: sent.id,
        appointmentId: sent.appointmentId,
        status: sent.status,
        channel: sent.channel,
        reference: sent.deliveryReference,
        sentAt: sent.sentAt && toLocalIso(sent.sentAt),
        sentBy: sent.sentBy,
      };
    });
  }
}
