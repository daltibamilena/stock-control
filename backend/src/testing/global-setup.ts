import { loadEnvFile } from 'node:process';
import { existsSync } from 'node:fs';
import { migrate } from '../database/migrate.js';

/** Runs once before the test run: brings the test database's schema up to date. */
export default async function setup(): Promise<void> {
  if (existsSync('.env')) loadEnvFile('.env');
  const url = process.env.TEST_DATABASE_URL;
  if (!url) throw new Error('TEST_DATABASE_URL is not set (copy .env.example to .env)');
  await migrate(url);
}
