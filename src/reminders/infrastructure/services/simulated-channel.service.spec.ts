import { base } from '../../application/fixtures/send-reminder.use-case.fixtures';
import { SimulatedChannelService } from './simulated-channel.service';

describe('SimulatedChannelService', () => {
  it('does not contact anyone and returns a reference per appointment', async () => {
    const service = new SimulatedChannelService();
    jest.spyOn((service as any).logger, 'log').mockImplementation(() => undefined);
    expect(await service.send(base)).toEqual({ channel: 'simulated', reference: 'SIM-CIT-1' });
  });
});
