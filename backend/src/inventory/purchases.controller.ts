import { Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Patch, Post } from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import { z } from 'zod';
import type { Account } from '../accounts/account.entity.js';
import { PositiveMoney } from './money.js';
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
  list(@CurrentUser() actor: Account): Promise<Purchase[]> {
    return this.purchases.listPurchases(actor);
  }

  @Patch('purchases/:id')
  update(
    @CurrentUser() actor: Account,
    @Param('id', ParseUUIDPipe) id: string,
    @Body({ schema: PurchaseChangesBody }) body: z.infer<typeof PurchaseChangesBody>,
  ): Promise<Purchase> {
    return this.purchases.updatePurchase(actor, id, body);
  }

  @Delete('purchases/:id')
  @HttpCode(204)
  delete(@CurrentUser() actor: Account, @Param('id', ParseUUIDPipe) id: string): Promise<void> {
    return this.purchases.deletePurchase(actor, id);
  }

  @Get('products/:productId/purchases')
  listForProduct(
    @CurrentUser() actor: Account,
    @Param('productId', ParseUUIDPipe) productId: string,
  ): Promise<Purchase[]> {
    return this.purchases.listProductPurchases(actor, productId);
  }

  @Post('products/:productId/purchases')
  record(
    @CurrentUser() actor: Account,
    @Param('productId', ParseUUIDPipe) productId: string,
    @Body({ schema: PurchaseBody }) body: z.infer<typeof PurchaseBody>,
  ): Promise<Purchase> {
    return this.purchases.recordPurchase(actor, productId, body);
  }
}
