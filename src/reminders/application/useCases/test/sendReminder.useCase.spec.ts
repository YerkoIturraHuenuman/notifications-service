import { Reminder } from '../../../domain/entities/reminder.entity';
import { ReminderNotFoundError, ReminderAlreadySentError } from '../../../domain/errors/reminderErrors';
import { RemindersRepositoryPort } from '../../../domain/ports/remindersRepository.port';
import { SendReminderUseCase } from '../sendReminder.useCase';
import { base, channel, uow, clock } from '../../fixtures/sendReminder.useCase.fixtures';

class RepoFake extends RemindersRepositoryPort {
  constructor(public current: Reminder | null) { super(); }
  async upsertBatch() { return { created: 0, updated: 0, skippedBySent: 0 }; }
  async list() { return { items: [], total: 0 }; }
  async getForUpdate() { return this.current; }
  async markSent(_id: number, channel: string, reference: string, at: Date, por: string) {
    this.current = { ...this.current!, status: 'sent', channel, deliveryReference: reference, sentAt: at, sentBy: por };
    return this.current;
  }
}

describe('SendReminderUseCase', () => {
  it('marks the reminder as sent with channel, reference and who sent it', async () => {
    const uc = new SendReminderUseCase(new RepoFake({ ...base }), channel, uow, clock);
    expect(await uc.execute(1, 'USR-01')).toMatchObject({
      status: 'sent', channel: 'simulated', reference: 'SIM-CIT-1', sentBy: 'USR-01', sentAt: '2026-12-16T12:00:00',
    });
  });

  it('does not send the same reminder twice', async () => {
    const send = jest.fn(channel.send);
    const uc = new SendReminderUseCase(new RepoFake({ ...base, status: 'sent' }), { send }, uow, clock);
    await expect(uc.execute(1, 'USR-01')).rejects.toBeInstanceOf(ReminderAlreadySentError);
    expect(send).not.toHaveBeenCalled();
  });

  it('non-existent reminder', async () => {
    const uc = new SendReminderUseCase(new RepoFake(null), channel, uow, clock);
    await expect(uc.execute(9, 'USR-01')).rejects.toBeInstanceOf(ReminderNotFoundError);
  });
});
