import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, type EntityManager } from 'typeorm';
import { inventoryOwner, type InventoryActor } from '../core/owner.js';
import { StockExitEntity, type ExitReason, type StockExit } from './stock-exit.entity.js';
import { lockAndCheckStock, lockOwnedPurchase, requireOnHand } from '../core/stock.js';

export interface NewStockExit {
  purchaseId: string;
  quantity: number;
  /** `YYYY-MM-DD`. */
  exitedOn: string;
  reason: ExitReason;
}

/** One outgoing quantity spread over several Purchases: one Stock Exit per part. */
export interface SplitStockExit {
  exitedOn: string;
  reason: ExitReason;
  parts: { purchaseId: string; quantity: number }[];
}

/** What can change on a Stock Exit. The Purchase it came from can't. */
export type StockExitChanges = Partial<Pick<NewStockExit, 'quantity' | 'exitedOn' | 'reason'>>;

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
  async recordStockExit(actor: InventoryActor, input: NewStockExit): Promise<StockExit> {
    const { purchaseId, quantity, exitedOn, reason } = input;
    const [exit] = await this.recordSplitStockExit(actor, { exitedOn, reason, parts: [{ purchaseId, quantity }] });
    return exit;
  }

  /**
   * Records one Stock Exit per part, all or none: if any part doesn't fit its
   * Purchase's On Hand (or isn't the owner's), nothing is recorded. Each part
   * follows the same rules as a single Stock Exit.
   */
  async recordSplitStockExit(actor: InventoryActor, input: SplitStockExit): Promise<StockExit[]> {
    const resellerId = await inventoryOwner(this.db.manager, actor);
    refuseSold(input.reason);
    return this.db.transaction(async (tx) => {
      await lockAndCheckStock(tx, resellerId, input.parts);
      const repo = tx.getRepository(StockExitEntity);
      const saved = await repo.save(
        input.parts.map((part) => repo.create({ ...part, exitedOn: input.exitedOn, reason: input.reason })),
      );
      const byId = new Map((await this.load(tx, { resellerId, ids: saved.map((e) => e.id) })).map((e) => [e.id, e]));
      // In the order the parts were given.
      return saved.map((e) => byId.get(e.id)!);
    });
  }

  /**
   * Corrects a Stock Exit. A new quantity can't exceed what its Purchase has
   * On Hand plus what this exit already took, checked under the Purchase lock.
   */
  async updateStockExit(actor: InventoryActor, id: string, changes: StockExitChanges): Promise<StockExit> {
    const resellerId = await inventoryOwner(this.db.manager, actor);
    return this.db.transaction(async (tx) => {
      const current = await this.lockOwnedExit(tx, resellerId, id);
      if (changes.reason !== undefined) refuseSold(changes.reason);
      if (changes.quantity !== undefined && changes.quantity > current.quantity) {
        await requireOnHand(tx, current.purchaseId, changes.quantity - current.quantity);
      }
      await tx.getRepository(StockExitEntity).update({ id }, changes);
      const [exit] = await this.load(tx, { resellerId, ids: [id] });
      return exit;
    });
  }

  /** Deletes a Stock Exit; its units are back On Hand on its Purchase. */
  async deleteStockExit(actor: InventoryActor, id: string): Promise<void> {
    const resellerId = await inventoryOwner(this.db.manager, actor);
    await this.db.transaction(async (tx) => {
      await this.lockOwnedExit(tx, resellerId, id);
      await tx.getRepository(StockExitEntity).delete({ id });
    });
  }

  /** The owner's Stock Exit, read after locking its Purchase; otherwise not found. */
  private async lockOwnedExit(tx: EntityManager, resellerId: string, id: string): Promise<StockExitEntity> {
    const repo = tx.getRepository(StockExitEntity);
    const found = await repo.findOneBy({ id });
    if (!found) throw new NotFoundException('Stock Exit not found');
    // Throws not found for another Reseller's Purchase, so their exits stay hidden.
    await lockOwnedPurchase(tx, resellerId, found.purchaseId).catch((err: unknown) => {
      throw err instanceof NotFoundException ? new NotFoundException('Stock Exit not found') : err;
    });
    // Re-read under the lock: another request may have changed or deleted it meanwhile.
    const current = await repo.findOneBy({ id });
    if (!current) throw new NotFoundException('Stock Exit not found');
    if (current.saleLineId !== null) {
      throw new ConflictException('This Stock Exit is part of a Sale; change it through the Sale');
    }
    return current;
  }

  /** The owner's Stock Exits, newest first, optionally filtered. */
  async listStockExits(actor: InventoryActor, filter: StockExitFilter = {}): Promise<StockExit[]> {
    return this.load(this.db.manager, { resellerId: await inventoryOwner(this.db.manager, actor), ...filter });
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
      .leftJoinAndSelect('exit.saleLine', 'saleLine')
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
      sale: r.saleLine ? { id: r.saleLine.saleId } : null,
    }));
  }
}

/** Sold is set only by a Sale (ADR 0002). */
function refuseSold(reason: ExitReason): void {
  if (reason === 'sold') throw new BadRequestException('Record a Sale to record selling');
}
