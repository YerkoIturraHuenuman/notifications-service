import { AsyncLocalStorage } from 'node:async_hooks';
import { Injectable } from '@nestjs/common';
import { DataSource, EntityManager } from 'typeorm';
import { UnitOfWorkPort } from '@/shared/application/ports/unit-of-work.port';

const transactionStorage = new AsyncLocalStorage<EntityManager>();

/** Punto único de acceso a SQL. Dentro de `UnitOfWork.run` usa la transacción en curso. */
@Injectable()
export class DbService {
  constructor(private readonly dataSource: DataSource) {}

  async query<T = Record<string, any>>(sql: string, params: unknown[] = []): Promise<T[]> {
    const manager = transactionStorage.getStore() ?? this.dataSource.manager;
    return manager.query(sql, params) as Promise<T[]>;
  }

  async queryOne<T = Record<string, any>>(sql: string, params: unknown[] = []): Promise<T | null> {
    const rows = await this.query<T>(sql, params);
    return rows[0] ?? null;
  }
}

@Injectable()
export class TypeOrmUnitOfWork extends UnitOfWorkPort {
  constructor(private readonly dataSource: DataSource) {
    super();
  }

  run<T>(work: () => Promise<T>): Promise<T> {
    if (transactionStorage.getStore()) return work(); // ya estamos dentro de una transacción
    return this.dataSource.transaction((manager) => transactionStorage.run(manager, work));
  }
}
