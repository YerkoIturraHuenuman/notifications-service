import { execFileSync } from 'node:child_process';
import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { Client } from 'pg';

const TEST_DB = process.env.DB_NAME_TEST ?? 'notificaciones_test';

function conexion(database: string): ConstructorParameters<typeof Client>[0] {
  return {
    host: process.env.DB_HOST ?? 'localhost',
    port: Number(process.env.DB_PORT ?? 5432),
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database,
  };
}

/** Crea (si falta) y deja limpia la base de pruebas con el esquema de las migraciones de Prisma. */
export async function resetTestDatabase(): Promise<void> {
  const admin = new Client(conexion('postgres'));
  await admin.connect();
  const existe = await admin.query(`SELECT 1 FROM pg_database WHERE datname = $1`, [TEST_DB]);
  if (existe.rowCount === 0) await admin.query(`CREATE DATABASE ${TEST_DB}`);
  await admin.end();

  const db = new Client(conexion(TEST_DB));
  await db.connect();
  await db.query(`DROP SCHEMA public CASCADE`);
  await db.query(`CREATE SCHEMA public`);
  await db.end();

  // Mismo camino que producción: las migraciones de Prisma
  execFileSync('npx', ['prisma', 'migrate', 'deploy'], { env: { ...process.env, DB_NAME: TEST_DB, DATABASE_URL: '' }, stdio: 'pipe' });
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
