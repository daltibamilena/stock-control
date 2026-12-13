import { ConflictException, ForbiddenException, NotFoundException, type INestApplication } from '@nestjs/common';
import type { Account } from '../accounts/account.entity.js';
import { seedAdmin, seedReseller } from '../testing/fixtures.js';
import { createTestApp, resetDatabase } from '../testing/test-app.js';
import { SuppliersService } from './suppliers.service.js';

describe('Suppliers', () => {
  let app: INestApplication;
  let suppliers: SuppliersService;
  let admin: Account;
  let reseller: Account;

  beforeAll(async () => {
    app = await createTestApp();
    suppliers = app.get(SuppliersService);
  });
  beforeEach(async () => {
    await resetDatabase(app);
    admin = await seedAdmin(app);
    reseller = await seedReseller(app, admin);
  });
  afterAll(() => app.close());

  describe('an Admin', () => {
    it('registers Suppliers, listed by name', async () => {
      await suppliers.createSupplier(admin, '  Natura ');
      await suppliers.createSupplier(admin, 'Boticário');

      expect(await suppliers.listSuppliers(admin)).toEqual([
        { id: expect.any(String), name: 'Boticário', disabled: false },
        { id: expect.any(String), name: 'Natura', disabled: false },
      ]);
    });

    it('cannot register the same name twice, ignoring case', async () => {
      await suppliers.createSupplier(admin, 'Natura');
      await expect(suppliers.createSupplier(admin, 'NATURA')).rejects.toBeInstanceOf(ConflictException);
    });

    it('renames a Supplier', async () => {
      const natura = await suppliers.createSupplier(admin, 'Natra');
      expect(await suppliers.renameSupplier(admin, natura.id, 'Natura')).toMatchObject({ name: 'Natura' });
    });

    it('cannot rename onto another Supplier’s name', async () => {
      await suppliers.createSupplier(admin, 'Natura');
      const avon = await suppliers.createSupplier(admin, 'Avon');
      await expect(suppliers.renameSupplier(admin, avon.id, 'natura')).rejects.toBeInstanceOf(ConflictException);
    });

    it('Disables and re-enables a Supplier', async () => {
      const natura = await suppliers.createSupplier(admin, 'Natura');

      expect((await suppliers.disableSupplier(admin, natura.id)).disabled).toBe(true);
      expect((await suppliers.enableSupplier(admin, natura.id)).disabled).toBe(false);
    });

    it('still sees Disabled Suppliers in the list', async () => {
      const natura = await suppliers.createSupplier(admin, 'Natura');
      await suppliers.disableSupplier(admin, natura.id);

      expect(await suppliers.listSuppliers(admin)).toEqual([expect.objectContaining({ name: 'Natura', disabled: true })]);
    });

    it('deletes an unused Supplier', async () => {
      const natura = await suppliers.createSupplier(admin, 'Natura');

      await suppliers.deleteSupplier(admin, natura.id);

      expect(await suppliers.listSuppliers(admin)).toEqual([]);
    });

    it('gets not found for an unknown Supplier', async () => {
      const unknown = '00000000-0000-0000-0000-000000000000';
      await expect(suppliers.renameSupplier(admin, unknown, 'X')).rejects.toBeInstanceOf(NotFoundException);
      await expect(suppliers.deleteSupplier(admin, unknown)).rejects.toBeInstanceOf(NotFoundException);
    });
  });

  describe('a Reseller', () => {
    it('reads only the Suppliers that are not Disabled', async () => {
      await suppliers.createSupplier(admin, 'Natura');
      const avon = await suppliers.createSupplier(admin, 'Avon');
      await suppliers.disableSupplier(admin, avon.id);

      expect(await suppliers.listSuppliers(reseller)).toEqual([expect.objectContaining({ name: 'Natura' })]);
    });

    it('cannot change the list', async () => {
      const natura = await suppliers.createSupplier(admin, 'Natura');

      await expect(suppliers.createSupplier(reseller, 'Avon')).rejects.toBeInstanceOf(ForbiddenException);
      await expect(suppliers.renameSupplier(reseller, natura.id, 'X')).rejects.toBeInstanceOf(ForbiddenException);
      await expect(suppliers.disableSupplier(reseller, natura.id)).rejects.toBeInstanceOf(ForbiddenException);
      await expect(suppliers.enableSupplier(reseller, natura.id)).rejects.toBeInstanceOf(ForbiddenException);
      await expect(suppliers.deleteSupplier(reseller, natura.id)).rejects.toBeInstanceOf(ForbiddenException);
    });
  });
});
