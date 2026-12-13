import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { Brackets, DataSource, type EntityManager } from 'typeorm';
import type { Money } from '../core/money.js';
import { FOREIGN_KEY_VIOLATION, isPostgresError } from '../../database/postgres-errors.js';
import { ProductTypeEntity } from '../../catalog/product-type.entity.js';
import { SupplierEntity } from '../../catalog/supplier.entity.js';
import { inventoryOwner, type InventoryActor } from '../core/owner.js';
import { ProductEntity, toProduct, type Product } from './product.entity.js';
import { productStock, stockTotals } from '../core/stock.js';

export interface NewProduct {
  name: string;
  productCode?: string | null;
  supplierId: string;
  productTypeId: string;
}

/** What can change on a Product. The Supplier can't. */
export interface ProductChanges {
  name?: string;
  productCode?: string | null;
  productTypeId?: string;
}

const RELATIONS = { supplier: true, productType: true } as const;

export interface ProductFilter {
  search?: string;
  supplierId?: string;
  productTypeId?: string;
  includeDisabled?: boolean;
}

export interface StockOverview {
  products: Product[];
  totals: { onHand: number; heldCost: Money };
}

@Injectable()
export class ProductsService {
  constructor(@InjectDataSource() private readonly db: DataSource) {}

  async createProduct(actor: InventoryActor, input: NewProduct): Promise<Product> {
    const resellerId = await inventoryOwner(this.db.manager, actor);
    return this.db.transaction(async (tx) => {
      // Lock the picked entries so they can't be Disabled while this Product is created.
      await requireActive(tx, SupplierEntity, input.supplierId, 'Supplier');
      await requireActive(tx, ProductTypeEntity, input.productTypeId, 'Product Type');
      const repo = tx.getRepository(ProductEntity);
      const { id } = await repo.save(
        repo.create({
          resellerId,
          name: input.name.trim(),
          productCode: normalizeCode(input.productCode),
          supplierId: input.supplierId,
          productTypeId: input.productTypeId,
          disabledAt: null,
        }),
      );
      return withStock(tx, await repo.findOneOrFail({ where: { id }, relations: RELATIONS }));
    });
  }

  /**
   * The owner's Products, by name, narrowed by the filter. Disabled ones only
   * when asked for. `search` matches the name or Product Code, ignoring case.
   */
  async listProducts(actor: InventoryActor, filter: ProductFilter = {}): Promise<Product[]> {
    const resellerId = await inventoryOwner(this.db.manager, actor);
    const query = this.db
      .getRepository(ProductEntity)
      .createQueryBuilder('product')
      .leftJoinAndSelect('product.supplier', 'supplier')
      .leftJoinAndSelect('product.productType', 'productType')
      .where('product.resellerId = :resellerId', { resellerId })
      .orderBy('product.name', 'ASC')
      .addOrderBy('product.createdAt', 'ASC');
    if (!filter.includeDisabled) query.andWhere('product.disabledAt IS NULL');
    if (filter.supplierId) query.andWhere('product.supplierId = :supplierId', { supplierId: filter.supplierId });
    if (filter.productTypeId) query.andWhere('product.productTypeId = :productTypeId', { productTypeId: filter.productTypeId });
    const search = filter.search?.trim();
    if (search) {
      const pattern = `%${search.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
      query.andWhere(
        new Brackets((q) =>
          q.where('product.name ILIKE :pattern', { pattern }).orWhere('product.productCode ILIKE :pattern', { pattern }),
        ),
      );
    }
    const rows = await query.getMany();
    const stock = await productStock(this.db.manager, rows.map((r) => r.id));
    return rows.map((r) => toProduct(r, stock.get(r.id)));
  }

  /** The filtered Products plus their totals: On Hand and what the units held cost. */
  async stockOverview(actor: InventoryActor, filter: ProductFilter = {}): Promise<StockOverview> {
    const products = await this.listProducts(actor, filter);
    const totals = await stockTotals(this.db.manager, products.map((p) => p.id));
    return { products, totals };
  }

  async getProduct(actor: InventoryActor, id: string): Promise<Product> {
    return withStock(this.db.manager, await this.findOwned(this.db.manager, await inventoryOwner(this.db.manager, actor), id));
  }

  async updateProduct(actor: InventoryActor, id: string, changes: ProductChanges): Promise<Product> {
    const resellerId = await inventoryOwner(this.db.manager, actor);
    return this.db.transaction(async (tx) => {
      const row = await this.findOwned(tx, resellerId, id);
      if (changes.productTypeId !== undefined && changes.productTypeId !== row.productTypeId) {
        await requireActive(tx, ProductTypeEntity, changes.productTypeId, 'Product Type');
        row.productTypeId = changes.productTypeId;
      }
      if (changes.name !== undefined) row.name = changes.name.trim();
      if (changes.productCode !== undefined) row.productCode = normalizeCode(changes.productCode);
      const repo = tx.getRepository(ProductEntity);
      await repo.update(
        { id },
        { name: row.name, productCode: row.productCode, productTypeId: row.productTypeId },
      );
      return withStock(tx, await repo.findOneOrFail({ where: { id }, relations: RELATIONS }));
    });
  }

  /**
   * Stops a Product taking new Purchases. Stock Exits still work, so what is
   * left can be sold off. Takes the Product's row lock, so it waits for a
   * Purchase being recorded on it.
   */
  async disableProduct(actor: InventoryActor, id: string): Promise<Product> {
    return this.setDisabled(actor, id, true);
  }

  async enableProduct(actor: InventoryActor, id: string): Promise<Product> {
    return this.setDisabled(actor, id, false);
  }

  /** Deletes a Product with no Purchases. One that has Purchases can only be Disabled. */
  async deleteProduct(actor: InventoryActor, id: string): Promise<void> {
    const resellerId = await inventoryOwner(this.db.manager, actor);
    await this.findOwned(this.db.manager, resellerId, id);
    try {
      // The foreign key from purchases decides, so this can't race a new Purchase.
      await this.db.getRepository(ProductEntity).delete({ id, resellerId });
    } catch (err) {
      if (isPostgresError(err, FOREIGN_KEY_VIOLATION)) {
        throw new ConflictException('This Product has Purchases, so it can only be Disabled');
      }
      throw err;
    }
  }

  private async setDisabled(actor: InventoryActor, id: string, disabled: boolean): Promise<Product> {
    const resellerId = await inventoryOwner(this.db.manager, actor);
    return this.db.transaction(async (tx) => {
      const row = await this.findOwned(tx, resellerId, id);
      if (disabled !== (row.disabledAt !== null)) {
        await tx.getRepository(ProductEntity).update({ id }, { disabledAt: disabled ? new Date() : null });
      }
      return withStock(tx, await this.findOwned(tx, resellerId, id));
    });
  }

  /** The Product if the owner has it; otherwise not found, whoever else might own it. */
  private async findOwned(em: EntityManager, resellerId: string, id: string): Promise<ProductEntity> {
    const row = await em.getRepository(ProductEntity).findOne({ where: { id, resellerId }, relations: RELATIONS });
    if (!row) throw new NotFoundException('Product not found');
    return row;
  }
}

async function withStock(em: EntityManager, row: ProductEntity): Promise<Product> {
  return toProduct(row, (await productStock(em, [row.id])).get(row.id));
}

/** Empty codes are no code. */
function normalizeCode(code: string | null | undefined): string | null {
  const trimmed = code?.trim();
  return trimmed ? trimmed : null;
}

/** Refuses an entry that doesn't exist or is Disabled, and locks it for the transaction. */
async function requireActive(
  tx: EntityManager,
  entity: typeof SupplierEntity | typeof ProductTypeEntity,
  id: string,
  label: string,
): Promise<void> {
  const row = await tx.getRepository(entity).findOne({ where: { id }, lock: { mode: 'pessimistic_read' } });
  if (!row) throw new BadRequestException(`${label} not found`);
  if (row.disabledAt !== null) throw new BadRequestException(`${label} is Disabled and can't be picked`);
}
