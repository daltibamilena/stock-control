import { CurrentInventoryActor, type InventoryActor } from '../core/owner.js';
import { Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Patch, Post } from '@nestjs/common';
import { z } from 'zod';
import { PositiveMoney } from '../core/money.js';
import type { Purchase } from './purchase.entity.js';
import { PurchasesService } from './purchases.service.js';

const PurchaseBody = z.object({
  quantity: z.int().positive().max(1_000_000),
  purchasedOn: z.iso.date(),
  unitCost: PositiveMoney,
  suggestedPrice: PositiveMoney,
});

const PurchaseChangesBody = PurchaseBody.partial();

@Controller()
export class PurchasesController {
  constructor(private readonly purchases: PurchasesService) {}

  @Get('purchases')
  list(@CurrentInventoryActor() actor: InventoryActor): Promise<Purchase[]> {
    return this.purchases.listPurchases(actor);
  }

  @Patch('purchases/:id')
  update(
    @CurrentInventoryActor() actor: InventoryActor,
    @Param('id', ParseUUIDPipe) id: string,
    @Body({ schema: PurchaseChangesBody }) body: z.infer<typeof PurchaseChangesBody>,
  ): Promise<Purchase> {
    return this.purchases.updatePurchase(actor, id, body);
  }

  @Delete('purchases/:id')
  @HttpCode(204)
  delete(@CurrentInventoryActor() actor: InventoryActor, @Param('id', ParseUUIDPipe) id: string): Promise<void> {
    return this.purchases.deletePurchase(actor, id);
  }

  @Get('products/:productId/purchases')
  listForProduct(
    @CurrentInventoryActor() actor: InventoryActor,
    @Param('productId', ParseUUIDPipe) productId: string,
  ): Promise<Purchase[]> {
    return this.purchases.listProductPurchases(actor, productId);
  }

  @Post('products/:productId/purchases')
  record(
    @CurrentInventoryActor() actor: InventoryActor,
    @Param('productId', ParseUUIDPipe) productId: string,
    @Body({ schema: PurchaseBody }) body: z.infer<typeof PurchaseBody>,
  ): Promise<Purchase> {
    return this.purchases.recordPurchase(actor, productId, body);
  }
}
