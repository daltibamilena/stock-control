import type { INestApplication } from '@nestjs/common';
import { AuthenticationStorage } from '@nestjs/authentication';
import { authenticationStoreContract } from '@nestjs/authentication/testing';
import { DataSource } from 'typeorm';
import { createTestApp, resetDatabase } from '../testing/test-app.js';
import { TypeOrmSessionStore } from './typeorm-session.store.js';

/**
 * The package's own contract for session stores. Sessions reference an
 * account, so the store under test drops that foreign key while it runs:
 * the contract uses made-up user ids.
 */
describe('TypeOrmSessionStore', () => {
  let app: INestApplication;
  let db: DataSource;

  beforeAll(async () => {
    app = await createTestApp();
    db = app.get(DataSource);
    await resetDatabase(app);
    await db.query(`ALTER TABLE sessions DROP CONSTRAINT IF EXISTS sessions_account_id_fkey`);
    await db.query(`ALTER TABLE sessions ALTER COLUMN account_id TYPE text`);
  });
  afterAll(async () => {
    await db.query(`TRUNCATE sessions`);
    await db.query(`ALTER TABLE sessions ALTER COLUMN account_id TYPE uuid USING account_id::uuid`);
    await db.query(
      `ALTER TABLE sessions ADD CONSTRAINT sessions_account_id_fkey FOREIGN KEY (account_id) REFERENCES accounts(id)`,
    );
    await app.close();
  });

  const cases = authenticationStoreContract(
    () => ({
      sessions: new TypeOrmSessionStore(db, new AuthenticationStorage({ contracts: [], allowInMemoryStorage: true })),
    }),
    { contracts: ['sessions'], concurrent: true },
  );

  it.each(cases.map((c) => [c.name, c] as const))('%s', async (_name, c) => {
    await c.run();
  });
});
