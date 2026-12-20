import { createCliDataSource } from './data-source';

/** Entrada para producción: `node dist/src/shared/infrastructure/database/typeorm/run-migrations.js` */
async function main(): Promise<void> {
  const dataSource = createCliDataSource();
  await dataSource.initialize();
  try {
    const ran = await dataSource.runMigrations({ transaction: 'each' });
    console.log(`migraciones aplicadas: ${ran.length ? ran.map((m) => m.name).join(', ') : 'ninguna (al día)'}`);
  } finally {
    await dataSource.destroy();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
