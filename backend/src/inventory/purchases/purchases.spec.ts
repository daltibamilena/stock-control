import { NotFoundException, type INestApplication } from '@nestjs/common';
import type { Account } from '../../accounts/account.entity.js';
import { seedAdmin, seedCatalog, seedReseller } from '../../testing/fixtures.js';
import { createTestApp, resetDatabase } from '../../testing/test-app.js';
import type { Product } from '../products/product.entity.js';
import { ProductsService } from '../products/products.service.js';
import { PurchasesService, type NewPurchase } from './purchases.service.js';

describe('Purchases', () => {
  let app: INestApplication;
  let products: ProductsService;
  let purchases: PurchasesService;
  let bia: Account;
  let carla: Account;
  let essencial: Product;
  let kaiak: Product;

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
    kaiak = await products.createProduct(bia, { name: 'Kaiak', ...ids });
  });
  afterAll(() => app.close());

  const buy = (overrides: Partial<NewPurchase> = {}): NewPurchase => ({
    quantity: 10,
    purchasedOn: '2026-11-01',
    unitCost: '20.00',
    suggestedPrice: '39.90',
    ...overrides,
  });

  it('records a Purchase with its quantity, date, Unit Cost and Suggested Price', async () => {
    const purchase = await purchases.recordPurchase(bia, essencial.id, buy());

    expect(purchase).toEqual({
      id: expect.any(String),
      product: { id: essencial.id, name: 'Essencial' },
      quantity: 10,
      purchasedOn: '2026-11-01',
      unitCost: '20.00',
      suggestedPrice: '39.90',
      onHand: 10,
    });
  });

  it('keeps money exact to the cent', async () => {
    const purchase = await purchases.recordPurchase(bia, essencial.id, buy({ unitCost: '0.1', suggestedPrice: '1234567.89' }));
    expect(purchase).toMatchObject({ unitCost: '0.10', suggestedPrice: '1234567.89' });
  });

  describe('On Hand', () => {
    it('is the sum of a Product’s Purchases', async () => {
      await purchases.recordPurchase(bia, essencial.id, buy({ quantity: 10 }));
      await purchases.recordPurchase(bia, essencial.id, buy({ quantity: 5 }));
      await purchases.recordPurchase(bia, kaiak.id, buy({ quantity: 3 }));

      const listed = await products.listProducts(bia);
      expect(listed.map((p) => [p.name, p.onHand])).toEqual([
        ['Essencial', 15],
        ['Kaiak', 3],
      ]);
      expect((await products.getProduct(bia, essencial.id)).onHand).toBe(15);
    });

    it('is zero, with no Suggested Price, before the first Purchase', async () => {
      expect(await products.getProduct(bia, essencial.id)).toMatchObject({ onHand: 0, suggestedPrice: null });
    });
  });

  describe('the current Suggested Price', () => {
    it('comes from the Purchase with the latest date, whatever order they were recorded in', async () => {
      await purchases.recordPurchase(bia, essencial.id, buy({ purchasedOn: '2026-11-10', suggestedPrice: '45.00' }));
      await purchases.recordPurchase(bia, essencial.id, buy({ purchasedOn: '2026-10-01', suggestedPrice: '35.00' }));

      expect((await products.getProduct(bia, essencial.id)).suggestedPrice).toBe('45.00');
    });

    it('on the same date, comes from the most recently recorded Purchase', async () => {
      await purchases.recordPurchase(bia, essencial.id, buy({ suggestedPrice: '39.90' }));
      await purchases.recordPurchase(bia, essencial.id, buy({ suggestedPrice: '42.50' }));

      expect((await products.getProduct(bia, essencial.id)).suggestedPrice).toBe('42.50');
    });
  });

  describe('listing', () => {
    it('lists all the Reseller’s Purchases, newest date first', async () => {
      await purchases.recordPurchase(bia, essencial.id, buy({ purchasedOn: '2026-10-01' }));
      await purchases.recordPurchase(bia, kaiak.id, buy({ purchasedOn: '2026-12-01' }));
      await purchases.recordPurchase(bia, essencial.id, buy({ purchasedOn: '2026-11-01' }));

      const listed = await purchases.listPurchases(bia);
      expect(listed.map((p) => [p.product.name, p.purchasedOn])).toEqual([
        ['Kaiak', '2026-12-01'],
        ['Essencial', '2026-11-01'],
        ['Essencial', '2026-10-01'],
      ]);
    });

    it('lists one Product’s Purchases', async () => {
      await purchases.recordPurchase(bia, essencial.id, buy());
      await purchases.recordPurchase(bia, kaiak.id, buy());

      expect((await purchases.listProductPurchases(bia, essencial.id)).map((p) => p.product.name)).toEqual(['Essencial']);
    });
  });

  describe('isolation between Resellers', () => {
    it('can’t record a Purchase on another Reseller’s Product: not found', async () => {
      await expect(purchases.recordPurchase(carla, essencial.id, buy())).rejects.toBeInstanceOf(NotFoundException);
      expect((await products.getProduct(bia, essencial.id)).onHand).toBe(0);
    });

    it('doesn’t show another Reseller’s Purchases', async () => {
      await purchases.recordPurchase(bia, essencial.id, buy());

      expect(await purchases.listPurchases(carla)).toEqual([]);
      await expect(purchases.listProductPurchases(carla, essencial.id)).rejects.toBeInstanceOf(NotFoundException);
    });
  });
});
