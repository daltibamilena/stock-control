import { ConflictException, NotFoundException, type INestApplication } from '@nestjs/common';
import type { Account } from '../../accounts/account.entity.js';
import { seedAdmin, seedCatalog, seedReseller } from '../../testing/fixtures.js';
import { createTestApp, resetDatabase } from '../../testing/test-app.js';
import type { Product } from '../products/product.entity.js';
import type { Purchase } from '../purchases/purchase.entity.js';
import { ProductsService } from '../products/products.service.js';
import { PurchasesService } from '../purchases/purchases.service.js';
import { StockExitsService, type NewStockExit } from './stock-exits.service.js';

describe('Stock Exits', () => {
  let app: INestApplication;
  let products: ProductsService;
  let purchases: PurchasesService;
  let exits: StockExitsService;
  let bia: Account;
  let carla: Account;
  let essencial: Product;
  let kaiak: Product;
  let first: Purchase; // 10 units at R$ 20.00
  let second: Purchase; // 5 units at R$ 25.00

  beforeAll(async () => {
    app = await createTestApp();
    products = app.get(ProductsService);
    purchases = app.get(PurchasesService);
    exits = app.get(StockExitsService);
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
    const bought = { purchasedOn: '2026-11-01', suggestedPrice: '39.90' };
    first = await purchases.recordPurchase(bia, essencial.id, { ...bought, quantity: 10, unitCost: '20.00' });
    second = await purchases.recordPurchase(bia, essencial.id, { ...bought, quantity: 5, unitCost: '25.00' });
  });
  afterAll(() => app.close());

  const exit = (overrides: Partial<NewStockExit> = {}): NewStockExit => ({
    purchaseId: first.id,
    quantity: 3,
    exitedOn: '2026-12-01',
    reason: 'personal_use_or_gift',
    ...overrides,
  });
  const onHand = async (purchase: Purchase) =>
    (await purchases.listProductPurchases(bia, essencial.id)).find((p) => p.id === purchase.id)!.onHand;

  it('records a Stock Exit from the chosen Purchase', async () => {
    const recorded = await exits.recordStockExit(bia, exit({ purchaseId: second.id, quantity: 2, reason: 'damaged_or_lost' }));

    expect(recorded).toEqual({
      id: expect.any(String),
      product: { id: essencial.id, name: 'Essencial' },
      purchase: { id: second.id, purchasedOn: '2026-11-01', unitCost: '25.00' },
      quantity: 2,
      exitedOn: '2026-12-01',
      reason: 'damaged_or_lost',
      sale: null,
    });
  });

  describe('On Hand', () => {
    it('goes down on the chosen Purchase only', async () => {
      await exits.recordStockExit(bia, exit({ purchaseId: second.id, quantity: 2 }));

      expect(await onHand(first)).toBe(10);
      expect(await onHand(second)).toBe(3);
    });

    it('of the Product is the sum over its Purchases, after exits', async () => {
      await exits.recordStockExit(bia, exit({ quantity: 4 }));
      await exits.recordStockExit(bia, exit({ purchaseId: second.id, quantity: 5 }));

      expect((await products.getProduct(bia, essencial.id)).onHand).toBe(6);
    });
  });

  describe('taking more than On Hand', () => {
    it('is refused', async () => {
      await expect(exits.recordStockExit(bia, exit({ purchaseId: second.id, quantity: 6 }))).rejects.toThrow(
        new ConflictException('This Purchase has only 5 On Hand'),
      );
    });

    it('is refused once earlier exits used it up', async () => {
      await exits.recordStockExit(bia, exit({ purchaseId: second.id, quantity: 5 }));
      await expect(exits.recordStockExit(bia, exit({ purchaseId: second.id, quantity: 1 }))).rejects.toThrow(
        new ConflictException('This Purchase has nothing On Hand'),
      );
    });

    it('can’t happen through exits recorded at the same moment', async () => {
      // Five exits of 3 race for 10 units: exactly three fit.
      const results = await Promise.allSettled(Array.from({ length: 5 }, () => exits.recordStockExit(bia, exit())));

      expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(3);
      expect(results.filter((r) => r.status === 'rejected').map((r) => (r as PromiseRejectedResult).reason)).toEqual([
        expect.any(ConflictException),
        expect.any(ConflictException),
      ]);
      expect(await onHand(first)).toBe(1);
    });
  });

  describe('listing', () => {
    beforeEach(async () => {
      await exits.recordStockExit(bia, exit({ exitedOn: '2026-11-15', reason: 'personal_use_or_gift' }));
      await exits.recordStockExit(bia, exit({ exitedOn: '2026-12-01', reason: 'damaged_or_lost', quantity: 1 }));
      const kaiakPurchase = await purchases.recordPurchase(bia, kaiak.id, {
        quantity: 4,
        purchasedOn: '2026-11-01',
        unitCost: '30.00',
        suggestedPrice: '59.90',
      });
      await exits.recordStockExit(bia, exit({ purchaseId: kaiakPurchase.id, exitedOn: '2026-12-10', quantity: 2 }));
    });

    const summary = (list: { product: { name: string }; exitedOn: string; reason: string }[]) =>
      list.map((e) => `${e.product.name} ${e.exitedOn} ${e.reason}`);

    it('lists every Stock Exit, newest first', async () => {
      expect(summary(await exits.listStockExits(bia))).toEqual([
        'Kaiak 2026-12-10 personal_use_or_gift',
        'Essencial 2026-12-01 damaged_or_lost',
        'Essencial 2026-11-15 personal_use_or_gift',
      ]);
    });

    it('filters by Product, Exit Reason and dates', async () => {
      expect(summary(await exits.listStockExits(bia, { productId: kaiak.id }))).toEqual(['Kaiak 2026-12-10 personal_use_or_gift']);
      expect(summary(await exits.listStockExits(bia, { reason: 'personal_use_or_gift' }))).toEqual([
        'Kaiak 2026-12-10 personal_use_or_gift',
        'Essencial 2026-11-15 personal_use_or_gift',
      ]);
      expect(summary(await exits.listStockExits(bia, { from: '2026-12-01', to: '2026-12-01' }))).toEqual([
        'Essencial 2026-12-01 damaged_or_lost',
      ]);
    });
  });

  describe('isolation between Resellers', () => {
    it('can’t take stock from another Reseller’s Purchase: not found', async () => {
      await expect(exits.recordStockExit(carla, exit())).rejects.toBeInstanceOf(NotFoundException);
      expect(await onHand(first)).toBe(10);
    });

    it('doesn’t show another Reseller’s Stock Exits', async () => {
      await exits.recordStockExit(bia, exit());
      expect(await exits.listStockExits(carla)).toEqual([]);
    });
  });
});
