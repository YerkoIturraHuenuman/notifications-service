import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { createCliDataSource } from '@/shared/infrastructure/database/typeorm/data-source';

const TEST_DB = process.env.DB_NAME_TEST ?? 'notificaciones_test';

/** Crea (si falta) y deja limpia la base de pruebas con el esquema de las migraciones. */
export async function resetTestDatabase(): Promise<void> {
  const admin = createCliDataSource({ DB_NAME: 'postgres' });
  await admin.initialize();
  const existe = await admin.query(`SELECT 1 FROM pg_database WHERE datname = $1`, [TEST_DB]);
  if (existe.length === 0) await admin.query(`CREATE DATABASE ${TEST_DB}`);
  await admin.destroy();

  const ds = createCliDataSource({ DB_NAME: TEST_DB });
  await ds.initialize();
  await ds.query(`DROP SCHEMA public CASCADE`);
  await ds.query(`CREATE SCHEMA public`);
  await ds.runMigrations({ transaction: 'each' });
  await ds.destroy();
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
