import type { INestApplication } from '@nestjs/common';
import type { Account } from '../../accounts/account.entity.js';
import { ProductTypesService, SuppliersService } from '../../catalog/catalog.services.js';
import { seedAdmin, seedCatalog, seedReseller } from '../../testing/fixtures.js';
import { createTestApp, resetDatabase } from '../../testing/test-app.js';
import { ProductsService } from './products.service.js';
import { PurchasesService } from '../purchases/purchases.service.js';
import { StockExitsService } from '../stock-exits/stock-exits.service.js';

describe('Stock overview and Product search', () => {
  let app: INestApplication;
  let products: ProductsService;
  let bia: Account;
  let carla: Account;
  let ids: { natura: string; avon: string; perfume: string; makeup: string };

  beforeAll(async () => {
    app = await createTestApp();
    products = app.get(ProductsService);
  });
  beforeEach(async () => {
    await resetDatabase(app);
    const admin = await seedAdmin(app);
    bia = await seedReseller(app, admin, 'bia@example.com');
    carla = await seedReseller(app, admin, 'carla@example.com');
    const { supplier, productType } = await seedCatalog(app, admin);
    const avon = await app.get(SuppliersService).create(admin, 'Avon');
    const makeup = await app.get(ProductTypesService).create(admin, 'Makeup');
    ids = { natura: supplier.id, avon: avon.id, perfume: productType.id, makeup: makeup.id };

    const purchases = app.get(PurchasesService);
    const essencial = await products.createProduct(bia, {
      name: 'Essencial Eau de Parfum',
      productCode: '12345',
      supplierId: ids.natura,
      productTypeId: ids.perfume,
    });
    // 10 at 20.00 and 5 at 22.50; 3 of the first leave: 7×20.00 + 5×22.50 = 252.50.
    const first = await purchases.recordPurchase(bia, essencial.id, {
      quantity: 10,
      purchasedOn: '2026-11-01',
      unitCost: '20.00',
      suggestedPrice: '39.90',
    });
    await purchases.recordPurchase(bia, essencial.id, {
      quantity: 5,
      purchasedOn: '2026-12-01',
      unitCost: '22.50',
      suggestedPrice: '42.90',
    });
    await app
      .get(StockExitsService)
      .recordStockExit(bia, { purchaseId: first.id, quantity: 3, exitedOn: '2026-12-02', reason: 'personal_use_or_gift' });

    const batom = await products.createProduct(bia, { name: 'Batom 50%', productCode: 'B-1', supplierId: ids.avon, productTypeId: ids.makeup });
    // 3 × 0.10 = 0.30: sums of cents must stay exact.
    await purchases.recordPurchase(bia, batom.id, { quantity: 3, purchasedOn: '2026-12-01', unitCost: '0.10', suggestedPrice: '9.90' });

    await products.createProduct(carla, { name: 'Essencial da Carla', supplierId: ids.natura, productTypeId: ids.perfume });
  });
  afterAll(() => app.close());

  const names = async (filter: Parameters<ProductsService['listProducts']>[1]) =>
    (await products.listProducts(bia, filter)).map((p) => p.name);

  it('shows On Hand, held cost and Suggested Price per Product, with totals', async () => {
    const { products: rows, totals } = await products.stockOverview(bia);

    expect(rows.map((p) => [p.name, p.onHand, p.heldCost, p.suggestedPrice])).toEqual([
      ['Batom 50%', 3, '0.30', '9.90'],
      ['Essencial Eau de Parfum', 12, '252.50', '42.90'],
    ]);
    expect(totals).toEqual({ onHand: 15, heldCost: '252.80' });
  });

  it('totals follow the filter', async () => {
    const { totals } = await products.stockOverview(bia, { supplierId: ids.avon });
    expect(totals).toEqual({ onHand: 3, heldCost: '0.30' });
  });

  it('searches the name and Product Code, ignoring case', async () => {
    expect(await names({ search: 'essencial' })).toEqual(['Essencial Eau de Parfum']);
    expect(await names({ search: '1234' })).toEqual(['Essencial Eau de Parfum']);
    expect(await names({ search: 'b-1' })).toEqual(['Batom 50%']);
  });

  it('treats % and _ in the search as plain text', async () => {
    expect(await names({ search: '50%' })).toEqual(['Batom 50%']);
    expect(await names({ search: '%' })).toEqual(['Batom 50%']);
    expect(await names({ search: '_' })).toEqual([]);
  });

  it('filters by Supplier and Product Type', async () => {
    expect(await names({ supplierId: ids.natura })).toEqual(['Essencial Eau de Parfum']);
    expect(await names({ productTypeId: ids.makeup })).toEqual(['Batom 50%']);
    expect(await names({ supplierId: ids.natura, productTypeId: ids.makeup })).toEqual([]);
  });

  it('shows only the Reseller’s own Products', async () => {
    expect(await names({ search: 'Carla' })).toEqual([]);
    const { products: rows, totals } = await products.stockOverview(carla);
    expect(rows.map((p) => p.name)).toEqual(['Essencial da Carla']);
    expect(totals).toEqual({ onHand: 0, heldCost: '0.00' });
  });
});
