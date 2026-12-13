import { ForbiddenException } from '@nestjs/common';
import type { Account, Role } from '../accounts/account.entity.js';

/**
 * Every role check goes through here, so configurable roles can later
 * replace this table without touching the modules.
 */
export type Permission =
  | 'accounts.manage'
  | 'catalog.manage'
  /** Holding stock: owning Products, Purchases and Stock Exits. */
  | 'inventory.hold'
  /** Acting on any Reseller's inventory on their behalf. */
  | 'inventory.act_for';

const PERMISSIONS: Record<Role, readonly Permission[]> = {
  admin: ['accounts.manage', 'catalog.manage', 'inventory.act_for'],
  reseller: ['inventory.hold'],
};

export function can(actor: Account, permission: Permission): boolean {
  return PERMISSIONS[actor.role].includes(permission);
}

/** Throws 403 unless the actor has the permission. */
export function requirePermission(actor: Account, permission: Permission): void {
  if (!can(actor, permission)) {
    throw new ForbiddenException('You are not allowed to do this');
  }
}
