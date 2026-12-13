import type { INestApplication } from '@nestjs/common';
import type { Account } from '../accounts/account.entity.js';
import { AccountsService } from '../accounts/accounts.service.js';
import { ProductTypesService, SuppliersService } from '../catalog/catalog.services.js';

export const TEST_PASSWORD = 'correct horse battery';

/** The first Admin, as the install-time command creates it. */
export async function seedAdmin(app: INestApplication, email = 'admin@example.com'): Promise<Account> {
  const admin = await app.get(AccountsService).createFirstAdmin({ email, name: 'Admin', password: TEST_PASSWORD });
  if (!admin) throw new Error('an Admin already exists');
  return admin;
}

export async function seedReseller(
  app: INestApplication,
  admin: Account,
  email = 'reseller@example.com',
): Promise<Account> {
  return app.get(AccountsService).createAccount(admin, {
    email,
    name: email.split('@')[0],
    password: TEST_PASSWORD,
    role: 'reseller',
  });
}

/** An active Supplier and Product Type to pick, created by the Admin. */
export async function seedCatalog(app: INestApplication, admin: Account, names = { supplier: 'Natura', productType: 'Perfume' }) {
  const supplier = await app.get(SuppliersService).create(admin, names.supplier);
  const productType = await app.get(ProductTypesService).create(admin, names.productType);
  return { supplier, productType };
}
