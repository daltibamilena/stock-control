import { Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Patch, Post, Query } from '@nestjs/common';
import { z } from 'zod';
import { CurrentInventoryActor, type InventoryActor } from '../core/owner.js';
import type { Customer } from './customer.entity.js';
import { CustomersService } from './customers.service.js';

const CustomerBody = z.strictObject({
  name: z.string().trim().min(1).max(200),
  phone: z.string().max(50).nullable().optional(),
  notes: z.string().max(2000).nullable().optional(),
});
const ChangesBody = CustomerBody.partial();
const ListQuery = z.object({ includeDisabled: z.stringbool().optional() });

@Controller('customers')
export class CustomersController {
  constructor(private readonly customers: CustomersService) {}

  @Get()
  list(@CurrentInventoryActor() actor: InventoryActor, @Query({ schema: ListQuery }) query: z.infer<typeof ListQuery>): Promise<Customer[]> {
    return this.customers.listCustomers(actor, query);
  }

  @Post()
  create(@CurrentInventoryActor() actor: InventoryActor, @Body({ schema: CustomerBody }) body: z.infer<typeof CustomerBody>): Promise<Customer> {
    return this.customers.createCustomer(actor, body);
  }

  @Patch(':id')
  update(
    @CurrentInventoryActor() actor: InventoryActor,
    @Param('id', ParseUUIDPipe) id: string,
    @Body({ schema: ChangesBody }) body: z.infer<typeof ChangesBody>,
  ): Promise<Customer> {
    return this.customers.updateCustomer(actor, id, body);
  }

  @Post(':id/disable')
  disable(@CurrentInventoryActor() actor: InventoryActor, @Param('id', ParseUUIDPipe) id: string): Promise<Customer> {
    return this.customers.disableCustomer(actor, id);
  }

  @Post(':id/enable')
  enable(@CurrentInventoryActor() actor: InventoryActor, @Param('id', ParseUUIDPipe) id: string): Promise<Customer> {
    return this.customers.enableCustomer(actor, id);
  }

  @Delete(':id')
  @HttpCode(204)
  delete(@CurrentInventoryActor() actor: InventoryActor, @Param('id', ParseUUIDPipe) id: string): Promise<void> {
    return this.customers.deleteCustomer(actor, id);
  }
}
