import { AsyncLocalStorage } from 'node:async_hooks';
import { Injectable } from '@nestjs/common';
import { UnitOfWorkPort } from '@/shared/application/ports/unit-of-work.port';
import { Prisma } from './generated/client';
import { PrismaService } from './prisma.service';

type Cliente = Prisma.TransactionClient;
const transactionStorage = new AsyncLocalStorage<Cliente>();

const REINTENTOS_SERIALIZACION = 6;
const espera = (ms: number) => new Promise((resolver) => setTimeout(resolver, ms));
/** P2034: Postgres abortó la transacción por conflicto de serialización o interbloqueo; se puede repetir entera. */
const esConflictoDeSerializacion = (e: unknown): boolean => (e as { code?: string })?.code === 'P2034';

/** Único punto de acceso a la base: el cliente de Prisma (o la transacción en curso dentro de `UnitOfWork.run`). */
@Injectable()
export class DbService {
  constructor(private readonly prisma: PrismaService) {}

  get client(): Cliente {
    return transactionStorage.getStore() ?? this.prisma;
  }

  /** Atómico: reutiliza la transacción en curso o abre una. */
  async enTransaccion<T>(work: (tx: Cliente) => Promise<T>): Promise<T> {
    const actual = transactionStorage.getStore();
    return actual ? work(actual) : this.prisma.$transaction(work);
  }

  /** Para el readiness: responde si la base contesta dentro del tiempo dado. */
  async ping(timeoutMs: number): Promise<boolean> {
    try {
      await Promise.race([
        this.prisma.recordatorio.findFirst({ select: { id: true } }),
        new Promise((_, rechazar) => setTimeout(() => rechazar(new Error('timeout')), timeoutMs)),
      ]);
      return true;
    } catch {
      return false;
    }
  }
}

/**
 * Unidad de trabajo en aislamiento SERIALIZABLE: sin bloqueos manuales (Prisma no tiene FOR UPDATE), la base
 * detecta que dos transacciones se pisan, aborta una y aquí se repite entera (lee de nuevo y decide de nuevo).
 */
@Injectable()
export class PrismaUnitOfWork extends UnitOfWorkPort {
  constructor(private readonly prisma: PrismaService) {
    super();
  }

  async run<T>(work: () => Promise<T>): Promise<T> {
    if (transactionStorage.getStore()) return work(); // ya estamos dentro de una transacción
    for (let intento = 1; ; intento++) {
      try {
        return await this.prisma.$transaction((tx) => transactionStorage.run(tx, work), {
          isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
          maxWait: 5000,
          timeout: 15000,
        });
      } catch (error) {
        if (!esConflictoDeSerializacion(error) || intento >= REINTENTOS_SERIALIZACION) throw error;
        await espera(10 * intento + Math.floor(Math.random() * 20)); // reparte los reintentos para no chocar otra vez
      }
    }
  }
}
