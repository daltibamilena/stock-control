import { Module } from '@nestjs/common';
import { StockExitsController } from './stock-exits.controller.js';
import { StockExitsService } from './stock-exits.service.js';

/** Stock Exits: stock leaving a chosen Purchase (ADR 0001). */
@Module({
  controllers: [StockExitsController],
  providers: [StockExitsService],
  exports: [StockExitsService],
})
export class StockExitsModule {}
