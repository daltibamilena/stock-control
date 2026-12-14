import { BadRequestException, ConflictException, type INestApplication } from '@nestjs/common';
import type { Account } from '../../accounts/account.entity.js';
import { seedAdmin, seedCatalog, seedReseller } from '../../testing/fixtures.js';
import { createTestApp, resetDatabase } from '../../testing/test-app.js';
import type { Product } from '../products/product.entity.js';
import { ProductsService } from '../products/products.service.js';
import type { Purchase } from '../purchases/purchase.entity.js';
import { PurchasesService } from '../purchases/purchases.service.js';
import { SalesService, type NewSale } from './sales.service.js';

describe('A Sale with several lines, split across Purchases', () => {
  let app: INestApplication;
  let sales: SalesService;
  let products: ProductsService;
  let bia: Account;
  let essencial: Product;
  let kaiak: Product;
  let old: Purchase; // 3 Essencial at 20.00
  let recent: Purchase; // 10 Essencial at 22.00
  let kaiakPurchase: Purchase; // 5 Kaiak at 30.00

  beforeAll(async () => {
    app = await createTestApp();
    sales = app.get(SalesService);
    products = app.get(ProductsService);
  });
  beforeEach(async () => {
    await resetDatabase(app);
    const admin = await seedAdmin(app);
    bia = await seedReseller(app, admin, 'bia@example.com');
    const { supplier, productType } = await seedCatalog(app, admin);
    const ids = { supplierId: supplier.id, productTypeId: productType.id };
    essencial = await products.createProduct(bia, { name: 'Essencial', ...ids });
    kaiak = await products.createProduct(bia, { name: 'Kaiak', ...ids });
    const purchases = app.get(PurchasesService);
    const bought = { purchasedOn: '2026-11-01', suggestedPrice: '39.90' };
    old = await purchases.recordPurchase(bia, essencial.id, { ...bought, quantity: 3, unitCost: '20.00' });
    recent = await purchases.recordPurchase(bia, essencial.id, { ...bought, quantity: 10, unitCost: '22.00', purchasedOn: '2026-12-01' });
    kaiakPurchase = await purchases.recordPurchase(bia, kaiak.id, { ...bought, quantity: 5, unitCost: '30.00' });
  });
  afterAll(() => app.close());

  const onHand = async () => ({
    essencial: (await products.getProduct(bia, essencial.id)).onHand,
    kaiak: (await products.getProduct(bia, kaiak.id)).onHand,
  });
  const sale = (lines: NewSale['lines']): NewSale => ({ soldOn: '2026-12-05', lines });

  it('records several Products, a line spanning two Purchases at one Sale Price', async () => {
    const recorded = await sales.recordSale(
      bia,
      sale([
        {
          productId: essencial.id,
          salePrice: '42.50',
          parts: [
            { purchaseId: old.id, quantity: 3 },
            { purchaseId: recent.id, quantity: 2 },
          ],
        },
        { productId: kaiak.id, salePrice: '59.90', parts: [{ purchaseId: kaiakPurchase.id, quantity: 1 }] },
      ]),
    );

    expect(recorded.lines.map((l) => [l.product.name, l.quantity, l.salePrice, l.parts.map((p) => [p.purchase.unitCost, p.quantity])])).toEqual([
      ['Essencial', 5, '42.50', [['20.00', 3], ['22.00', 2]]],
      ['Kaiak', 1, '59.90', [['30.00', 1]]],
    ]);
    // 5 × 42.50 + 1 × 59.90
    expect(recorded).toMatchObject({ itemCount: 6, total: '272.40' });
    expect(await onHand()).toEqual({ essencial: 8, kaiak: 4 });
  });

  it('records nothing when one part of one line doesn’t fit', async () => {
    await expect(
      sales.recordSale(
        bia,
        sale([
          { productId: kaiak.id, salePrice: '59.90', parts: [{ purchaseId: kaiakPurchase.id, quantity: 1 }] },
          {
            productId: essencial.id,
            salePrice: '42.50',
            parts: [
              { purchaseId: recent.id, quantity: 2 },
              { purchaseId: old.id, quantity: 4 },
            ],
          },
        ]),
      ),
    ).rejects.toThrow(new ConflictException('This Purchase has only 3 On Hand'));

    expect(await sales.listSales(bia)).toEqual([]);
    expect(await onHand()).toEqual({ essencial: 13, kaiak: 5 });
  });

  it('refuses the same Product twice in one Sale', async () => {
    await expect(
      sales.recordSale(
        bia,
        sale([
          { productId: essencial.id, salePrice: '40.00', parts: [{ purchaseId: old.id, quantity: 1 }] },
          { productId: essencial.id, salePrice: '40.00', parts: [{ purchaseId: recent.id, quantity: 1 }] },
        ]),
      ),
    ).rejects.toThrow(new BadRequestException('Each Product can appear only once in a Sale'));
  });

  it('refuses the same Purchase twice within a line', async () => {
    await expect(
      sales.recordSale(
        bia,
        sale([
          {
            productId: essencial.id,
            salePrice: '40.00',
            parts: [
              { purchaseId: old.id, quantity: 1 },
              { purchaseId: old.id, quantity: 1 },
            ],
          },
        ]),
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('runs alongside overlapping Sales without deadlock or overdraw', async () => {
    // Opposite part orders would deadlock without the fixed lock order.
    const forward = sale([
      { productId: essencial.id, salePrice: '40.00', parts: [{ purchaseId: old.id, quantity: 2 }, { purchaseId: recent.id, quantity: 5 }] },
    ]);
    const backward = sale([
      { productId: essencial.id, salePrice: '40.00', parts: [{ purchaseId: recent.id, quantity: 5 }, { purchaseId: old.id, quantity: 2 }] },
    ]);

    const results = await Promise.allSettled([sales.recordSale(bia, forward), sales.recordSale(bia, backward)]);

    // old holds 3: both can't take 2 from it.
    expect(results.map((r) => r.status).sort()).toEqual(['fulfilled', 'rejected']);
    expect(await onHand()).toEqual({ essencial: 6, kaiak: 5 });
  });
});
