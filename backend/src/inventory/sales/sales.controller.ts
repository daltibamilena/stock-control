import { Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Post, Put, Query } from '@nestjs/common';
import { z } from 'zod';
import { PositiveMoney } from '../core/money.js';
import { CurrentInventoryActor, type InventoryActor } from '../core/owner.js';
import type { Sale } from './sale.entity.js';
import { SalesService } from './sales.service.js';

const SaleBody = z.strictObject({
  soldOn: z.iso.date(),
  customerId: z.uuid().nullable().optional(),
  lines: z
    .array(
      z.strictObject({
        productId: z.uuid(),
        salePrice: PositiveMoney,
        parts: z
          .array(z.strictObject({ purchaseId: z.uuid(), quantity: z.int().positive().max(1_000_000) }))
          .min(1)
          .max(100),
      }),
    )
    .min(1)
    .max(100),
});

const ListQuery = z.object({ customerId: z.uuid().optional() });

@Controller('sales')
export class SalesController {
  constructor(private readonly sales: SalesService) {}

  @Get()
  list(@CurrentInventoryActor() actor: InventoryActor, @Query({ schema: ListQuery }) query: z.infer<typeof ListQuery>): Promise<Sale[]> {
    return this.sales.listSales(actor, query);
  }

  @Get(':id')
  get(@CurrentInventoryActor() actor: InventoryActor, @Param('id', ParseUUIDPipe) id: string): Promise<Sale> {
    return this.sales.getSale(actor, id);
  }

  @Post()
  record(@CurrentInventoryActor() actor: InventoryActor, @Body({ schema: SaleBody }) body: z.infer<typeof SaleBody>): Promise<Sale> {
    return this.sales.recordSale(actor, body);
  }

  @Put(':id')
  update(
    @CurrentInventoryActor() actor: InventoryActor,
    @Param('id', ParseUUIDPipe) id: string,
    @Body({ schema: SaleBody }) body: z.infer<typeof SaleBody>,
  ): Promise<Sale> {
    return this.sales.updateSale(actor, id, body);
  }

  @Delete(':id')
  @HttpCode(204)
  delete(@CurrentInventoryActor() actor: InventoryActor, @Param('id', ParseUUIDPipe) id: string): Promise<void> {
    return this.sales.deleteSale(actor, id);
  }
}
