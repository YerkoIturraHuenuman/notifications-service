import { Module } from '@nestjs/common';
import { SendReminderUseCase } from './application/use-cases/send-reminder.use-case';
import { GenerateRemindersUseCase } from './application/use-cases/generate-reminders.use-case';
import { ListRemindersUseCase } from './application/use-cases/list-reminders.use-case';
import { ReminderChannelPort } from './domain/ports/reminder-channel.port';
import { RemindersRepositoryPort } from './domain/ports/reminders-repository.port';
import { RemindersController } from './infrastructure/controllers/reminders.controller';
import { RemindersRepository } from './infrastructure/repositories/reminders.repository';
import { SimulatedChannelService } from './infrastructure/services/simulated-channel.service';

@Module({
  controllers: [RemindersController],
  providers: [
    GenerateRemindersUseCase,
    ListRemindersUseCase,
    SendReminderUseCase,
    { provide: RemindersRepositoryPort, useClass: RemindersRepository },
    { provide: ReminderChannelPort, useClass: SimulatedChannelService },
  ],
})
export class RemindersModule {}
