import { Global, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { UnitOfWorkPort } from '@/shared/application/ports/unit-of-work.port';
import { validateEnv } from '@/shared/infrastructure/config/env';
import { buildDataSourceOptions } from './data-source';
import { DbService, TypeOrmUnitOfWork } from './db.service';
import { configurePgTypes } from './pg-types';

@Global()
@Module({
  imports: [
    TypeOrmModule.forRootAsync({
      useFactory: () => {
        configurePgTypes();
        return buildDataSourceOptions(validateEnv(process.env));
      },
    }),
  ],
  providers: [DbService, { provide: UnitOfWorkPort, useClass: TypeOrmUnitOfWork }],
  exports: [DbService, UnitOfWorkPort],
})
export class DatabaseModule {}
