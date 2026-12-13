import { ConflictException, NotFoundException, type INestApplication } from '@nestjs/common';
import type { Account } from '../../accounts/account.entity.js';
import { seedAdmin, seedCatalog, seedReseller } from '../../testing/fixtures.js';
import { createTestApp, resetDatabase } from '../../testing/test-app.js';
import type { Product } from './product.entity.js';
import { ProductsService } from './products.service.js';
import { PurchasesService, type NewPurchase } from '../purchases/purchases.service.js';
import { StockExitsService } from '../stock-exits/stock-exits.service.js';

describe('Disabling and deleting Products', () => {
  let app: INestApplication;
  let products: ProductsService;
  let purchases: PurchasesService;
  let bia: Account;
  let carla: Account;
  let essencial: Product;

  beforeAll(async () => {
    app = await createTestApp();
    products = app.get(ProductsService);
    purchases = app.get(PurchasesService);
  });
  beforeEach(async () => {
    await resetDatabase(app);
    const admin = await seedAdmin(app);
    bia = await seedReseller(app, admin, 'bia@example.com');
    carla = await seedReseller(app, admin, 'carla@example.com');
    const { supplier, productType } = await seedCatalog(app, admin);
    const ids = { supplierId: supplier.id, productTypeId: productType.id };
    essencial = await products.createProduct(bia, { name: 'Essencial', ...ids });
    await products.createProduct(bia, { name: 'Kaiak', ...ids });
  });
  afterAll(() => app.close());

  const buy: NewPurchase = { quantity: 5, purchasedOn: '2026-11-01', unitCost: '20.00', suggestedPrice: '39.90' };

  describe('a Disabled Product', () => {
    it('refuses new Purchases', async () => {
      await products.disableProduct(bia, essencial.id);

      await expect(purchases.recordPurchase(bia, essencial.id, buy)).rejects.toThrow(
        new ConflictException('This Product is Disabled, so it takes no new Purchases'),
      );
    });

    it('still allows Stock Exits, so what is left can be sold', async () => {
      const purchase = await purchases.recordPurchase(bia, essencial.id, buy);
      await products.disableProduct(bia, essencial.id);

      await app
        .get(StockExitsService)
        .recordStockExit(bia, { purchaseId: purchase.id, quantity: 5, exitedOn: '2026-12-01', reason: 'personal_use_or_gift' });

      expect((await products.getProduct(bia, essencial.id)).onHand).toBe(0);
    });

    it('takes Purchases again once re-enabled', async () => {
      await products.disableProduct(bia, essencial.id);
      const enabled = await products.enableProduct(bia, essencial.id);

      expect(enabled.disabled).toBe(false);
      await purchases.recordPurchase(bia, essencial.id, buy);
      expect((await products.getProduct(bia, essencial.id)).onHand).toBe(5);
    });

    it('is hidden from the list unless asked for', async () => {
      await products.disableProduct(bia, essencial.id);

      expect((await products.listProducts(bia)).map((p) => p.name)).toEqual(['Kaiak']);
      expect((await products.listProducts(bia, { includeDisabled: true })).map((p) => [p.name, p.disabled])).toEqual([
        ['Essencial', true],
        ['Kaiak', false],
      ]);
    });

    it('can’t be slipped in while a Purchase is being recorded', async () => {
      const [purchase, disable] = await Promise.allSettled([
        purchases.recordPurchase(bia, essencial.id, buy),
        products.disableProduct(bia, essencial.id),
      ]);

      expect(disable.status).toBe('fulfilled');
      // Either the Purchase got in before the Disable, or it was refused after it.
      const onHand = (await products.getProduct(bia, essencial.id)).onHand;
      expect(purchase.status === 'fulfilled' ? onHand : 0).toBe(onHand);
    });
  });

  describe('deleting', () => {
    it('removes a Product with no Purchases', async () => {
      await products.deleteProduct(bia, essencial.id);

      await expect(products.getProduct(bia, essencial.id)).rejects.toBeInstanceOf(NotFoundException);
    });

    it('is refused for a Product with Purchases, suggesting Disable', async () => {
      await purchases.recordPurchase(bia, essencial.id, buy);

      await expect(products.deleteProduct(bia, essencial.id)).rejects.toThrow(
        new ConflictException('This Product has Purchases, so it can only be Disabled'),
      );
    });
  });

  describe('another Reseller', () => {
    it('can’t Disable, enable or delete the Product: not found', async () => {
      await expect(products.disableProduct(carla, essencial.id)).rejects.toBeInstanceOf(NotFoundException);
      await expect(products.enableProduct(carla, essencial.id)).rejects.toBeInstanceOf(NotFoundException);
      await expect(products.deleteProduct(carla, essencial.id)).rejects.toBeInstanceOf(NotFoundException);
      expect((await products.getProduct(bia, essencial.id)).disabled).toBe(false);
    });
  });
});
