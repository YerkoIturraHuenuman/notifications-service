import { AsyncLocalStorage } from 'node:async_hooks';
import { Injectable } from '@nestjs/common';
import { UnitOfWorkPort } from '@/shared/application/ports/unit-of-work.port';
import { Prisma } from './generated/client';
import { PrismaService } from './prisma.service';

type Cliente = Prisma.TransactionClient;
const transactionStorage = new AsyncLocalStorage<Cliente>();

/** Prisma devuelve BigInt (count, bigserial) y Decimal (sum, round): el dominio trabaja con number. */
function normalizar<T>(valor: T): T {
  if (typeof valor === 'bigint') return Number(valor) as T;
  if (Prisma.Decimal.isDecimal(valor)) return (valor as Prisma.Decimal).toNumber() as T;
  if (Array.isArray(valor)) return valor.map(normalizar) as T;
  if (valor && typeof valor === 'object' && !(valor instanceof Date)) {
    return Object.fromEntries(Object.entries(valor).map(([k, v]) => [k, normalizar(v)])) as T;
  }
  return valor;
}

/**
 * Único punto de acceso a la base. `client` es el cliente de Prisma (o la transacción en curso dentro de
 * `UnitOfWork.run`); `query` es la salida de emergencia para lo que Prisma no expresa (bloqueos FOR UPDATE,
 * upserts por lote, funciones de ventana), siempre con parámetros enlazados.
 */
@Injectable()
export class DbService {
  constructor(private readonly prisma: PrismaService) {}

  get client(): Cliente {
    return transactionStorage.getStore() ?? this.prisma;
  }

  async query<T = Record<string, any>>(sql: string, params: unknown[] = []): Promise<T[]> {
    const filas = await this.client.$queryRawUnsafe<T[]>(sql, ...params);
    return normalizar(filas);
  }

  async queryOne<T = Record<string, any>>(sql: string, params: unknown[] = []): Promise<T | null> {
    const filas = await this.query<T>(sql, params);
    return filas[0] ?? null;
  }

  /** Para el readiness: responde si la base contesta dentro del tiempo dado. */
  async ping(timeoutMs: number): Promise<boolean> {
    try {
      await Promise.race([
        this.prisma.$queryRaw`SELECT 1`,
        new Promise((_, rechazar) => setTimeout(() => rechazar(new Error('timeout')), timeoutMs)),
      ]);
      return true;
    } catch {
      return false;
    }
  }
}

@Injectable()
export class PrismaUnitOfWork extends UnitOfWorkPort {
  constructor(private readonly prisma: PrismaService) {
    super();
  }

  run<T>(work: () => Promise<T>): Promise<T> {
    if (transactionStorage.getStore()) return work(); // ya estamos dentro de una transacción
    return this.prisma.$transaction((tx) => transactionStorage.run(tx, work), { maxWait: 5000, timeout: 15000 });
  }
}
