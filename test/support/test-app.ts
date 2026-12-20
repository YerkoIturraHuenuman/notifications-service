import { execFileSync } from 'node:child_process';
import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';

/** Una base nueva por ejecución: `migrate deploy` la crea si falta, así no hay que borrar ni vaciar nada con SQL. */
const TEST_DB = `${process.env.DB_NAME_TEST ?? 'notificaciones_test'}_${Date.now().toString(36)}_${process.pid}`;

/** Aplica las migraciones de Prisma a la base de pruebas, el mismo camino que producción. */
export async function resetTestDatabase(): Promise<void> {
  execFileSync('npx', ['prisma', 'migrate', 'deploy'], {
    env: { ...process.env, DB_NAME: TEST_DB, DATABASE_URL: '' },
    stdio: 'pipe',
  });
}

export async function createTestApp(): Promise<INestApplication> {
  await resetTestDatabase();
  process.env.DB_NAME = TEST_DB;
  process.env.NODE_ENV = 'test';
  process.env.LOG_LEVEL = 'silent';
  process.env.REFERENCE_NOW = '2026-12-16T12:00:00';

  const { AppModule } = await import('@/app.module');
  const { configureApp } = await import('@/shared/infrastructure/config/configure-app');
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
  const app = moduleRef.createNestApplication();
  configureApp(app);
  await app.init();
  return app;
}
