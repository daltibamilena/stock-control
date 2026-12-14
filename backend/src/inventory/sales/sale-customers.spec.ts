import { ConflictException, NotFoundException, type INestApplication } from '@nestjs/common';
import type { Account } from '../../accounts/account.entity.js';
import { seedAdmin, seedCatalog, seedReseller } from '../../testing/fixtures.js';
import { createTestApp, resetDatabase } from '../../testing/test-app.js';
import type { Customer } from '../customers/customer.entity.js';
import { CustomersService } from '../customers/customers.service.js';
import { ProductsService } from '../products/products.service.js';
import type { Purchase } from '../purchases/purchase.entity.js';
import { PurchasesService } from '../purchases/purchases.service.js';
import { SalesService, type NewSale } from './sales.service.js';

describe('A Customer on a Sale', () => {
  let app: INestApplication;
  let sales: SalesService;
  let customers: CustomersService;
  let admin: Account;
  let bia: Account;
  let carla: Account;
  let ana: Customer;
  let bruno: Customer;
  let purchase: Purchase;
  let productId: string;

  beforeAll(async () => {
    app = await createTestApp();
    sales = app.get(SalesService);
    customers = app.get(CustomersService);
  });
  beforeEach(async () => {
    await resetDatabase(app);
    admin = await seedAdmin(app);
    bia = await seedReseller(app, admin, 'bia@example.com');
    carla = await seedReseller(app, admin, 'carla@example.com');
    const { supplier, productType } = await seedCatalog(app, admin);
    productId = (
      await app.get(ProductsService).createProduct(bia, { name: 'Essencial', supplierId: supplier.id, productTypeId: productType.id })
    ).id;
    purchase = await app
      .get(PurchasesService)
      .recordPurchase(bia, productId, { quantity: 10, purchasedOn: '2026-11-01', unitCost: '20.00', suggestedPrice: '39.90' });
    ana = await customers.createCustomer(bia, { name: 'Ana' });
    bruno = await customers.createCustomer(bia, { name: 'Bruno' });
  });
  afterAll(() => app.close());

  const sale = (customerId?: string | null): NewSale => ({
    soldOn: '2026-12-05',
    customerId,
    lines: [{ productId, salePrice: '39.90', parts: [{ purchaseId: purchase.id, quantity: 1 }] }],
  });

  it('records the Customer, or none', async () => {
    expect((await sales.recordSale(bia, sale(ana.id))).customer).toEqual({ id: ana.id, name: 'Ana' });
    expect((await sales.recordSale(bia, sale())).customer).toBeNull();
  });

  it('filters the Sales list by Customer', async () => {
    const toAna = await sales.recordSale(bia, sale(ana.id));
    await sales.recordSale(bia, sale(bruno.id));
    await sales.recordSale(bia, sale());

    expect((await sales.listSales(bia, { customerId: ana.id })).map((s) => s.id)).toEqual([toAna.id]);
    expect(await sales.listSales(bia)).toHaveLength(3);
  });

  it('refuses a Disabled Customer, recording nothing', async () => {
    await customers.disableCustomer(bia, ana.id);

    await expect(sales.recordSale(bia, sale(ana.id))).rejects.toThrow(new ConflictException('This Customer is Disabled'));
    expect(await sales.listSales(bia)).toEqual([]);
  });

  it('refuses another Reseller’s Customer as not found', async () => {
    const carlas = await customers.createCustomer(carla, { name: 'Da Carla' });

    await expect(sales.recordSale(bia, sale(carlas.id))).rejects.toBeInstanceOf(NotFoundException);
  });

  it('keeps a Customer with Sales from being deleted, suggesting Disable', async () => {
    await sales.recordSale(bia, sale(ana.id));

    await expect(customers.deleteCustomer(bia, ana.id)).rejects.toThrow(
      new ConflictException('This Customer has Sales, so they can only be Disabled'),
    );
    await customers.deleteCustomer(bia, bruno.id);
    expect((await customers.listCustomers(bia)).map((c) => c.name)).toEqual(['Ana']);
  });

  it('lets an Admin acting for the Reseller choose the Reseller’s Customer', async () => {
    const recorded = await sales.recordSale({ ...admin, actingForId: bia.id }, sale(ana.id));
    expect(recorded.customer?.name).toBe('Ana');
  });
});
