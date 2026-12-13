import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
  type INestApplication,
} from '@nestjs/common';
import { SessionService } from '@nestjs/authentication';
import { createTestApp, resetDatabase } from '../testing/test-app.js';
import { seedAdmin, seedReseller, TEST_PASSWORD } from '../testing/fixtures.js';
import type { Account } from './account.entity.js';
import { AccountsService } from './accounts.service.js';

describe('Account management', () => {
  let app: INestApplication;
  let accounts: AccountsService;
  let admin: Account;

  beforeAll(async () => {
    app = await createTestApp();
    accounts = app.get(AccountsService);
  });
  beforeEach(async () => {
    await resetDatabase(app);
    admin = await seedAdmin(app);
  });
  afterAll(() => app.close());

  describe('an Admin', () => {
    it('creates a Reseller, who can then sign in', async () => {
      const reseller = await accounts.createAccount(admin, {
        email: 'Bia@Example.com',
        name: 'Bia',
        password: TEST_PASSWORD,
        role: 'reseller',
      });

      expect(reseller).toMatchObject({ email: 'bia@example.com', name: 'Bia', role: 'reseller', disabled: false });
      expect(await accounts.verifyCredentials('bia@example.com', TEST_PASSWORD)).toEqual(reseller);
    });

    it('creates another Admin', async () => {
      const other = await accounts.createAccount(admin, {
        email: 'carla@example.com',
        name: 'Carla',
        password: TEST_PASSWORD,
        role: 'admin',
      });
      expect(other.role).toBe('admin');
    });

    it('cannot create two accounts with the same email', async () => {
      await seedReseller(app, admin, 'bia@example.com');
      await expect(seedReseller(app, admin, 'BIA@example.com')).rejects.toBeInstanceOf(ConflictException);
    });

    it('lists every account with its role and whether it is Disabled', async () => {
      const reseller = await seedReseller(app, admin);
      await accounts.disableReseller(admin, reseller.id);

      const list = await accounts.listAccounts(admin);

      expect(list).toEqual([
        expect.objectContaining({ id: admin.id, role: 'admin', disabled: false }),
        expect.objectContaining({ id: reseller.id, role: 'reseller', disabled: true }),
      ]);
    });

    it("edits an account's name, email and password", async () => {
      const reseller = await seedReseller(app, admin);

      const updated = await accounts.updateAccount(admin, reseller.id, {
        name: 'Bia Souza',
        email: 'bia.souza@example.com',
        password: 'a brand new password',
      });

      expect(updated).toMatchObject({ name: 'Bia Souza', email: 'bia.souza@example.com' });
      expect(await accounts.verifyCredentials('bia.souza@example.com', 'a brand new password')).not.toBeNull();
      expect(await accounts.verifyCredentials('bia.souza@example.com', TEST_PASSWORD)).toBeNull();
    });

    it('cannot change an email to one already in use', async () => {
      const reseller = await seedReseller(app, admin);
      await expect(accounts.updateAccount(admin, reseller.id, { email: admin.email })).rejects.toBeInstanceOf(
        ConflictException,
      );
    });

    it('gets not found for an unknown account', async () => {
      await expect(
        accounts.updateAccount(admin, '00000000-0000-0000-0000-000000000000', { name: 'x' }),
      ).rejects.toBeInstanceOf(NotFoundException);
    });
  });

  describe('Disabling a Reseller', () => {
    it('stops them signing in, and re-enabling restores access', async () => {
      const reseller = await seedReseller(app, admin);

      const disabled = await accounts.disableReseller(admin, reseller.id);
      expect(disabled.disabled).toBe(true);
      expect((await accounts.verifyCredentials(reseller.email, TEST_PASSWORD))?.disabled).toBe(true);

      const enabled = await accounts.enableReseller(admin, reseller.id);
      expect(enabled.disabled).toBe(false);
    });

    it('ends their open sessions at once', async () => {
      const reseller = await seedReseller(app, admin);
      const sessions = app.get(SessionService);
      await sessions.create(reseller.id);

      await accounts.disableReseller(admin, reseller.id);

      expect(await sessions.list(reseller.id)).toEqual([]);
    });

    it('is refused for an Admin', async () => {
      await expect(accounts.disableReseller(admin, admin.id)).rejects.toBeInstanceOf(BadRequestException);
    });
  });

  describe('a Reseller', () => {
    it('is refused every account operation', async () => {
      const reseller = await seedReseller(app, admin);
      const newAccount = { email: 'x@example.com', name: 'X', password: TEST_PASSWORD, role: 'reseller' as const };

      await expect(accounts.listAccounts(reseller)).rejects.toBeInstanceOf(ForbiddenException);
      await expect(accounts.createAccount(reseller, newAccount)).rejects.toBeInstanceOf(ForbiddenException);
      await expect(accounts.updateAccount(reseller, reseller.id, { name: 'X' })).rejects.toBeInstanceOf(
        ForbiddenException,
      );
      await expect(accounts.disableReseller(reseller, reseller.id)).rejects.toBeInstanceOf(ForbiddenException);
      await expect(accounts.enableReseller(reseller, reseller.id)).rejects.toBeInstanceOf(ForbiddenException);
    });
  });
});
