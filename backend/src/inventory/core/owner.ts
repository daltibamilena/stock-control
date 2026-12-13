import { BadRequestException, NotFoundException, createParamDecorator, type ExecutionContext } from '@nestjs/common';
import type { EntityManager } from 'typeorm';
import { can, requirePermission } from '../../access/access.js';
import { AccountEntity, type Account } from '../../accounts/account.entity.js';

/** The request header an Admin sends to name the Reseller they act for. */
export const ACT_FOR_HEADER = 'x-act-for';

/** The signed-in account, plus the Reseller an Admin chose to act for, if any. */
export type InventoryActor = Account & { actingForId?: string };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** `@CurrentUser()` for Inventory routes: adds the Reseller named in `x-act-for`. */
export const CurrentInventoryActor = createParamDecorator((_: unknown, ctx: ExecutionContext): InventoryActor => {
  const request = ctx.switchToHttp().getRequest<{ user: Account; headers: Record<string, string | undefined> }>();
  const actingForId = request.headers[ACT_FOR_HEADER];
  if (actingForId === undefined || actingForId === '') return request.user;
  if (!UUID.test(actingForId)) throw new BadRequestException(`${ACT_FOR_HEADER} must be a Reseller id`);
  return { ...request.user, actingForId };
});

/**
 * The Reseller whose inventory an operation reads or changes. Every Inventory
 * query is scoped to it, so another Reseller's records behave as not found.
 *
 * A Reseller acts for themself. An Admin holds no stock: they must name a
 * Reseller to act for, and everything they record belongs to that Reseller.
 */
export async function inventoryOwner(em: EntityManager, actor: InventoryActor): Promise<string> {
  if (actor.actingForId === undefined) {
    requirePermission(actor, 'inventory.hold');
    return actor.id;
  }
  if (actor.actingForId === actor.id && can(actor, 'inventory.hold')) return actor.id;
  requirePermission(actor, 'inventory.act_for');
  const reseller = await em.getRepository(AccountEntity).findOneBy({ id: actor.actingForId, role: 'reseller' });
  if (!reseller) throw new NotFoundException('Reseller not found');
  return reseller.id;
}
