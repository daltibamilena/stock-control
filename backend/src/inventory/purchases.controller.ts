import { Body, Controller, Get, Param, ParseUUIDPipe, Post } from '@nestjs/common';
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

@Controller()
export class PurchasesController {
  constructor(private readonly purchases: PurchasesService) {}

  @Get('purchases')
  list(@CurrentUser() actor: Account): Promise<Purchase[]> {
    return this.purchases.listPurchases(actor);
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
