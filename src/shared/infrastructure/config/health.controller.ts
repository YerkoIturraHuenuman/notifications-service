import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';
import { Public } from '../interceptors/guards/public.decorator';
import { DbService } from '../database/prisma/db.service';

@Public()
@ApiExcludeController()
@Controller('health')
export class HealthController {
  constructor(private readonly db: DbService) {}

  @Get('live')
  live() {
    return { status: 'ok' };
  }

  @Get('ready')
  async ready() {
    if (!(await this.db.ping(1500))) {
      throw new ServiceUnavailableException({ status: 'error', details: { database: { status: 'down' } } });
    }
    return { status: 'ok', details: { database: { status: 'up' } } };
  }
}
