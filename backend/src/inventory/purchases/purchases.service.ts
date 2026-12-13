import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, type EntityManager } from 'typeorm';
import type { Money } from '../core/money.js';
import { inventoryOwner, type InventoryActor } from '../core/owner.js';
import { ProductEntity } from '../products/product.entity.js';
import { PurchaseEntity, type Purchase } from './purchase.entity.js';
import { exitedFromPurchase, lockOwnedPurchase, purchaseOnHand } from '../core/stock.js';

export type PurchaseChanges = Partial<NewPurchase>;

export interface NewPurchase {
  quantity: number;
  /** `YYYY-MM-DD`. */
  purchasedOn: string;
  unitCost: Money;
  suggestedPrice: Money;
}

@Injectable()
export class PurchasesService {
  constructor(@InjectDataSource() private readonly db: DataSource) {}

  async recordPurchase(actor: InventoryActor, productId: string, input: NewPurchase): Promise<Purchase> {
    const resellerId = await inventoryOwner(this.db.manager, actor);
    return this.db.transaction(async (tx) => {
      const product = await requireOwnedProduct(tx, resellerId, productId, { lock: true });
      if (product.disabledAt !== null) {
        throw new ConflictException('This Product is Disabled, so it takes no new Purchases');
      }
      const repo = tx.getRepository(PurchaseEntity);
      const { id } = await repo.save(repo.create({ productId, ...input }));
      const [purchase] = await this.load(tx, { ids: [id] });
      return purchase;
    });
  }

  /**
   * Corrects a Purchase. Date, Unit Cost and Suggested Price can always
   * change; the quantity can't go below what has already left in Stock Exits,
   * so On Hand never goes negative. The current Suggested Price follows,
   * since it is calculated from the Purchases.
   */
  async updatePurchase(actor: InventoryActor, id: string, changes: PurchaseChanges): Promise<Purchase> {
    const resellerId = await inventoryOwner(this.db.manager, actor);
    return this.db.transaction(async (tx) => {
      await lockOwnedPurchase(tx, resellerId, id);
      if (changes.quantity !== undefined) {
        const exited = await exitedFromPurchase(tx, id);
        if (changes.quantity < exited) {
          throw new ConflictException(`${exited} units have already left this Purchase, so it can't hold fewer`);
        }
      }
      await tx.getRepository(PurchaseEntity).update({ id }, changes);
      const [purchase] = await this.load(tx, { ids: [id] });
      return purchase;
    });
  }

  /** Deletes a Purchase recorded by mistake. One that Stock Exits came from is refused. */
  async deletePurchase(actor: InventoryActor, id: string): Promise<void> {
    const resellerId = await inventoryOwner(this.db.manager, actor);
    await this.db.transaction(async (tx) => {
      await lockOwnedPurchase(tx, resellerId, id);
      if ((await exitedFromPurchase(tx, id)) > 0) {
        throw new ConflictException('Stock has already left this Purchase, so it can’t be deleted');
      }
      await tx.getRepository(PurchaseEntity).delete({ id });
    });
  }

  /** The owner's Purchases across Products, newest first. */
  async listPurchases(actor: InventoryActor): Promise<Purchase[]> {
    return this.load(this.db.manager, { resellerId: await inventoryOwner(this.db.manager, actor) });
  }

  /** One Product's Purchases, newest first. Another Reseller's Product is not found. */
  async listProductPurchases(actor: InventoryActor, productId: string): Promise<Purchase[]> {
    const resellerId = await inventoryOwner(this.db.manager, actor);
    await requireOwnedProduct(this.db.manager, resellerId, productId);
    return this.load(this.db.manager, { resellerId, productId });
  }

  private async load(
    em: EntityManager,
    filter: { ids?: string[]; resellerId?: string; productId?: string },
  ): Promise<Purchase[]> {
    const query = em
      .getRepository(PurchaseEntity)
      .createQueryBuilder('purchase')
      .innerJoinAndSelect('purchase.product', 'product')
      .orderBy('purchase.purchased_on', 'DESC')
      .addOrderBy('purchase.created_at', 'DESC');
    if (filter.ids) query.andWhere('purchase.id IN (:...ids)', { ids: filter.ids });
    if (filter.resellerId) query.andWhere('product.reseller_id = :resellerId', { resellerId: filter.resellerId });
    if (filter.productId) query.andWhere('purchase.product_id = :productId', { productId: filter.productId });
    const rows = await query.getMany();
    const onHand = await purchaseOnHand(em, rows.map((r) => r.id));
    return rows.map((r) => ({
      id: r.id,
      product: { id: r.product.id, name: r.product.name },
      quantity: r.quantity,
      purchasedOn: r.purchasedOn,
      unitCost: r.unitCost,
      suggestedPrice: r.suggestedPrice,
      onHand: onHand.get(r.id) ?? 0,
    }));
  }
}

/**
 * Not found unless the owner has this Product. With `lock` (inside a
 * transaction), it can't change, e.g. be Disabled, until the transaction ends.
 */
async function requireOwnedProduct(
  em: EntityManager,
  resellerId: string,
  productId: string,
  { lock = false } = {},
): Promise<ProductEntity> {
  const product = await em.getRepository(ProductEntity).findOne({
    where: { id: productId, resellerId },
    lock: lock ? { mode: 'pessimistic_read' } : undefined,
  });
  if (!product) throw new NotFoundException('Product not found');
  return product;
}
