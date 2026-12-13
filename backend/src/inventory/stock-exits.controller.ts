import { Body, Controller, Get, Post, Query } from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import { z } from 'zod';
import type { Account } from '../accounts/account.entity.js';
import { EXIT_REASONS, type StockExit } from './stock-exit.entity.js';
import { StockExitsService } from './stock-exits.service.js';

const StockExitBody = z.object({
  purchaseId: z.uuid(),
  quantity: z.int().positive().max(1_000_000),
  exitedOn: z.iso.date(),
  reason: z.enum(EXIT_REASONS),
});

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
  list(@CurrentUser() actor: Account, @Query({ schema: ListQuery }) query: z.infer<typeof ListQuery>): Promise<StockExit[]> {
    return this.exits.listStockExits(actor, query);
  }

  @Post()
  record(@CurrentUser() actor: Account, @Body({ schema: StockExitBody }) body: z.infer<typeof StockExitBody>): Promise<StockExit> {
    return this.exits.recordStockExit(actor, body);
  }
}
