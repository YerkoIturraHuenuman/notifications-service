import { Injectable, Logger } from '@nestjs/common';
import { Reminder } from '../../domain/entities/reminder.entity';
import { ReminderChannelPort } from '../../domain/ports/reminder-channel.port';

@Injectable()
export class SimulatedChannelService extends ReminderChannelPort {
  private readonly logger = new Logger(SimulatedChannelService.name);

  async send(r: Reminder): Promise<{ channel: string; reference: string }> {
    const reference = `SIM-${r.appointmentId}`;
    this.logger.log(`Simulated reminder ${reference} for appointment ${r.appointmentId}`);
    return { channel: 'simulated', reference };
  }
}
