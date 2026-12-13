import { requirePermission } from '../access/access.js';
import type { Account } from '../accounts/account.entity.js';

/**
 * The Reseller whose inventory an operation reads or changes. Every Inventory
 * query is scoped to it, so another Reseller's records behave as not found.
 *
 * For now that is always the actor, who must be a Reseller: Admins hold no
 * stock. Ticket 13 lets an Admin name a Reseller to act for.
 */
export function inventoryOwner(actor: Account): string {
  requirePermission(actor, 'inventory.hold');
  return actor.id;
}
