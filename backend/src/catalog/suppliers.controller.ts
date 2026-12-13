import { Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Patch, Post } from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import { z } from 'zod';
import type { Account } from '../accounts/account.entity.js';
import type { Supplier } from './supplier.entity.js';
import { SuppliersService } from './suppliers.service.js';

const SupplierBody = z.object({ name: z.string().trim().min(1).max(200) });
type SupplierBody = z.infer<typeof SupplierBody>;

@Controller('suppliers')
export class SuppliersController {
  constructor(private readonly suppliers: SuppliersService) {}

  @Get()
  list(@CurrentUser() actor: Account): Promise<Supplier[]> {
    return this.suppliers.listSuppliers(actor);
  }

  @Post()
  create(@CurrentUser() actor: Account, @Body({ schema: SupplierBody }) body: SupplierBody): Promise<Supplier> {
    return this.suppliers.createSupplier(actor, body.name);
  }

  @Patch(':id')
  rename(
    @CurrentUser() actor: Account,
    @Param('id', ParseUUIDPipe) id: string,
    @Body({ schema: SupplierBody }) body: SupplierBody,
  ): Promise<Supplier> {
    return this.suppliers.renameSupplier(actor, id, body.name);
  }

  @Post(':id/disable')
  disable(@CurrentUser() actor: Account, @Param('id', ParseUUIDPipe) id: string): Promise<Supplier> {
    return this.suppliers.disableSupplier(actor, id);
  }

  @Post(':id/enable')
  enable(@CurrentUser() actor: Account, @Param('id', ParseUUIDPipe) id: string): Promise<Supplier> {
    return this.suppliers.enableSupplier(actor, id);
  }

  @Delete(':id')
  @HttpCode(204)
  delete(@CurrentUser() actor: Account, @Param('id', ParseUUIDPipe) id: string): Promise<void> {
    return this.suppliers.deleteSupplier(actor, id);
  }
}
