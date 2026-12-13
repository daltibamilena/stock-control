import { NotFoundException } from '@nestjs/common';
import type { EntityManager } from 'typeorm';
import type { Money } from './money.js';

/**
 * On Hand is calculated, never stored. This is the one place that says how:
 * a Purchase's On Hand is its quantity minus what has left it in Stock Exits;
 * a Product's is the sum over its Purchases. `p` is the purchases row.
 */
const PURCHASE_ON_HAND_SQL = `p.quantity - COALESCE((SELECT SUM(e.quantity) FROM stock_exits e WHERE e.purchase_id = p.id), 0)`;

/** Total On Hand and held cost over the given Products, summed in the database (no float money). */
export async function stockTotals(em: EntityManager, productIds: string[]): Promise<{ onHand: number; heldCost: Money }> {
  const [row]: { on_hand: number; held_cost: string }[] = await em.query(
    `SELECT COALESCE(SUM(${PURCHASE_ON_HAND_SQL}), 0)::int AS on_hand,
            COALESCE(SUM((${PURCHASE_ON_HAND_SQL}) * p.unit_cost), 0)::numeric(14,2)::text AS held_cost
       FROM purchases p WHERE p.product_id = ANY($1)`,
    [productIds],
  );
  return { onHand: row.on_hand, heldCost: row.held_cost };
}

/** On Hand of each given Purchase, by id. */
export async function purchaseOnHand(em: EntityManager, purchaseIds: string[]): Promise<Map<string, number>> {
  if (purchaseIds.length === 0) return new Map();
  const rows: { id: string; on_hand: number }[] = await em.query(
    `SELECT p.id, (${PURCHASE_ON_HAND_SQL})::int AS on_hand FROM purchases p WHERE p.id = ANY($1)`,
    [purchaseIds],
  );
  return new Map(rows.map((r) => [r.id, r.on_hand]));
}

export interface ProductStock {
  onHand: number;
  /** Sum over Purchases of On Hand × Unit Cost: what the units still held cost. */
  heldCost: Money;
  /** From the Purchase with the latest date (latest recorded on ties); null with no Purchases. */
  suggestedPrice: Money | null;
}

/** On Hand and current Suggested Price of each given Product, by id. Products with no Purchases are absent. */
export async function productStock(em: EntityManager, productIds: string[]): Promise<Map<string, ProductStock>> {
  if (productIds.length === 0) return new Map();
  const rows: { product_id: string; on_hand: number; held_cost: string; suggested_price: string }[] = await em.query(
    `SELECT totals.product_id, totals.on_hand, totals.held_cost, latest.suggested_price
       FROM (SELECT p.product_id, SUM(${PURCHASE_ON_HAND_SQL})::int AS on_hand,
                    SUM((${PURCHASE_ON_HAND_SQL}) * p.unit_cost)::numeric(14,2)::text AS held_cost
               FROM purchases p WHERE p.product_id = ANY($1) GROUP BY p.product_id) totals
       JOIN (SELECT DISTINCT ON (product_id) product_id, suggested_price
               FROM purchases WHERE product_id = ANY($1)
              ORDER BY product_id, purchased_on DESC, created_at DESC) latest
         ON latest.product_id = totals.product_id`,
    [productIds],
  );
  return new Map(rows.map((r) => [r.product_id, { onHand: r.on_hand, heldCost: r.held_cost, suggestedPrice: r.suggested_price }]));
}

/**
 * Locks the Purchase for the rest of the transaction (`FOR UPDATE`), or
 * throws not found unless the owner has it. Every change to what a Purchase
 * holds goes through this lock.
 */
export async function lockOwnedPurchase(tx: EntityManager, resellerId: string, purchaseId: string): Promise<void> {
  const rows: unknown[] = await tx.query(
    `SELECT p.id FROM purchases p JOIN products pr ON pr.id = p.product_id
      WHERE p.id = $1 AND pr.reseller_id = $2
        FOR UPDATE OF p`,
    [purchaseId, resellerId],
  );
  if (rows.length === 0) throw new NotFoundException('Purchase not found');
}

/** Units that have left a Purchase in Stock Exits. */
export async function exitedFromPurchase(em: EntityManager, purchaseId: string): Promise<number> {
  const [row]: { exited: number }[] = await em.query(
    `SELECT COALESCE(SUM(quantity), 0)::int AS exited FROM stock_exits WHERE purchase_id = $1`,
    [purchaseId],
  );
  return row.exited;
}
