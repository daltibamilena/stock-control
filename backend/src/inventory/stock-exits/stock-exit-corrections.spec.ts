import { ConflictException, NotFoundException, type INestApplication } from '@nestjs/common';
import type { Account } from '../../accounts/account.entity.js';
import { seedAdmin, seedCatalog, seedReseller } from '../../testing/fixtures.js';
import { createTestApp, resetDatabase } from '../../testing/test-app.js';
import type { Purchase } from '../purchases/purchase.entity.js';
import { ProductsService } from '../products/products.service.js';
import { PurchasesService } from '../purchases/purchases.service.js';
import type { StockExit } from './stock-exit.entity.js';
import { StockExitsService } from './stock-exits.service.js';

describe('Correcting Stock Exits', () => {
  let app: INestApplication;
  let purchases: PurchasesService;
  let exits: StockExitsService;
  let bia: Account;
  let carla: Account;
  let productId: string;
  let purchase: Purchase; // 10 units
  let exit: StockExit; // 4 of them, sold on 2026-12-01

  beforeAll(async () => {
    app = await createTestApp();
    purchases = app.get(PurchasesService);
    exits = app.get(StockExitsService);
  });
  beforeEach(async () => {
    await resetDatabase(app);
    const admin = await seedAdmin(app);
    bia = await seedReseller(app, admin, 'bia@example.com');
    carla = await seedReseller(app, admin, 'carla@example.com');
    const { supplier, productType } = await seedCatalog(app, admin);
    const product = await app
      .get(ProductsService)
      .createProduct(bia, { name: 'Essencial', supplierId: supplier.id, productTypeId: productType.id });
    productId = product.id;
    purchase = await purchases.recordPurchase(bia, productId, {
      quantity: 10,
      purchasedOn: '2026-11-01',
      unitCost: '20.00',
      suggestedPrice: '39.90',
    });
    exit = await exits.recordStockExit(bia, { purchaseId: purchase.id, quantity: 4, exitedOn: '2026-12-01', reason: 'personal_use_or_gift' });
  });
  afterAll(() => app.close());

  const onHand = async () => (await purchases.listProductPurchases(bia, productId))[0].onHand;

  describe('editing', () => {
    it('changes the quantity, date and Exit Reason', async () => {
      const updated = await exits.updateStockExit(bia, exit.id, {
        quantity: 7,
        exitedOn: '2026-12-05',
        reason: 'damaged_or_lost',
      });

      expect(updated).toMatchObject({ quantity: 7, exitedOn: '2026-12-05', reason: 'damaged_or_lost' });
      expect(await onHand()).toBe(3);
    });

    it('allows up to what the Purchase has On Hand plus this exit’s own quantity', async () => {
      // 6 On Hand + the 4 this exit took = 10.
      await exits.updateStockExit(bia, exit.id, { quantity: 10 });
      expect(await onHand()).toBe(0);
    });

    it('refuses more than that', async () => {
      await expect(exits.updateStockExit(bia, exit.id, { quantity: 11 })).rejects.toBeInstanceOf(ConflictException);
      expect(await onHand()).toBe(6);
    });

    it('lowering the quantity puts units back On Hand', async () => {
      await exits.updateStockExit(bia, exit.id, { quantity: 1 });
      expect(await onHand()).toBe(9);
    });

    it('can’t race another exit into overdrawing the Purchase', async () => {
      // 6 On Hand: raising this exit by 5 and taking 5 more at once can't both fit.
      const results = await Promise.allSettled([
        exits.updateStockExit(bia, exit.id, { quantity: 9 }),
        exits.recordStockExit(bia, { purchaseId: purchase.id, quantity: 5, exitedOn: '2026-12-02', reason: 'personal_use_or_gift' }),
      ]);

      expect(results.map((r) => r.status).sort()).toEqual(['fulfilled', 'rejected']);
      expect(await onHand()).toBeGreaterThanOrEqual(0);
    });
  });

  describe('deleting', () => {
    it('removes the exit and puts its units back On Hand', async () => {
      await exits.deleteStockExit(bia, exit.id);

      expect(await exits.listStockExits(bia)).toEqual([]);
      expect(await onHand()).toBe(10);
    });

    it('lets the Purchase be deleted once its last exit is gone', async () => {
      await exits.deleteStockExit(bia, exit.id);
      await purchases.deletePurchase(bia, purchase.id);

      expect(await purchases.listPurchases(bia)).toEqual([]);
    });
  });

  describe('another Reseller', () => {
    it('can’t edit or delete the exit: not found', async () => {
      await expect(exits.updateStockExit(carla, exit.id, { quantity: 1 })).rejects.toBeInstanceOf(NotFoundException);
      await expect(exits.deleteStockExit(carla, exit.id)).rejects.toBeInstanceOf(NotFoundException);
      expect(await onHand()).toBe(6);
    });
  });
});
