import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, IsNull } from 'typeorm';
import { FOREIGN_KEY_VIOLATION, isPostgresError } from '../../database/postgres-errors.js';
import { inventoryOwner, type InventoryActor } from '../core/owner.js';
import { CustomerEntity, toCustomer, type Customer } from './customer.entity.js';

export interface NewCustomer {
  name: string;
  phone?: string | null;
  notes?: string | null;
}

export type CustomerChanges = Partial<NewCustomer>;

@Injectable()
export class CustomersService {
  constructor(@InjectDataSource() private readonly db: DataSource) {}

  /** The owner's Customers, by name. Disabled ones only when asked for. */
  async listCustomers(actor: InventoryActor, { includeDisabled = false } = {}): Promise<Customer[]> {
    const resellerId = await inventoryOwner(this.db.manager, actor);
    const rows = await this.db.getRepository(CustomerEntity).find({
      where: includeDisabled ? { resellerId } : { resellerId, disabledAt: IsNull() },
      order: { name: 'ASC', createdAt: 'ASC' },
    });
    return rows.map(toCustomer);
  }

  async createCustomer(actor: InventoryActor, input: NewCustomer): Promise<Customer> {
    const resellerId = await inventoryOwner(this.db.manager, actor);
    const repo = this.db.getRepository(CustomerEntity);
    return toCustomer(await repo.save(repo.create({ ...clean(input), resellerId })));
  }

  async updateCustomer(actor: InventoryActor, id: string, changes: CustomerChanges): Promise<Customer> {
    const resellerId = await inventoryOwner(this.db.manager, actor);
    await this.findOwned(resellerId, id);
    await this.db.getRepository(CustomerEntity).update({ id, resellerId }, clean(changes));
    return toCustomer(await this.findOwned(resellerId, id));
  }

  /** A Disabled Customer keeps their history but isn't offered for new Sales. */
  async disableCustomer(actor: InventoryActor, id: string): Promise<Customer> {
    return this.setDisabled(actor, id, true);
  }

  async enableCustomer(actor: InventoryActor, id: string): Promise<Customer> {
    return this.setDisabled(actor, id, false);
  }

  /** Deletes a Customer with no Sales. One with Sales can only be Disabled. */
  async deleteCustomer(actor: InventoryActor, id: string): Promise<void> {
    const resellerId = await inventoryOwner(this.db.manager, actor);
    await this.findOwned(resellerId, id);
    try {
      // Once Sales reference Customers, their foreign key refuses this.
      await this.db.getRepository(CustomerEntity).delete({ id, resellerId });
    } catch (err) {
      if (isPostgresError(err, FOREIGN_KEY_VIOLATION)) {
        throw new ConflictException('This Customer has Sales, so they can only be Disabled');
      }
      throw err;
    }
  }

  private async setDisabled(actor: InventoryActor, id: string, disabled: boolean): Promise<Customer> {
    const resellerId = await inventoryOwner(this.db.manager, actor);
    const row = await this.findOwned(resellerId, id);
    if (disabled !== (row.disabledAt !== null)) {
      await this.db.getRepository(CustomerEntity).update({ id }, { disabledAt: disabled ? new Date() : null });
    }
    return toCustomer(await this.findOwned(resellerId, id));
  }

  /** The Customer if the owner keeps it; otherwise not found, so others' Customers stay hidden. */
  private async findOwned(resellerId: string, id: string): Promise<CustomerEntity> {
    const row = await this.db.getRepository(CustomerEntity).findOneBy({ id, resellerId });
    if (!row) throw new NotFoundException('Customer not found');
    return row;
  }
}

/** Trims text; empty optional fields become null. */
function clean<T extends CustomerChanges>(input: T): T {
  const out = { ...input };
  if (out.name !== undefined) out.name = out.name.trim();
  for (const key of ['phone', 'notes'] as const) {
    if (out[key] !== undefined) out[key] = out[key]?.trim() || null;
  }
  return out;
}
