import { Test } from '@nestjs/testing';
import { PasswordHasher } from '@nestjs/authentication';
import type { INestApplication } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { AppModule } from '../app.module.js';
import { configureApp } from '../configure-app.js';

export const TEST_WEB_ORIGIN = 'http://localhost:5173';

/**
 * The whole app on the test database, with a cheap password hasher.
 * Module tests call services from it directly; HTTP tests use `app.getHttpServer()`.
 */
export async function createTestApp(): Promise<INestApplication> {
  process.env.DATABASE_URL = testDatabaseUrl();
  process.env.WEB_ORIGIN = TEST_WEB_ORIGIN;
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(PasswordHasher)
    .useValue(new PasswordHasher({ logN: 10 }))
    .compile();
  const app = moduleRef.createNestApplication({ logger: false });
  configureApp(app, TEST_WEB_ORIGIN);
  await app.init();
  return app;
}

/** Empties every table, so each test starts from a blank database. */
export async function resetDatabase(app: INestApplication): Promise<void> {
  const db = app.get(DataSource);
  const tables = db.entityMetadatas.map((m) => `"${m.tableName}"`).join(', ');
  await db.query(`TRUNCATE ${tables} CASCADE`);
}

export function testDatabaseUrl(): string {
  const url = process.env.TEST_DATABASE_URL;
  if (!url) throw new Error('TEST_DATABASE_URL is not set (copy .env.example to .env)');
  return url;
}
