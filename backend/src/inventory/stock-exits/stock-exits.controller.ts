import { CurrentInventoryActor, type InventoryActor } from '../core/owner.js';
import { Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Patch, Post, Query } from '@nestjs/common';
import { z } from 'zod';
import { EXIT_REASONS, type StockExit } from './stock-exit.entity.js';
import { StockExitsService } from './stock-exits.service.js';

const StockExitBody = z.object({
  purchaseId: z.uuid(),
  quantity: z.int().positive().max(1_000_000),
  exitedOn: z.iso.date(),
  reason: z.enum(EXIT_REASONS),
});

const SplitStockExitBody = z.object({
  exitedOn: z.iso.date(),
  reason: z.enum(EXIT_REASONS),
  parts: z
    .array(z.object({ purchaseId: z.uuid(), quantity: z.int().positive().max(1_000_000) }))
    .min(1)
    .max(100),
});

const StockExitChangesBody = StockExitBody.omit({ purchaseId: true }).partial().strict();

const ListQuery = z.object({
  productId: z.uuid().optional(),
  reason: z.enum(EXIT_REASONS).optional(),
  from: z.iso.date().optional(),
  to: z.iso.date().optional(),
});

@Controller('stock-exits')
export class StockExitsController {
  constructor(private readonly exits: StockExitsService) {}

  @Get()
  list(@CurrentInventoryActor() actor: InventoryActor, @Query({ schema: ListQuery }) query: z.infer<typeof ListQuery>): Promise<StockExit[]> {
    return this.exits.listStockExits(actor, query);
  }

  /** One outgoing quantity split across Purchases; all parts are recorded or none. */
  @Post('split')
  recordSplit(
    @CurrentInventoryActor() actor: InventoryActor,
    @Body({ schema: SplitStockExitBody }) body: z.infer<typeof SplitStockExitBody>,
  ): Promise<StockExit[]> {
    return this.exits.recordSplitStockExit(actor, body);
  }

  @Patch(':id')
  update(
    @CurrentInventoryActor() actor: InventoryActor,
    @Param('id', ParseUUIDPipe) id: string,
    @Body({ schema: StockExitChangesBody }) body: z.infer<typeof StockExitChangesBody>,
  ): Promise<StockExit> {
    return this.exits.updateStockExit(actor, id, body);
  }

  @Delete(':id')
  @HttpCode(204)
  delete(@CurrentInventoryActor() actor: InventoryActor, @Param('id', ParseUUIDPipe) id: string): Promise<void> {
    return this.exits.deleteStockExit(actor, id);
  }

  @Post()
  record(@CurrentInventoryActor() actor: InventoryActor, @Body({ schema: StockExitBody }) body: z.infer<typeof StockExitBody>): Promise<StockExit> {
    return this.exits.recordStockExit(actor, body);
  }
}
