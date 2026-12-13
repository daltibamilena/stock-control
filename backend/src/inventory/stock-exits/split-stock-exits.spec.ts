import { BadRequestException, ConflictException, NotFoundException, type INestApplication } from '@nestjs/common';
import type { Account } from '../../accounts/account.entity.js';
import { seedAdmin, seedCatalog, seedReseller } from '../../testing/fixtures.js';
import { createTestApp, resetDatabase } from '../../testing/test-app.js';
import type { Purchase } from '../purchases/purchase.entity.js';
import { ProductsService } from '../products/products.service.js';
import { PurchasesService } from '../purchases/purchases.service.js';
import { StockExitsService } from './stock-exits.service.js';

describe('Splitting an exit across Purchases', () => {
  let app: INestApplication;
  let purchases: PurchasesService;
  let exits: StockExitsService;
  let bia: Account;
  let carla: Account;
  let productId: string;
  let a: Purchase; // 4 units
  let b: Purchase; // 10 units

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
    productId = (
      await app.get(ProductsService).createProduct(bia, { name: 'Essencial', supplierId: supplier.id, productTypeId: productType.id })
    ).id;
    const bought = { purchasedOn: '2026-11-01', unitCost: '20.00', suggestedPrice: '39.90' };
    a = await purchases.recordPurchase(bia, productId, { ...bought, quantity: 4 });
    b = await purchases.recordPurchase(bia, productId, { ...bought, quantity: 10, unitCost: '22.00' });
  });
  afterAll(() => app.close());

  const onHand = async () =>
    Object.fromEntries((await purchases.listProductPurchases(bia, productId)).map((p) => [p.id === a.id ? 'a' : 'b', p.onHand]));
  const split = (parts: { purchaseId: string; quantity: number }[]) =>
    exits.recordSplitStockExit(bia, { exitedOn: '2026-12-01', reason: 'personal_use_or_gift', parts });

  it('records one Stock Exit per Purchase, sharing the date and Exit Reason', async () => {
    const recorded = await split([
      { purchaseId: a.id, quantity: 4 },
      { purchaseId: b.id, quantity: 2 },
    ]);

    expect(recorded.map((e) => [e.purchase.unitCost, e.quantity, e.exitedOn, e.reason])).toEqual([
      ['20.00', 4, '2026-12-01', 'personal_use_or_gift'],
      ['22.00', 2, '2026-12-01', 'personal_use_or_gift'],
    ]);
    expect(await onHand()).toEqual({ a: 0, b: 8 });
  });

  it('records nothing when one part doesn’t fit its Purchase', async () => {
    await expect(
      split([
        { purchaseId: b.id, quantity: 2 },
        { purchaseId: a.id, quantity: 5 },
      ]),
    ).rejects.toBeInstanceOf(ConflictException);

    expect(await exits.listStockExits(bia)).toEqual([]);
    expect(await onHand()).toEqual({ a: 4, b: 10 });
  });

  it('records nothing when one part is another Reseller’s Purchase', async () => {
    await expect(
      exits.recordSplitStockExit(carla, {
        exitedOn: '2026-12-01',
        reason: 'personal_use_or_gift',
        parts: [{ purchaseId: a.id, quantity: 1 }],
      }),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(await onHand()).toEqual({ a: 4, b: 10 });
  });

  it('refuses the same Purchase twice', async () => {
    await expect(
      split([
        { purchaseId: a.id, quantity: 1 },
        { purchaseId: a.id, quantity: 1 },
      ]),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('runs alongside overlapping splits without deadlock or overdraw', async () => {
    // Opposite part orders would deadlock without a fixed lock order.
    const results = await Promise.allSettled([
      split([
        { purchaseId: a.id, quantity: 2 },
        { purchaseId: b.id, quantity: 5 },
      ]),
      split([
        { purchaseId: b.id, quantity: 5 },
        { purchaseId: a.id, quantity: 2 },
      ]),
      split([
        { purchaseId: a.id, quantity: 1 },
        { purchaseId: b.id, quantity: 1 },
      ]),
    ]);

    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(2);
    const left = await onHand();
    expect(left.a).toBeGreaterThanOrEqual(0);
    expect(left.b).toBeGreaterThanOrEqual(0);
    expect((await exits.listStockExits(bia)).length).toBe(4);
  });
});
