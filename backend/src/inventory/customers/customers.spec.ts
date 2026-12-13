import { ForbiddenException, NotFoundException, type INestApplication } from '@nestjs/common';
import type { Account } from '../../accounts/account.entity.js';
import { seedAdmin, seedReseller } from '../../testing/fixtures.js';
import { createTestApp, resetDatabase } from '../../testing/test-app.js';
import { CustomersService } from './customers.service.js';

describe('Customers', () => {
  let app: INestApplication;
  let customers: CustomersService;
  let admin: Account;
  let bia: Account;
  let carla: Account;

  beforeAll(async () => {
    app = await createTestApp();
    customers = app.get(CustomersService);
  });
  beforeEach(async () => {
    await resetDatabase(app);
    admin = await seedAdmin(app);
    bia = await seedReseller(app, admin, 'bia@example.com');
    carla = await seedReseller(app, admin, 'carla@example.com');
  });
  afterAll(() => app.close());

  it('creates a Customer with a name, and optionally a phone and notes', async () => {
    const ana = await customers.createCustomer(bia, { name: '  Ana  ', phone: '11 99999-0000', notes: 'Likes perfume' });
    const joao = await customers.createCustomer(bia, { name: 'João', phone: '  ', notes: '' });

    expect(ana).toEqual({ id: ana.id, name: 'Ana', phone: '11 99999-0000', notes: 'Likes perfume', disabled: false });
    expect(joao).toMatchObject({ name: 'João', phone: null, notes: null });
  });

  it('allows two Customers with the same name', async () => {
    await customers.createCustomer(bia, { name: 'Ana', phone: '1' });
    await customers.createCustomer(bia, { name: 'Ana', phone: '2' });

    expect((await customers.listCustomers(bia)).map((c) => [c.name, c.phone])).toEqual([
      ['Ana', '1'],
      ['Ana', '2'],
    ]);
  });

  it('edits a Customer', async () => {
    const ana = await customers.createCustomer(bia, { name: 'Ana' });

    const edited = await customers.updateCustomer(bia, ana.id, { name: 'Ana Paula', phone: '11 98888-0000' });

    expect(edited).toMatchObject({ name: 'Ana Paula', phone: '11 98888-0000', notes: null });
  });

  it('Disables and Enables a Customer; Disabled ones are hidden unless asked for', async () => {
    const ana = await customers.createCustomer(bia, { name: 'Ana' });
    await customers.createCustomer(bia, { name: 'Bruno' });

    expect((await customers.disableCustomer(bia, ana.id)).disabled).toBe(true);
    expect((await customers.listCustomers(bia)).map((c) => c.name)).toEqual(['Bruno']);
    expect((await customers.listCustomers(bia, { includeDisabled: true })).map((c) => c.name)).toEqual(['Ana', 'Bruno']);

    expect((await customers.enableCustomer(bia, ana.id)).disabled).toBe(false);
    expect((await customers.listCustomers(bia)).map((c) => c.name)).toEqual(['Ana', 'Bruno']);
  });

  it('deletes a Customer', async () => {
    const ana = await customers.createCustomer(bia, { name: 'Ana' });

    await customers.deleteCustomer(bia, ana.id);

    expect(await customers.listCustomers(bia, { includeDisabled: true })).toEqual([]);
  });

  it('keeps each Reseller’s Customers private', async () => {
    const ana = await customers.createCustomer(bia, { name: 'Ana' });

    expect(await customers.listCustomers(carla)).toEqual([]);
    await expect(customers.updateCustomer(carla, ana.id, { name: 'X' })).rejects.toBeInstanceOf(NotFoundException);
    await expect(customers.disableCustomer(carla, ana.id)).rejects.toBeInstanceOf(NotFoundException);
    await expect(customers.enableCustomer(carla, ana.id)).rejects.toBeInstanceOf(NotFoundException);
    await expect(customers.deleteCustomer(carla, ana.id)).rejects.toBeInstanceOf(NotFoundException);
    expect((await customers.listCustomers(bia)).map((c) => c.name)).toEqual(['Ana']);
  });

  it('lets an Admin acting for a Reseller manage their Customers, which belong to the Reseller', async () => {
    const forBia = { ...admin, actingForId: bia.id };

    const ana = await customers.createCustomer(forBia, { name: 'Ana' });
    await customers.updateCustomer(forBia, ana.id, { notes: 'VIP' });
    await customers.disableCustomer(forBia, ana.id);
    await customers.enableCustomer(forBia, ana.id);

    expect(await customers.listCustomers(bia)).toEqual([{ ...ana, notes: 'VIP' }]);
    await customers.deleteCustomer(forBia, ana.id);
    expect(await customers.listCustomers(bia)).toEqual([]);
  });

  it('refuses an Admin who hasn’t chosen a Reseller', async () => {
    await expect(customers.createCustomer(admin, { name: 'Ana' })).rejects.toBeInstanceOf(ForbiddenException);
  });
});
