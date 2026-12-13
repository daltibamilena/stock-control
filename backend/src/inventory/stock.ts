import type { EntityManager } from 'typeorm';
import type { Money } from './money.js';

/**
 * On Hand is calculated, never stored. This is the one place that says how:
 * a Purchase's On Hand is its quantity minus what has left it in Stock Exits;
 * a Product's is the sum over its Purchases. `p` is the purchases row.
 */
const PURCHASE_ON_HAND_SQL = `p.quantity - COALESCE((SELECT SUM(e.quantity) FROM stock_exits e WHERE e.purchase_id = p.id), 0)`;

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
  /** From the Purchase with the latest date (latest recorded on ties); null with no Purchases. */
  suggestedPrice: Money | null;
}

/** On Hand and current Suggested Price of each given Product, by id. Products with no Purchases are absent. */
export async function productStock(em: EntityManager, productIds: string[]): Promise<Map<string, ProductStock>> {
  if (productIds.length === 0) return new Map();
  const rows: { product_id: string; on_hand: number; suggested_price: string }[] = await em.query(
    `SELECT totals.product_id, totals.on_hand, latest.suggested_price
       FROM (SELECT p.product_id, SUM(${PURCHASE_ON_HAND_SQL})::int AS on_hand
               FROM purchases p WHERE p.product_id = ANY($1) GROUP BY p.product_id) totals
       JOIN (SELECT DISTINCT ON (product_id) product_id, suggested_price
               FROM purchases WHERE product_id = ANY($1)
              ORDER BY product_id, purchased_on DESC, created_at DESC) latest
         ON latest.product_id = totals.product_id`,
    [productIds],
  );
  return new Map(rows.map((r) => [r.product_id, { onHand: r.on_hand, suggestedPrice: r.suggested_price }]));
}
