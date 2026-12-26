import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, type EntityManager } from 'typeorm';
import type { Money } from '../core/money.js';
import { inventoryOwner, type InventoryActor } from '../core/owner.js';
import { lockAndCheckStock, type StockPart } from '../core/stock.js';
import { CustomerEntity } from '../customers/customer.entity.js';
import { StockExitEntity } from '../stock-exits/stock-exit.entity.js';
import { SaleEntity, SaleLineEntity, type Sale, type SaleLine } from './sale.entity.js';

export interface NewSaleLine {
  productId: string;
  /** Per unit, greater than zero. */
  salePrice: Money;
  /** The Purchases its units come from (ADR 0001). */
  parts: StockPart[];
}

export interface NewSale {
  /** `YYYY-MM-DD`. */
  soldOn: string;
  /** One of the owner's active Customers, if any. */
  customerId?: string | null;
  lines: NewSaleLine[];
}

export interface SaleFilter {
  customerId?: string;
}

@Injectable()
export class SalesService {
  constructor(@InjectDataSource() private readonly db: DataSource) {}

  /**
   * Records a Sale and, for each line, one Stock Exit per Purchase it takes
   * from, all in one transaction: if any part doesn't fit, nothing is saved.
   */
  async recordSale(actor: InventoryActor, input: NewSale): Promise<Sale> {
    const resellerId = await inventoryOwner(this.db.manager, actor);
    refuseDuplicateProducts(input);
    return this.db.transaction(async (tx) => {
      if (input.customerId) await requireActiveCustomer(tx, resellerId, input.customerId);
      const sale = await tx.getRepository(SaleEntity).save({ resellerId, soldOn: input.soldOn, customerId: input.customerId ?? null });
      await writeLines(tx, resellerId, sale.id, input);
      const [recorded] = await loadSales(tx, resellerId, [sale.id]);
      return recorded;
    });
  }

  /**
   * Replaces a Sale as a whole: date, Customer, and lines with their parts.
   * The old Stock Exits go first, so units they held count as On Hand when
   * the new parts are checked under the Purchase lock. All or nothing.
   */
  async updateSale(actor: InventoryActor, id: string, input: NewSale): Promise<Sale> {
    const resellerId = await inventoryOwner(this.db.manager, actor);
    refuseDuplicateProducts(input);
    return this.db.transaction(async (tx) => {
      const sale = await lockOwnedSale(tx, resellerId, id);
      const customerId = input.customerId ?? null;
      // A Customer Disabled since the Sale can stay on it; only a newly chosen one must be active.
      if (customerId && customerId !== sale.customerId) await requireActiveCustomer(tx, resellerId, customerId);
      await removeLines(tx, id);
      await tx.getRepository(SaleEntity).update(id, { soldOn: input.soldOn, customerId });
      await writeLines(tx, resellerId, id, input);
      const [updated] = await loadSales(tx, resellerId, [id]);
      return updated;
    });
  }

  /** Deletes a Sale with its lines and Stock Exits; their units are back On Hand. */
  async deleteSale(actor: InventoryActor, id: string): Promise<void> {
    const resellerId = await inventoryOwner(this.db.manager, actor);
    await this.db.transaction(async (tx) => {
      await lockOwnedSale(tx, resellerId, id);
      await removeLines(tx, id);
      await tx.getRepository(SaleEntity).delete(id);
    });
  }

  /** The owner's Sales, newest first, optionally only one Customer's. */
  async listSales(actor: InventoryActor, filter: SaleFilter = {}): Promise<Sale[]> {
    return loadSales(this.db.manager, await inventoryOwner(this.db.manager, actor), undefined, filter.customerId);
  }

  async getSale(actor: InventoryActor, id: string): Promise<Sale> {
    const [sale] = await loadSales(this.db.manager, await inventoryOwner(this.db.manager, actor), [id]);
    if (!sale) throw new NotFoundException('Sale not found');
    return sale;
  }
}

function refuseDuplicateProducts(input: NewSale): void {
  const productIds = input.lines.map((l) => l.productId);
  if (new Set(productIds).size !== productIds.length) {
    throw new BadRequestException('Each Product can appear only once in a Sale');
  }
}

/** Locks the Sale row so two edits of one Sale run one after the other; another Reseller's is not found. */
async function lockOwnedSale(tx: EntityManager, resellerId: string, id: string): Promise<SaleEntity> {
  const sale = await tx.getRepository(SaleEntity).findOne({ where: { id, resellerId }, lock: { mode: 'pessimistic_write' } });
  if (!sale) throw new NotFoundException('Sale not found');
  return sale;
}

async function removeLines(tx: EntityManager, saleId: string): Promise<void> {
  await tx.query(
    `DELETE FROM stock_exits WHERE sale_line_id IN (SELECT id FROM sale_lines WHERE sale_id = $1)`,
    [saleId],
  );
  await tx.getRepository(SaleLineEntity).delete({ saleId });
}

/** Checks the parts under the Purchase lock, then writes each line and its Stock Exits. */
async function writeLines(tx: EntityManager, resellerId: string, saleId: string, input: NewSale): Promise<void> {
  const productOf = await lockAndCheckStock(tx, resellerId, input.lines.flatMap((l) => l.parts));
  for (const line of input.lines) {
    if (line.parts.some((part) => productOf.get(part.purchaseId) !== line.productId)) {
      throw new BadRequestException('A Sale Line can only take from Purchases of its own Product');
    }
  }
  for (const line of input.lines) {
    const saved = await tx.getRepository(SaleLineEntity).save({ saleId, productId: line.productId, salePrice: line.salePrice });
    await tx.getRepository(StockExitEntity).save(
      line.parts.map((part) => ({
        purchaseId: part.purchaseId,
        quantity: part.quantity,
        exitedOn: input.soldOn,
        reason: 'sold' as const,
        saleLineId: saved.id,
      })),
    );
  }
}

/** The Customer must be the owner's and not Disabled; another Reseller's is not found. */
async function requireActiveCustomer(tx: EntityManager, resellerId: string, customerId: string): Promise<void> {
  // Locked so a Disable can't slip in while the Sale is recorded.
  const customer = await tx
    .getRepository(CustomerEntity)
    .findOne({ where: { id: customerId, resellerId }, lock: { mode: 'pessimistic_read' } });
  if (!customer) throw new NotFoundException('Customer not found');
  if (customer.disabledAt !== null) throw new ConflictException('This Customer is Disabled');
}

interface Row {
  sale_id: string;
  sold_on: string;
  customer_id: string | null;
  customer_name: string | null;
  line_id: string;
  product_id: string;
  product_name: string;
  supplier_name: string;
  product_type_name: string;
  sale_price: string | null;
  exit_id: string;
  quantity: number;
  purchase_id: string;
  purchased_on: string;
  unit_cost: string;
}

/** The owner's Sales (all, or the given ids) with their lines and parts. Totals are exact decimals from SQL. */
async function loadSales(em: EntityManager, resellerId: string, ids?: string[], customerId?: string): Promise<Sale[]> {
  // An empty ids list means "no filter" in SQL below, so a null array stands for "all".
  const params = [resellerId, ids ?? null, customerId ?? null];
  const where =
    's.reseller_id = $1 AND ($2::uuid[] IS NULL OR s.id = ANY($2::uuid[])) AND ($3::uuid IS NULL OR s.customer_id = $3::uuid)';
  const rows: Row[] = await em.query(
    `SELECT s.id AS sale_id, to_char(s.sold_on, 'YYYY-MM-DD') AS sold_on, c.id AS customer_id, c.name AS customer_name,
            l.id AS line_id, pr.id AS product_id, pr.name AS product_name, su.name AS supplier_name, pt.name AS product_type_name, l.sale_price::text AS sale_price,
            e.id AS exit_id, e.quantity, p.id AS purchase_id, to_char(p.purchased_on, 'YYYY-MM-DD') AS purchased_on,
            p.unit_cost::text AS unit_cost
       FROM sales s
       LEFT JOIN customers c ON c.id = s.customer_id
       JOIN sale_lines l ON l.sale_id = s.id
       JOIN products pr ON pr.id = l.product_id
       JOIN suppliers su ON su.id = pr.supplier_id
       JOIN product_types pt ON pt.id = pr.product_type_id
       JOIN stock_exits e ON e.sale_line_id = l.id
       JOIN purchases p ON p.id = e.purchase_id
      WHERE ${where}
      ORDER BY s.sold_on DESC, s.created_at DESC, pr.name, p.purchased_on, e.created_at`,
    params,
  );
  const totals: { sale_id: string; total: string | null; item_count: number }[] = await em.query(
    `SELECT s.id AS sale_id,
            CASE WHEN bool_or(l.sale_price IS NULL) THEN NULL
                 ELSE SUM(e.quantity * l.sale_price)::numeric(14,2)::text END AS total,
            SUM(e.quantity)::int AS item_count
       FROM sales s JOIN sale_lines l ON l.sale_id = s.id JOIN stock_exits e ON e.sale_line_id = l.id
      WHERE ${where} GROUP BY s.id`,
    params,
  );
  const totalOf = new Map(totals.map((t) => [t.sale_id, t]));
  const sales = new Map<string, Sale>();
  const lines = new Map<string, SaleLine>();
  for (const r of rows) {
    let sale = sales.get(r.sale_id);
    if (!sale) {
      const t = totalOf.get(r.sale_id)!;
      const customer = r.customer_id ? { id: r.customer_id, name: r.customer_name! } : null;
      sale = { id: r.sale_id, soldOn: r.sold_on, customer, lines: [], itemCount: t.item_count, total: t.total };
      sales.set(r.sale_id, sale);
    }
    let line = lines.get(r.line_id);
    if (!line) {
      line = { id: r.line_id, product: { id: r.product_id, name: r.product_name, supplier: r.supplier_name, productType: r.product_type_name }, salePrice: r.sale_price, quantity: 0, parts: [] };
      lines.set(r.line_id, line);
      sale.lines.push(line);
    }
    line.quantity += r.quantity;
    line.parts.push({
      stockExitId: r.exit_id,
      purchase: { id: r.purchase_id, purchasedOn: r.purchased_on, unitCost: r.unit_cost },
      quantity: r.quantity,
    });
  }
  return [...sales.values()];
}
