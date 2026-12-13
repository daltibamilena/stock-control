import type { INestApplication } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { createTestApp, resetDatabase } from '../testing/test-app.js';
import { AccountEntity } from './account.entity.js';
import { AccountsService } from './accounts.service.js';

describe('AccountsService', () => {
  let app: INestApplication;
  let accounts: AccountsService;

  beforeAll(async () => {
    app = await createTestApp();
    accounts = app.get(AccountsService);
  });
  beforeEach(() => resetDatabase(app));
  afterAll(() => app.close());

  const firstAdmin = { email: ' Ana@Example.com ', name: 'Ana', password: 'correct horse battery' };

  describe('createFirstAdmin', () => {
    it('creates an Admin when none exists', async () => {
      const admin = await accounts.createFirstAdmin(firstAdmin);

      expect(admin).toEqual({
        id: expect.any(String),
        email: 'ana@example.com',
        name: 'Ana',
        role: 'admin',
        disabled: false,
      });
    });

    it('does nothing when an Admin already exists', async () => {
      await accounts.createFirstAdmin(firstAdmin);

      const second = await accounts.createFirstAdmin({ ...firstAdmin, email: 'other@example.com' });

      expect(second).toBeNull();
      expect(await app.get(DataSource).getRepository(AccountEntity).count()).toBe(1);
    });

    it('creates only one Admin when run twice at the same time', async () => {
      const results = await Promise.all([
        accounts.createFirstAdmin(firstAdmin),
        accounts.createFirstAdmin({ ...firstAdmin, email: 'other@example.com' }),
      ]);

      expect(results.filter((r) => r !== null)).toHaveLength(1);
    });

    it('stores the password hashed, never in plain text', async () => {
      await accounts.createFirstAdmin(firstAdmin);

      const [row] = await app.get(DataSource).getRepository(AccountEntity).find();
      expect(row.passwordHash).not.toContain(firstAdmin.password);
      expect(row.passwordHash).toMatch(/^\$scrypt\$/);
    });
  });

  describe('verifyCredentials', () => {
    beforeEach(() => accounts.createFirstAdmin(firstAdmin));

    it('returns the account for the right email and password, ignoring email case', async () => {
      const account = await accounts.verifyCredentials('ANA@example.com', firstAdmin.password);
      expect(account?.email).toBe('ana@example.com');
    });

    it('returns null for a wrong password', async () => {
      expect(await accounts.verifyCredentials('ana@example.com', 'wrong password')).toBeNull();
    });

    it('returns null for an unknown email', async () => {
      expect(await accounts.verifyCredentials('nobody@example.com', firstAdmin.password)).toBeNull();
    });
  });
});
