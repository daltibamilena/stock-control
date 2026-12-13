import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, type EntityManager } from 'typeorm';
import type { Account } from '../accounts/account.entity.js';
import { inventoryOwner } from './owner.js';
import { StockExitEntity, type ExitReason, type StockExit } from './stock-exit.entity.js';
import { purchaseOnHand } from './stock.js';

export interface NewStockExit {
  purchaseId: string;
  quantity: number;
  /** `YYYY-MM-DD`. */
  exitedOn: string;
  reason: ExitReason;
}

export interface StockExitFilter {
  productId?: string;
  reason?: ExitReason;
  /** Inclusive, `YYYY-MM-DD`. */
  from?: string;
  to?: string;
}

@Injectable()
export class StockExitsService {
  constructor(@InjectDataSource() private readonly db: DataSource) {}

  /**
   * Takes `quantity` out of the chosen Purchase (ADR 0001). Refused when the
   * Purchase hasn't that many On Hand. The Purchase is locked first, so
   * concurrent exits from it are checked one after another and can't overdraw it.
   */
  async recordStockExit(actor: Account, input: NewStockExit): Promise<StockExit> {
    const resellerId = inventoryOwner(actor);
    return this.db.transaction(async (tx) => {
      await lockOwnedPurchase(tx, resellerId, input.purchaseId);
      await requireOnHand(tx, input.purchaseId, input.quantity);
      const repo = tx.getRepository(StockExitEntity);
      const { id } = await repo.save(repo.create(input));
      const [exit] = await this.load(tx, { resellerId, ids: [id] });
      return exit;
    });
  }

  /** The owner's Stock Exits, newest first, optionally filtered. */
  async listStockExits(actor: Account, filter: StockExitFilter = {}): Promise<StockExit[]> {
    return this.load(this.db.manager, { resellerId: inventoryOwner(actor), ...filter });
  }

  private async load(
    em: EntityManager,
    filter: StockExitFilter & { resellerId: string; ids?: string[] },
  ): Promise<StockExit[]> {
    const query = em
      .getRepository(StockExitEntity)
      .createQueryBuilder('exit')
      .innerJoinAndSelect('exit.purchase', 'purchase')
      .innerJoinAndSelect('purchase.product', 'product')
      .where('product.reseller_id = :resellerId', { resellerId: filter.resellerId })
      .orderBy('exit.exited_on', 'DESC')
      .addOrderBy('exit.created_at', 'DESC');
    if (filter.ids) query.andWhere('exit.id IN (:...ids)', { ids: filter.ids });
    if (filter.productId) query.andWhere('product.id = :productId', { productId: filter.productId });
    if (filter.reason) query.andWhere('exit.reason = :reason', { reason: filter.reason });
    if (filter.from) query.andWhere('exit.exited_on >= :from', { from: filter.from });
    if (filter.to) query.andWhere('exit.exited_on <= :to', { to: filter.to });
    const rows = await query.getMany();
    return rows.map((r) => ({
      id: r.id,
      product: { id: r.purchase.product.id, name: r.purchase.product.name },
      purchase: { id: r.purchase.id, purchasedOn: r.purchase.purchasedOn, unitCost: r.purchase.unitCost },
      quantity: r.quantity,
      exitedOn: r.exitedOn,
      reason: r.reason,
    }));
  }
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

/** Refuses taking more than the (locked) Purchase has On Hand. */
async function requireOnHand(tx: EntityManager, purchaseId: string, quantity: number): Promise<void> {
  const onHand = (await purchaseOnHand(tx, [purchaseId])).get(purchaseId) ?? 0;
  if (quantity > onHand) {
    throw new ConflictException(
      onHand === 0 ? 'This Purchase has nothing On Hand' : `This Purchase has only ${onHand} On Hand`,
    );
  }
}
