import type { DataSourceOptions } from 'typeorm';
import { AccountEntity } from '../accounts/account.entity.js';
import { SessionEntity } from '../auth/session.entity.js';
import { ProductTypeEntity } from '../catalog/product-type.entity.js';
import { SupplierEntity } from '../catalog/supplier.entity.js';
import { CustomerEntity } from '../inventory/customers/customer.entity.js';
import { ProductEntity } from '../inventory/products/product.entity.js';
import { PurchaseEntity } from '../inventory/purchases/purchase.entity.js';
import { SaleEntity, SaleLineEntity } from '../inventory/sales/sale.entity.js';
import { StockExitEntity } from '../inventory/stock-exits/stock-exit.entity.js';
import { Initial1765650000000 } from './migrations/1765650000000-initial.js';
import { Suppliers1765660000000 } from './migrations/1765660000000-suppliers.js';
import { ProductTypes1765670000000 } from './migrations/1765670000000-product-types.js';
import { Products1765680000000 } from './migrations/1765680000000-products.js';
import { Purchases1765690000000 } from './migrations/1765690000000-purchases.js';
import { StockExits1765700000000 } from './migrations/1765700000000-stock-exits.js';
import { Customers1765710000000 } from './migrations/1765710000000-customers.js';
import { Sales1765720000000 } from './migrations/1765720000000-sales.js';
import { SaleCustomer1765730000000 } from './migrations/1765730000000-sale-customer.js';
import { LegacySoldExits1765740000000 } from './migrations/1765740000000-legacy-sold-exits.js';

export const entities = [AccountEntity, SessionEntity, SupplierEntity, ProductTypeEntity, ProductEntity, PurchaseEntity, StockExitEntity, CustomerEntity, SaleEntity, SaleLineEntity];
export const migrations = [Initial1765650000000, Suppliers1765660000000, ProductTypes1765670000000, Products1765680000000, Purchases1765690000000, StockExits1765700000000, Customers1765710000000, Sales1765720000000, SaleCustomer1765730000000, LegacySoldExits1765740000000];

export function dataSourceOptions(url: string): DataSourceOptions {
  return {
    type: 'postgres',
    url,
    entities,
    migrations,
    migrationsRun: false,
    synchronize: false,
  };
}
