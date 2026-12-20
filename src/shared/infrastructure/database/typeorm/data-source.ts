import { DataSource, DataSourceOptions } from 'typeorm';
import { Env, validateEnv } from '@/shared/infrastructure/config/env';
import { configurePgTypes } from './pg-types';

export function buildDataSourceOptions(env: Env): DataSourceOptions {
  const isTs = __filename.endsWith('.ts');
  return {
    type: 'postgres',
    host: env.DB_HOST,
    port: env.DB_PORT,
    username: env.DB_USER,
    password: env.DB_PASSWORD,
    database: env.DB_NAME,
    ssl: env.DB_SSL ? { rejectUnauthorized: false } : false,
    extra: { max: env.DB_POOL_MAX, application_name: 'notificaciones-service' },
    entities: [],
    synchronize: false, // el esquema solo cambia con migraciones
    migrationsRun: false,
    migrationsTableName: 'typeorm_migrations',
    migrations: [isTs ? 'migrations/typeorm/*.ts' : 'dist/migrations/typeorm/*.js'],
  };
}

function loadEnvFileIfPresent(): void {
  try {
    process.loadEnvFile();
  } catch {
    /* sin .env: se usan las variables del entorno */
  }
}

/** DataSource para CLI (migraciones y seed). */
export function createCliDataSource(sobrescribir: Partial<NodeJS.ProcessEnv> = {}): DataSource {
  loadEnvFileIfPresent();
  configurePgTypes();
  return new DataSource(buildDataSourceOptions(validateEnv({ ...process.env, ...sobrescribir })));
}

