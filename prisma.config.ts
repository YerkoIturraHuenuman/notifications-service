import { defineConfig } from 'prisma/config';

function cargarEnv(): void {
  try {
    process.loadEnvFile();
  } catch {
    /* sin .env: se usan las variables del entorno */
  }
}
cargarEnv();

const e = process.env;
/** La URL se arma con las mismas variables DB_* que usa la aplicación, para no tener dos configuraciones. */
const url =
  (e.DATABASE_URL || undefined) ??
  `postgresql://${encodeURIComponent(e.DB_USER ?? '')}:${encodeURIComponent(e.DB_PASSWORD ?? '')}@${e.DB_HOST ?? 'localhost'}:${e.DB_PORT ?? '5432'}/${e.DB_NAME ?? ''}`;

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: { path: 'prisma/migrations' },
  datasource: { url },
});
