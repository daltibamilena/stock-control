import { Module } from '@nestjs/common';
import { ProductsController } from './products.controller.js';
import { ProductsService } from './products.service.js';
import { PurchasesController } from './purchases.controller.js';
import { PurchasesService } from './purchases.service.js';

/** A Reseller's own stock: Products (then Purchases and Stock Exits). Holds every stock rule. */
@Module({
  controllers: [ProductsController, PurchasesController],
  providers: [ProductsService, PurchasesService],
  exports: [ProductsService, PurchasesService],
})
export class InventoryModule {}
