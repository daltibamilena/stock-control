import { ConflictException, NotFoundException, type INestApplication } from '@nestjs/common';
import type { Account } from '../../accounts/account.entity.js';
import { seedAdmin, seedCatalog, seedReseller } from '../../testing/fixtures.js';
import { createTestApp, resetDatabase } from '../../testing/test-app.js';
import type { Customer } from '../customers/customer.entity.js';
import { CustomersService } from '../customers/customers.service.js';
import type { Product } from '../products/product.entity.js';
import { ProductsService } from '../products/products.service.js';
import type { Purchase } from '../purchases/purchase.entity.js';
import { PurchasesService } from '../purchases/purchases.service.js';
import { StockExitsService } from '../stock-exits/stock-exits.service.js';
import { SalesService, type NewSale } from './sales.service.js';

describe('Correcting a Sale', () => {
  let app: INestApplication;
  let sales: SalesService;
  let products: ProductsService;
  let customers: CustomersService;
  let bia: Account;
  let carla: Account;
  let essencial: Product;
  let kaiak: Product;
  let old: Purchase; // 3 Essencial
  let recent: Purchase; // 10 Essencial
  let kaiakPurchase: Purchase; // 5 Kaiak
  let ana: Customer;

  beforeAll(async () => {
    app = await createTestApp();
    sales = app.get(SalesService);
    products = app.get(ProductsService);
    customers = app.get(CustomersService);
  });
  beforeEach(async () => {
    await resetDatabase(app);
    const admin = await seedAdmin(app);
    bia = await seedReseller(app, admin, 'bia@example.com');
    carla = await seedReseller(app, admin, 'carla@example.com');
    const { supplier, productType } = await seedCatalog(app, admin);
    const ids = { supplierId: supplier.id, productTypeId: productType.id };
    essencial = await products.createProduct(bia, { name: 'Essencial', ...ids });
    kaiak = await products.createProduct(bia, { name: 'Kaiak', ...ids });
    const purchases = app.get(PurchasesService);
    const bought = { purchasedOn: '2026-11-01', unitCost: '20.00', suggestedPrice: '39.90' };
    old = await purchases.recordPurchase(bia, essencial.id, { ...bought, quantity: 3 });
    recent = await purchases.recordPurchase(bia, essencial.id, { ...bought, quantity: 10 });
    kaiakPurchase = await purchases.recordPurchase(bia, kaiak.id, { ...bought, quantity: 5 });
    ana = await customers.createCustomer(bia, { name: 'Ana' });
  });
  afterAll(() => app.close());

  const onHand = async () => ({
    essencial: (await products.getProduct(bia, essencial.id)).onHand,
    kaiak: (await products.getProduct(bia, kaiak.id)).onHand,
  });
  const essencialLine = (quantity: number, purchase = old, salePrice = '40.00'): NewSale['lines'][number] => ({
    productId: essencial.id,
    salePrice,
    parts: [{ purchaseId: purchase.id, quantity }],
  });
  const recordThree = () => sales.recordSale(bia, { soldOn: '2026-12-05', lines: [essencialLine(3)] });

  it('changes the date, Customer and Sale Price', async () => {
    const sale = await recordThree();

    const updated = await sales.updateSale(bia, sale.id, {
      soldOn: '2026-12-06',
      customerId: ana.id,
      lines: [essencialLine(3, old, '45.00')],
    });

    expect(updated).toMatchObject({ soldOn: '2026-12-06', customer: { name: 'Ana' }, total: '135.00', itemCount: 3 });
    expect(updated.lines[0].parts.map((p) => p.quantity)).toEqual([3]);
  });

  it('counts the units it frees when checking the new quantities', async () => {
    // The Sale holds all 3 of `old`; moving them to `recent` and back must fit.
    const sale = await recordThree();

    await sales.updateSale(bia, sale.id, { soldOn: '2026-12-05', lines: [essencialLine(3, recent)] });
    expect(await onHand()).toEqual({ essencial: 10, kaiak: 5 });

    const back = await sales.updateSale(bia, sale.id, { soldOn: '2026-12-05', lines: [essencialLine(3, old)] });
    expect(back.lines[0].parts[0].purchase.id).toBe(old.id);
  });

  it('adds and removes lines', async () => {
    const sale = await recordThree();

    const updated = await sales.updateSale(bia, sale.id, {
      soldOn: '2026-12-05',
      lines: [{ productId: kaiak.id, salePrice: '59.90', parts: [{ purchaseId: kaiakPurchase.id, quantity: 2 }] }],
    });

    expect(updated.lines.map((l) => l.product.name)).toEqual(['Kaiak']);
    expect(await onHand()).toEqual({ essencial: 13, kaiak: 3 });
  });

  it('changes nothing when the new quantities don’t fit', async () => {
    const sale = await recordThree();

    await expect(
      sales.updateSale(bia, sale.id, { soldOn: '2026-12-09', customerId: ana.id, lines: [essencialLine(4)] }),
    ).rejects.toThrow(new ConflictException('This Purchase has only 3 On Hand'));

    expect(await sales.getSale(bia, sale.id)).toEqual(sale);
    expect(await onHand()).toEqual({ essencial: 10, kaiak: 5 });
  });

  it('keeps a Customer Disabled since the Sale, but refuses newly choosing one', async () => {
    const sale = await sales.recordSale(bia, { soldOn: '2026-12-05', customerId: ana.id, lines: [essencialLine(1)] });
    await customers.disableCustomer(bia, ana.id);

    await sales.updateSale(bia, sale.id, { soldOn: '2026-12-06', customerId: ana.id, lines: [essencialLine(1)] });
    const other = await sales.recordSale(bia, { soldOn: '2026-12-05', lines: [essencialLine(1)] });
    await expect(
      sales.updateSale(bia, other.id, { soldOn: '2026-12-05', customerId: ana.id, lines: [essencialLine(1)] }),
    ).rejects.toThrow(new ConflictException('This Customer is Disabled'));
  });

  it('deletes a Sale with its Stock Exits, putting the units back On Hand', async () => {
    const sale = await recordThree();

    await sales.deleteSale(bia, sale.id);

    expect(await sales.listSales(bia)).toEqual([]);
    expect(await onHand()).toEqual({ essencial: 13, kaiak: 5 });
    expect(await app.get(StockExitsService).listStockExits(bia)).toEqual([]);
  });

  it('keeps another Reseller’s Sale out of reach', async () => {
    const sale = await recordThree();

    await expect(sales.updateSale(carla, sale.id, { soldOn: '2026-12-05', lines: [essencialLine(1)] })).rejects.toBeInstanceOf(
      NotFoundException,
    );
    await expect(sales.deleteSale(carla, sale.id)).rejects.toBeInstanceOf(NotFoundException);
  });

  it('runs alongside a Stock Exit on the same Purchase: one wins, never below zero', async () => {
    const sale = await sales.recordSale(bia, { soldOn: '2026-12-05', lines: [essencialLine(1)] });

    const results = await Promise.allSettled([
      // `old` has 2 left beyond the Sale's 1. Growing the Sale to 3 needs those 2; so does the exit.
      sales.updateSale(bia, sale.id, { soldOn: '2026-12-05', lines: [essencialLine(3)] }),
      app.get(StockExitsService).recordStockExit(bia, {
        purchaseId: old.id,
        quantity: 2,
        exitedOn: '2026-12-05',
        reason: 'damaged_or_lost',
      }),
    ]);

    expect(results.map((r) => r.status).sort()).toEqual(['fulfilled', 'rejected']);
    // Either way `old` is emptied and `recent` untouched.
    expect(await onHand()).toEqual({ essencial: 10, kaiak: 5 });
  });
});
