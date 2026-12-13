import { ConflictException, ForbiddenException, NotFoundException, type INestApplication } from '@nestjs/common';
import type { Account } from '../accounts/account.entity.js';
import { seedAdmin, seedReseller } from '../testing/fixtures.js';
import { createTestApp, resetDatabase } from '../testing/test-app.js';
import type { Type } from '@nestjs/common';
import type { CatalogList, CatalogRow } from './catalog-list.js';
import { ProductTypesService, SuppliersService } from './catalog.services.js';

/** Both shared lists follow the same rules; each case runs against both, with realistic names. */
const LISTS: [string, Type<CatalogList<CatalogRow>>, { a: string; b: string; typo: string }][] = [
  ['Suppliers', SuppliersService, { a: 'Natura', b: 'Boticário', typo: 'Natra' }],
  ['Product Types', ProductTypesService, { a: 'Perfume', b: 'Batom', typo: 'Perfme' }],
];

describe.each(LISTS)('%s', (_label, service, names) => {
  let app: INestApplication;
  let list: CatalogList<CatalogRow>;
  let admin: Account;
  let reseller: Account;

  beforeAll(async () => {
    app = await createTestApp();
    list = app.get(service);
  });
  beforeEach(async () => {
    await resetDatabase(app);
    admin = await seedAdmin(app);
    reseller = await seedReseller(app, admin);
  });
  afterAll(() => app.close());

  describe('an Admin', () => {
    it('registers entries, listed by name', async () => {
      await list.create(admin, `  ${names.a} `);
      await list.create(admin, names.b);

      expect(await list.list(admin)).toEqual([
        { id: expect.any(String), name: names.b, disabled: false },
        { id: expect.any(String), name: names.a, disabled: false },
      ]);
    });

    it('cannot register the same name twice, ignoring case', async () => {
      await list.create(admin, names.a);
      await expect(list.create(admin, names.a.toUpperCase())).rejects.toBeInstanceOf(ConflictException);
    });

    it('renames an entry', async () => {
      const first = await list.create(admin, names.typo);
      expect(await list.rename(admin, first.id, names.a)).toMatchObject({ name: names.a });
    });

    it('cannot rename onto another entry’s name', async () => {
      await list.create(admin, names.a);
      const second = await list.create(admin, names.b);
      await expect(list.rename(admin, second.id, names.a.toLowerCase())).rejects.toBeInstanceOf(ConflictException);
    });

    it('Disables and re-enables an entry', async () => {
      const first = await list.create(admin, names.a);

      expect((await list.disable(admin, first.id)).disabled).toBe(true);
      expect((await list.enable(admin, first.id)).disabled).toBe(false);
    });

    it('still sees Disabled entries in the list', async () => {
      const first = await list.create(admin, names.a);
      await list.disable(admin, first.id);

      expect(await list.list(admin)).toEqual([expect.objectContaining({ name: names.a, disabled: true })]);
    });

    it('deletes an unused entry', async () => {
      const first = await list.create(admin, names.a);

      await list.delete(admin, first.id);

      expect(await list.list(admin)).toEqual([]);
    });

    it('gets not found for an unknown entry', async () => {
      const unknown = '00000000-0000-0000-0000-000000000000';
      await expect(list.rename(admin, unknown, 'X')).rejects.toBeInstanceOf(NotFoundException);
      await expect(list.delete(admin, unknown)).rejects.toBeInstanceOf(NotFoundException);
    });
  });

  describe('a Reseller', () => {
    it('reads only the entries that are not Disabled', async () => {
      await list.create(admin, names.a);
      const second = await list.create(admin, names.b);
      await list.disable(admin, second.id);

      expect(await list.list(reseller)).toEqual([expect.objectContaining({ name: names.a })]);
    });

    it('cannot change the list', async () => {
      const first = await list.create(admin, names.a);

      await expect(list.create(reseller, names.b)).rejects.toBeInstanceOf(ForbiddenException);
      await expect(list.rename(reseller, first.id, 'X')).rejects.toBeInstanceOf(ForbiddenException);
      await expect(list.disable(reseller, first.id)).rejects.toBeInstanceOf(ForbiddenException);
      await expect(list.enable(reseller, first.id)).rejects.toBeInstanceOf(ForbiddenException);
      await expect(list.delete(reseller, first.id)).rejects.toBeInstanceOf(ForbiddenException);
    });
  });
});
