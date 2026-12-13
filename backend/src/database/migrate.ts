import { DataSource } from 'typeorm';
import { dataSourceOptions } from './data-source.js';

/** Applies pending migrations to the database at `url`. */
export async function migrate(url: string): Promise<void> {
  const db = new DataSource(dataSourceOptions(url));
  await db.initialize();
  try {
    await db.runMigrations({ transaction: 'each' });
  } finally {
    await db.destroy();
  }
}

if (import.meta.main) {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error('DATABASE_URL is not set');
  await migrate(url);
  console.log('Migrations applied.');
}
