import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';
import { DbService } from '../database/prisma/db.service';

@ApiExcludeController()
@Controller('health')
export class HealthController {
  constructor(private readonly db: DbService) {}

  /** Liveness: el proceso responde. */
  @Get('live')
  live() {
    return { status: 'ok' };
  }

  /** Readiness: además la base de datos responde. */
  @Get('ready')
  async ready() {
    if (!(await this.db.ping(1500))) {
      throw new ServiceUnavailableException({ status: 'error', details: { database: { status: 'down' } } });
    }
    return { status: 'ok', details: { database: { status: 'up' } } };
  }
}
