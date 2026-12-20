import { Global, Module } from '@nestjs/common';
import { TerminusModule } from '@nestjs/terminus';
import { ClockPort } from '@/shared/application/ports/clock.port';
import { clockProvider } from './clock.providers';
import { HealthController } from './health.controller';

@Global()
@Module({
  imports: [TerminusModule],
  controllers: [HealthController],
  providers: [clockProvider],
  exports: [ClockPort],
})
export class SharedModule {}
