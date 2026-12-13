import { ConflictException, NotFoundException, type INestApplication } from '@nestjs/common';
import type { Account } from '../../accounts/account.entity.js';
import { seedAdmin, seedCatalog, seedReseller } from '../../testing/fixtures.js';
import { createTestApp, resetDatabase } from '../../testing/test-app.js';
import type { Product } from '../products/product.entity.js';
import type { Purchase } from './purchase.entity.js';
import { ProductsService } from '../products/products.service.js';
import { PurchasesService } from './purchases.service.js';
import { StockExitsService } from '../stock-exits/stock-exits.service.js';

describe('Correcting Purchases', () => {
  let app: INestApplication;
  let products: ProductsService;
  let purchases: PurchasesService;
  let exits: StockExitsService;
  let bia: Account;
  let carla: Account;
  let essencial: Product;
  let purchase: Purchase; // 10 units, R$ 20.00, suggested R$ 39.90, 2026-11-01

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
    essencial = await products.createProduct(bia, {
      name: 'Essencial',
      supplierId: supplier.id,
      productTypeId: productType.id,
    });
    purchase = await purchases.recordPurchase(bia, essencial.id, {
      quantity: 10,
      purchasedOn: '2026-11-01',
      unitCost: '20.00',
      suggestedPrice: '39.90',
    });
  });
  afterAll(() => app.close());

  const takeOut = (quantity: number) =>
    exits.recordStockExit(bia, { purchaseId: purchase.id, quantity, exitedOn: '2026-12-01', reason: 'personal_use_or_gift' });

  describe('editing', () => {
    it('changes the date, Unit Cost and Suggested Price at any time', async () => {
      await takeOut(10);

      const updated = await purchases.updatePurchase(bia, purchase.id, {
        purchasedOn: '2026-10-15',
        unitCost: '18.50',
        suggestedPrice: '37.00',
      });

      expect(updated).toMatchObject({ purchasedOn: '2026-10-15', unitCost: '18.50', suggestedPrice: '37.00', onHand: 0 });
    });

    it('changes the quantity, and On Hand with it', async () => {
      await takeOut(4);

      expect((await purchases.updatePurchase(bia, purchase.id, { quantity: 12 })).onHand).toBe(8);
      expect((await purchases.updatePurchase(bia, purchase.id, { quantity: 4 })).onHand).toBe(0);
    });

    it('refuses a quantity below what has already left', async () => {
      await takeOut(6);

      await expect(purchases.updatePurchase(bia, purchase.id, { quantity: 5 })).rejects.toThrow(
        new ConflictException("6 units have already left this Purchase, so it can't hold fewer"),
      );
      expect((await products.getProduct(bia, essencial.id)).onHand).toBe(4);
    });

    it('can’t race a Stock Exit into negative On Hand', async () => {
      // Lowering to 5 and taking 6 out at once: whichever runs second must be refused.
      const [edit, exit] = await Promise.allSettled([
        purchases.updatePurchase(bia, purchase.id, { quantity: 5 }),
        takeOut(6),
      ]);

      expect([edit.status, exit.status].sort()).toEqual(['fulfilled', 'rejected']);
      expect((await products.getProduct(bia, essencial.id)).onHand).toBeGreaterThanOrEqual(0);
    });

    it('recalculates the current Suggested Price', async () => {
      const later = await purchases.recordPurchase(bia, essencial.id, {
        quantity: 1,
        purchasedOn: '2026-12-01',
        unitCost: '21.00',
        suggestedPrice: '45.00',
      });
      expect((await products.getProduct(bia, essencial.id)).suggestedPrice).toBe('45.00');

      // Moving the later Purchase before the first one makes the first one the latest.
      await purchases.updatePurchase(bia, later.id, { purchasedOn: '2026-10-01' });
      expect((await products.getProduct(bia, essencial.id)).suggestedPrice).toBe('39.90');

      await purchases.updatePurchase(bia, purchase.id, { suggestedPrice: '41.00' });
      expect((await products.getProduct(bia, essencial.id)).suggestedPrice).toBe('41.00');
    });
  });

  describe('deleting', () => {
    it('removes a Purchase no stock has left, and its units from On Hand', async () => {
      await purchases.deletePurchase(bia, purchase.id);

      expect(await purchases.listPurchases(bia)).toEqual([]);
      expect(await products.getProduct(bia, essencial.id)).toMatchObject({ onHand: 0, suggestedPrice: null });
    });

    it('is refused once stock has left the Purchase', async () => {
      await takeOut(1);

      await expect(purchases.deletePurchase(bia, purchase.id)).rejects.toBeInstanceOf(ConflictException);
      expect(await purchases.listPurchases(bia)).toHaveLength(1);
    });
  });

  describe('another Reseller', () => {
    it('can’t edit or delete the Purchase: not found', async () => {
      await expect(purchases.updatePurchase(carla, purchase.id, { unitCost: '1.00' })).rejects.toBeInstanceOf(
        NotFoundException,
      );
      await expect(purchases.deletePurchase(carla, purchase.id)).rejects.toBeInstanceOf(NotFoundException);
      expect((await purchases.listPurchases(bia))[0].unitCost).toBe('20.00');
    });
  });
});
