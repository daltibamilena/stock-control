import { ForbiddenException, NotFoundException, type INestApplication } from '@nestjs/common';
import type { Account } from '../accounts/account.entity.js';
import { seedAdmin, seedCatalog, seedReseller } from '../testing/fixtures.js';
import { createTestApp, resetDatabase } from '../testing/test-app.js';
import type { InventoryActor } from './core/owner.js';
import { ProductsService } from './products/products.service.js';
import { PurchasesService } from './purchases/purchases.service.js';
import { StockExitsService } from './stock-exits/stock-exits.service.js';

describe('An Admin acting for a Reseller', () => {
  let app: INestApplication;
  let products: ProductsService;
  let purchases: PurchasesService;
  let exits: StockExitsService;
  let admin: Account;
  let bia: Account;
  let carla: Account;
  let forBia: InventoryActor;
  let ids: { supplierId: string; productTypeId: string };

  beforeAll(async () => {
    app = await createTestApp();
    products = app.get(ProductsService);
    purchases = app.get(PurchasesService);
    exits = app.get(StockExitsService);
  });
  beforeEach(async () => {
    await resetDatabase(app);
    admin = await seedAdmin(app);
    bia = await seedReseller(app, admin, 'bia@example.com');
    carla = await seedReseller(app, admin, 'carla@example.com');
    const { supplier, productType } = await seedCatalog(app, admin);
    ids = { supplierId: supplier.id, productTypeId: productType.id };
    forBia = { ...admin, actingForId: bia.id };
  });
  afterAll(() => app.close());

  const buy = { quantity: 10, purchasedOn: '2026-11-01', unitCost: '20.00', suggestedPrice: '39.90' };

  it('runs every Inventory operation, and what they record belongs to the Reseller', async () => {
    // Products
    const product = await products.createProduct(forBia, { name: 'Essencial', ...ids });
    await products.updateProduct(forBia, product.id, { productCode: 'A-1' });
    expect((await products.listProducts(bia)).map((p) => [p.name, p.productCode])).toEqual([['Essencial', 'A-1']]);

    // Purchases
    const purchase = await purchases.recordPurchase(forBia, product.id, buy);
    await purchases.updatePurchase(forBia, purchase.id, { unitCost: '18.00' });
    expect(await purchases.listProductPurchases(forBia, product.id)).toEqual(await purchases.listProductPurchases(bia, product.id));
    expect((await purchases.listPurchases(forBia)).map((p) => p.unitCost)).toEqual(['18.00']);

    // Stock Exits, single and split
    const exit = await exits.recordStockExit(forBia, { purchaseId: purchase.id, quantity: 2, exitedOn: '2026-12-01', reason: 'personal_use_or_gift' });
    await exits.recordSplitStockExit(forBia, {
      exitedOn: '2026-12-02',
      reason: 'damaged_or_lost',
      parts: [{ purchaseId: purchase.id, quantity: 1 }],
    });
    await exits.updateStockExit(forBia, exit.id, { quantity: 3 });
    expect((await exits.listStockExits(bia)).map((e) => e.quantity).sort((a, b) => a - b)).toEqual([1, 3]);

    // Overview
    const overview = await products.stockOverview(forBia);
    expect(overview.totals).toEqual({ onHand: 6, heldCost: '108.00' });
    expect(await products.getProduct(forBia, product.id)).toEqual(await products.getProduct(bia, product.id));

    // Same rules as the Reseller: refusals included
    await expect(purchases.deletePurchase(forBia, purchase.id)).rejects.toThrow(/Stock has already left/);

    // Deletes and Disable
    await exits.deleteStockExit(forBia, exit.id);
    await products.disableProduct(forBia, product.id);
    await expect(purchases.recordPurchase(forBia, product.id, buy)).rejects.toThrow(/Disabled/);
    await products.enableProduct(forBia, product.id);
    const second = await products.createProduct(forBia, { name: 'Kaiak', ...ids });
    await products.deleteProduct(forBia, second.id);
    expect((await products.listProducts(bia)).map((p) => p.name)).toEqual(['Essencial']);
  });

  it('sees only the chosen Reseller’s records', async () => {
    const carlas = await products.createProduct(carla, { name: 'Da Carla', ...ids });

    expect(await products.listProducts(forBia)).toEqual([]);
    await expect(products.getProduct(forBia, carlas.id)).rejects.toBeInstanceOf(NotFoundException);
  });

  it('must choose a Reseller: an Admin holds no stock', async () => {
    await expect(products.createProduct(admin, { name: 'Essencial', ...ids })).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('can’t act for an Admin or an unknown account', async () => {
    await expect(products.listProducts({ ...admin, actingForId: admin.id })).rejects.toBeInstanceOf(NotFoundException);
    await expect(products.listProducts({ ...admin, actingForId: crypto.randomUUID() })).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('a Reseller can’t act for another Reseller', async () => {
    await expect(products.listProducts({ ...bia, actingForId: carla.id })).rejects.toBeInstanceOf(ForbiddenException);
    // Naming themself is the same as naming no one.
    expect(await products.listProducts({ ...bia, actingForId: bia.id })).toEqual([]);
  });
});
