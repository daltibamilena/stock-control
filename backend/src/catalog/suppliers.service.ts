import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { can, requirePermission } from '../access/access.js';
import type { Account } from '../accounts/account.entity.js';
import { FOREIGN_KEY_VIOLATION, isPostgresError, UNIQUE_VIOLATION } from '../database/postgres-errors.js';
import { SupplierEntity, toSupplier, type Supplier } from './supplier.entity.js';

@Injectable()
export class SuppliersService {
  constructor(@InjectDataSource() private readonly db: DataSource) {}

  private get repo() {
    return this.db.getRepository(SupplierEntity);
  }

  /** Admins see every Supplier; Resellers see only the ones they can pick (not Disabled). By name. */
  async listSuppliers(actor: Account): Promise<Supplier[]> {
    const rows = await this.repo.find({ order: { name: 'ASC' } });
    const visible = can(actor, 'catalog.manage') ? rows : rows.filter((r) => r.disabledAt === null);
    return visible.map(toSupplier);
  }

  async createSupplier(actor: Account, name: string): Promise<Supplier> {
    requirePermission(actor, 'catalog.manage');
    return toSupplier(await this.saveUnique(this.repo.create({ name: name.trim(), disabledAt: null })));
  }

  async renameSupplier(actor: Account, id: string, name: string): Promise<Supplier> {
    requirePermission(actor, 'catalog.manage');
    const row = await this.findEntity(id);
    row.name = name.trim();
    return toSupplier(await this.saveUnique(row));
  }

  /** A Disabled Supplier takes no new Products; the Products it already has keep it. */
  async disableSupplier(actor: Account, id: string): Promise<Supplier> {
    requirePermission(actor, 'catalog.manage');
    const row = await this.findEntity(id);
    row.disabledAt ??= new Date();
    return toSupplier(await this.repo.save(row));
  }

  async enableSupplier(actor: Account, id: string): Promise<Supplier> {
    requirePermission(actor, 'catalog.manage');
    const row = await this.findEntity(id);
    row.disabledAt = null;
    return toSupplier(await this.repo.save(row));
  }

  /**
   * Deletes a Supplier no Product uses. One that is in use is refused: the
   * database's foreign keys decide, so the check can't race a new Product.
   */
  async deleteSupplier(actor: Account, id: string): Promise<void> {
    requirePermission(actor, 'catalog.manage');
    await this.findEntity(id);
    try {
      await this.repo.delete({ id });
    } catch (err) {
      if (isPostgresError(err, FOREIGN_KEY_VIOLATION)) {
        throw new ConflictException('This Supplier is in use, so it can only be Disabled');
      }
      throw err;
    }
  }

  private async findEntity(id: string): Promise<SupplierEntity> {
    const row = await this.repo.findOneBy({ id });
    if (!row) throw new NotFoundException('Supplier not found');
    return row;
  }

  private async saveUnique(row: SupplierEntity): Promise<SupplierEntity> {
    try {
      return await this.repo.save(row);
    } catch (err) {
      if (isPostgresError(err, UNIQUE_VIOLATION)) {
        throw new ConflictException('A Supplier with this name already exists');
      }
      throw err;
    }
  }
}
