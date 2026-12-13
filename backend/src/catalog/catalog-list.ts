import { ConflictException, NotFoundException } from '@nestjs/common';
import type { DataSource, EntityTarget, Repository } from 'typeorm';
import { can, requirePermission } from '../access/access.js';
import type { Account } from '../accounts/account.entity.js';
import { FOREIGN_KEY_VIOLATION, isPostgresError, UNIQUE_VIOLATION } from '../database/postgres-errors.js';

/** A row of a shared list: a name, unique ignoring case, that can be Disabled. */
export interface CatalogRow {
  id: string;
  name: string;
  disabledAt: Date | null;
}

export interface CatalogItem {
  id: string;
  name: string;
  disabled: boolean;
}

/**
 * The rules every shared list Admins maintain follows (Suppliers, Product
 * Types): Admins register, rename, Disable and delete entries; Resellers read
 * the entries that aren't Disabled; an entry in use can't be deleted.
 */
export class CatalogList<Row extends CatalogRow> {
  constructor(
    private readonly db: DataSource,
    private readonly entity: EntityTarget<Row>,
    /** For messages, e.g. "Supplier". */
    private readonly label: string,
  ) {}

  private get repo(): Repository<Row> {
    return this.db.getRepository(this.entity);
  }

  /** Admins see every entry; Resellers see only the ones they can pick. By name. */
  async list(actor: Account): Promise<CatalogItem[]> {
    const rows = await this.repo.find({ order: { name: 'ASC' } as never });
    const visible = can(actor, 'catalog.manage') ? rows : rows.filter((r) => r.disabledAt === null);
    return visible.map(toItem);
  }

  async create(actor: Account, name: string): Promise<CatalogItem> {
    requirePermission(actor, 'catalog.manage');
    const row = this.repo.create({ name: name.trim(), disabledAt: null } as Row);
    return toItem(await this.saveUnique(row));
  }

  async rename(actor: Account, id: string, name: string): Promise<CatalogItem> {
    requirePermission(actor, 'catalog.manage');
    const row = await this.find(id);
    row.name = name.trim();
    return toItem(await this.saveUnique(row));
  }

  /** A Disabled entry can't be picked for new Products; Products that have it keep it. */
  async disable(actor: Account, id: string): Promise<CatalogItem> {
    requirePermission(actor, 'catalog.manage');
    const row = await this.find(id);
    row.disabledAt ??= new Date();
    return toItem(await this.repo.save(row));
  }

  async enable(actor: Account, id: string): Promise<CatalogItem> {
    requirePermission(actor, 'catalog.manage');
    const row = await this.find(id);
    row.disabledAt = null;
    return toItem(await this.repo.save(row));
  }

  /**
   * Deletes an unused entry. One in use is refused: the database's foreign
   * keys decide, so the check can't race a new Product.
   */
  async delete(actor: Account, id: string): Promise<void> {
    requirePermission(actor, 'catalog.manage');
    await this.find(id);
    try {
      await this.repo.delete(id);
    } catch (err) {
      if (isPostgresError(err, FOREIGN_KEY_VIOLATION)) {
        throw new ConflictException(`This ${this.label} is in use, so it can only be Disabled`);
      }
      throw err;
    }
  }

  private async find(id: string): Promise<Row> {
    const row = await this.repo.findOneBy({ id } as never);
    if (!row) throw new NotFoundException(`${this.label} not found`);
    return row;
  }

  private async saveUnique(row: Row): Promise<Row> {
    try {
      return await this.repo.save(row);
    } catch (err) {
      if (isPostgresError(err, UNIQUE_VIOLATION)) {
        throw new ConflictException(`A ${this.label} with this name already exists`);
      }
      throw err;
    }
  }
}

function toItem(row: CatalogRow): CatalogItem {
  return { id: row.id, name: row.name, disabled: row.disabledAt !== null };
}
