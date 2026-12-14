import type { INestApplication } from '@nestjs/common';
import { DataSource } from 'typeorm';
import type { Account } from '../../accounts/account.entity.js';
import { LegacySoldExits1765740000000 } from '../../database/migrations/1765740000000-legacy-sold-exits.js';
import { seedAdmin, seedCatalog, seedReseller } from '../../testing/fixtures.js';
import { createTestApp, resetDatabase } from '../../testing/test-app.js';
import type { Product } from '../products/product.entity.js';
import { ProductsService } from '../products/products.service.js';
import type { Purchase } from '../purchases/purchase.entity.js';
import { PurchasesService } from '../purchases/purchases.service.js';
import { StockExitsService } from '../stock-exits/stock-exits.service.js';
import { SalesService } from './sales.service.js';

describe('Old "sold" Stock Exits become Sales', () => {
  let app: INestApplication;
  let db: DataSource;
  let sales: SalesService;
  let products: ProductsService;
  let bia: Account;
  let carla: Account;
  let essencial: Product;
  let purchase: Purchase;

  beforeAll(async () => {
    app = await createTestApp();
    db = app.get(DataSource);
    sales = app.get(SalesService);
    products = app.get(ProductsService);
  });
  beforeEach(async () => {
    await resetDatabase(app);
    const admin = await seedAdmin(app);
    bia = await seedReseller(app, admin, 'bia@example.com');
    carla = await seedReseller(app, admin, 'carla@example.com');
    const { supplier, productType } = await seedCatalog(app, admin);
    essencial = await products.createProduct(bia, { name: 'Essencial', supplierId: supplier.id, productTypeId: productType.id });
    purchase = await app
      .get(PurchasesService)
      .recordPurchase(bia, essencial.id, { quantity: 10, purchasedOn: '2026-11-01', unitCost: '20.00', suggestedPrice: '39.90' });
    // The test database already has the rule this migration adds; lift it to seed exits from before Sales.
    await db.query(`ALTER TABLE stock_exits DROP CONSTRAINT stock_exits_sold_has_sale`);
  });
  afterEach(async () => {
    await db.query(`ALTER TABLE stock_exits DROP CONSTRAINT IF EXISTS stock_exits_sold_has_sale`);
    await new LegacySoldExits1765740000000().up(db.createQueryRunner());
  });
  afterAll(() => app.close());

  const seedOldExit = (quantity: number, exitedOn: string, reason = 'sold') =>
    db.query(`INSERT INTO stock_exits (purchase_id, quantity, exited_on, reason) VALUES ($1, $2, $3, $4)`, [
      purchase.id,
      quantity,
      exitedOn,
      reason,
    ]);
  const migrate = () => new LegacySoldExits1765740000000().up(db.createQueryRunner());

  it('turns each into a one-line Sale with no Customer and the price missing, On Hand unchanged', async () => {
    await seedOldExit(2, '2026-11-10');
    await seedOldExit(1, '2026-11-20');
    await seedOldExit(3, '2026-11-15', 'damaged_or_lost');

    await migrate();

    const migrated = await sales.listSales(bia);
    expect(migrated.map((s) => [s.soldOn, s.customer, s.total, s.itemCount, s.lines.map((l) => [l.product.name, l.salePrice])])).toEqual([
      ['2026-11-20', null, null, 1, [['Essencial', null]]],
      ['2026-11-10', null, null, 2, [['Essencial', null]]],
    ]);
    expect((await products.getProduct(bia, essencial.id)).onHand).toBe(4);
    const exits = await app.get(StockExitsService).listStockExits(bia);
    expect(exits.filter((e) => e.reason === 'sold').every((e) => e.sale !== null)).toBe(true);
    expect(exits.find((e) => e.reason === 'damaged_or_lost')?.sale).toBeNull();
    expect(await sales.listSales(carla)).toEqual([]);
  });

  it('completes a migrated Sale when its Sale Price is filled in through the edit', async () => {
    await seedOldExit(2, '2026-11-10');
    await migrate();
    const [sale] = await sales.listSales(bia);

    const completed = await sales.updateSale(bia, sale.id, {
      soldOn: sale.soldOn,
      lines: [{ productId: essencial.id, salePrice: '39.90', parts: [{ purchaseId: purchase.id, quantity: 2 }] }],
    });

    expect(completed).toMatchObject({ total: '79.80', itemCount: 2 });
    expect((await products.getProduct(bia, essencial.id)).onHand).toBe(8);
  });

  it('from then on refuses a sold exit without a Sale', async () => {
    await migrate();

    await expect(seedOldExit(1, '2026-12-01')).rejects.toThrow(/stock_exits_sold_has_sale/);
  });
});
