import { BadRequestException, ConflictException, ForbiddenException, NotFoundException, type INestApplication } from '@nestjs/common';
import type { Account } from '../../accounts/account.entity.js';
import { seedAdmin, seedCatalog, seedReseller } from '../../testing/fixtures.js';
import { createTestApp, resetDatabase } from '../../testing/test-app.js';
import type { Product } from '../products/product.entity.js';
import { ProductsService } from '../products/products.service.js';
import type { Purchase } from '../purchases/purchase.entity.js';
import { PurchasesService } from '../purchases/purchases.service.js';
import { StockExitsService } from '../stock-exits/stock-exits.service.js';
import { SalesService } from './sales.service.js';

describe('Recording a Sale', () => {
  let app: INestApplication;
  let sales: SalesService;
  let exits: StockExitsService;
  let purchases: PurchasesService;
  let products: ProductsService;
  let admin: Account;
  let bia: Account;
  let carla: Account;
  let essencial: Product;
  let kaiak: Product;
  let purchase: Purchase; // 10 Essencial at 20.00

  beforeAll(async () => {
    app = await createTestApp();
    sales = app.get(SalesService);
    exits = app.get(StockExitsService);
    purchases = app.get(PurchasesService);
    products = app.get(ProductsService);
  });
  beforeEach(async () => {
    await resetDatabase(app);
    admin = await seedAdmin(app);
    bia = await seedReseller(app, admin, 'bia@example.com');
    carla = await seedReseller(app, admin, 'carla@example.com');
    const { supplier, productType } = await seedCatalog(app, admin);
    const ids = { supplierId: supplier.id, productTypeId: productType.id };
    essencial = await products.createProduct(bia, { name: 'Essencial', ...ids });
    kaiak = await products.createProduct(bia, { name: 'Kaiak', ...ids });
    purchase = await purchases.recordPurchase(bia, essencial.id, {
      quantity: 10,
      purchasedOn: '2026-11-01',
      unitCost: '20.00',
      suggestedPrice: '39.90',
    });
  });
  afterAll(() => app.close());

  const oneLine = (quantity: number, salePrice = '45.00', purchaseId = purchase.id, productId = essencial.id) => ({
    soldOn: '2026-12-05',
    lines: [{ productId, salePrice, parts: [{ purchaseId, quantity }] }],
  });
  const onHand = async () => (await products.getProduct(bia, essencial.id)).onHand;

  it('records the Sale, its line and a Stock Exit marked sold that belongs to it', async () => {
    const sale = await sales.recordSale(bia, oneLine(3));

    expect(sale).toEqual({
      id: expect.any(String),
      soldOn: '2026-12-05',
      customer: null,
      itemCount: 3,
      total: '135.00',
      lines: [
        {
          id: expect.any(String),
          product: { id: essencial.id, name: 'Essencial', supplier: 'Natura', productType: 'Perfume' },
          salePrice: '45.00',
          quantity: 3,
          parts: [
            {
              stockExitId: expect.any(String),
              purchase: { id: purchase.id, purchasedOn: '2026-11-01', unitCost: '20.00' },
              quantity: 3,
            },
          ],
        },
      ],
    });
    expect(await onHand()).toBe(7);
    expect(await exits.listStockExits(bia)).toEqual([
      expect.objectContaining({ quantity: 3, exitedOn: '2026-12-05', reason: 'sold', sale: { id: sale.id } }),
    ]);
  });

  it('allows a Sale Price below the Unit Cost: selling at a loss is the Reseller’s choice', async () => {
    const sale = await sales.recordSale(bia, oneLine(1, '15.00'));
    expect(sale.total).toBe('15.00');
  });

  it('refuses more than the Purchase has On Hand, recording nothing', async () => {
    await expect(sales.recordSale(bia, oneLine(11))).rejects.toThrow(new ConflictException('This Purchase has only 10 On Hand'));

    expect(await sales.listSales(bia)).toEqual([]);
    expect(await onHand()).toBe(10);
  });

  it('refuses a Purchase of another Product', async () => {
    await expect(sales.recordSale(bia, oneLine(1, '45.00', purchase.id, kaiak.id))).rejects.toBeInstanceOf(
      BadRequestException,
    );
    expect(await onHand()).toBe(10);
  });

  it('lists Sales newest first and opens one', async () => {
    const first = await sales.recordSale(bia, { ...oneLine(1), soldOn: '2026-12-01' });
    const second = await sales.recordSale(bia, oneLine(2));

    expect((await sales.listSales(bia)).map((s) => s.id)).toEqual([second.id, first.id]);
    expect(await sales.getSale(bia, first.id)).toEqual(first);
  });

  describe('its Stock Exit', () => {
    it('can’t be edited or deleted on its own: it changes through the Sale', async () => {
      const sale = await sales.recordSale(bia, oneLine(3));
      const exitId = sale.lines[0].parts[0].stockExitId;

      await expect(exits.updateStockExit(bia, exitId, { quantity: 1 })).rejects.toBeInstanceOf(ConflictException);
      await expect(exits.deleteStockExit(bia, exitId)).rejects.toBeInstanceOf(ConflictException);
      expect(await onHand()).toBe(7);
    });

    it('keeps the Purchase from being deleted', async () => {
      await sales.recordSale(bia, oneLine(1));
      await expect(purchases.deletePurchase(bia, purchase.id)).rejects.toBeInstanceOf(ConflictException);
    });
  });

  describe('a standalone Stock Exit', () => {
    it('can’t be recorded as sold: selling is recorded as a Sale', async () => {
      await expect(
        exits.recordStockExit(bia, { purchaseId: purchase.id, quantity: 1, exitedOn: '2026-12-01', reason: 'sold' }),
      ).rejects.toThrow(new BadRequestException('Record a Sale to record selling'));
    });

    it('can’t be changed to sold', async () => {
      const exit = await exits.recordStockExit(bia, {
        purchaseId: purchase.id,
        quantity: 1,
        exitedOn: '2026-12-01',
        reason: 'damaged_or_lost',
      });
      await expect(exits.updateStockExit(bia, exit.id, { reason: 'sold' })).rejects.toBeInstanceOf(BadRequestException);
    });
  });

  it('can’t race a Stock Exit into overdrawing the Purchase', async () => {
    const results = await Promise.allSettled([
      sales.recordSale(bia, oneLine(6)),
      exits.recordStockExit(bia, { purchaseId: purchase.id, quantity: 6, exitedOn: '2026-12-01', reason: 'damaged_or_lost' }),
    ]);

    expect(results.map((r) => r.status).sort()).toEqual(['fulfilled', 'rejected']);
    expect(await onHand()).toBe(4);
  });

  describe('privacy', () => {
    it('another Reseller can’t sell from the Purchase or see the Sale', async () => {
      const sale = await sales.recordSale(bia, oneLine(1));

      await expect(sales.recordSale(carla, oneLine(1))).rejects.toBeInstanceOf(NotFoundException);
      expect(await sales.listSales(carla)).toEqual([]);
      await expect(sales.getSale(carla, sale.id)).rejects.toBeInstanceOf(NotFoundException);
    });

    it('an Admin acting for the Reseller records a Sale that belongs to the Reseller', async () => {
      const sale = await sales.recordSale({ ...admin, actingForId: bia.id }, oneLine(2));

      expect(await sales.listSales(bia)).toEqual([sale]);
      await expect(sales.recordSale(admin, oneLine(1))).rejects.toBeInstanceOf(ForbiddenException);
    });
  });
});
