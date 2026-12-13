import { Module } from '@nestjs/common';
import { CustomersModule } from './customers/customers.module.js';
import { ProductsModule } from './products/products.module.js';
import { PurchasesModule } from './purchases/purchases.module.js';
import { SalesModule } from './sales/sales.module.js';
import { StockExitsModule } from './stock-exits/stock-exits.module.js';

/**
 * A Reseller's own stock. Each part is its own module; the rules they share
 * (who owns the stock, how On Hand is calculated, the Purchase lock) live in
 * `core/`, which the modules use and which uses none of them.
 */
@Module({
  imports: [ProductsModule, PurchasesModule, StockExitsModule, CustomersModule, SalesModule],
  exports: [ProductsModule, PurchasesModule, StockExitsModule, CustomersModule, SalesModule],
})
export class InventoryModule {}
