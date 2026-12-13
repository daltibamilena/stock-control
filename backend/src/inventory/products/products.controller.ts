import { CurrentInventoryActor, type InventoryActor } from '../core/owner.js';
import { Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Patch, Post, Query } from '@nestjs/common';
import { z } from 'zod';
import type { Product } from './product.entity.js';
import { ProductsService, type StockOverview } from './products.service.js';

const Name = z.string().trim().min(1).max(200);
const ProductCode = z.string().trim().max(100).nullable().optional();

const CreateBody = z.object({
  name: Name,
  productCode: ProductCode,
  supplierId: z.uuid(),
  productTypeId: z.uuid(),
});

/** Strict: a `supplierId` here is refused, since a Product's Supplier never changes. */
const UpdateBody = z.strictObject({
  name: Name.optional(),
  productCode: ProductCode,
  productTypeId: z.uuid().optional(),
});

const ListQuery = z.object({
  includeDisabled: z.stringbool().optional(),
  search: z.string().max(200).optional(),
  supplierId: z.uuid().optional(),
  productTypeId: z.uuid().optional(),
});

@Controller('products')
export class ProductsController {
  constructor(private readonly products: ProductsService) {}

  /** Registered before `:id`, so "overview" isn't read as an id. */
  @Get('overview')
  overview(@CurrentInventoryActor() actor: InventoryActor, @Query({ schema: ListQuery }) query: z.infer<typeof ListQuery>): Promise<StockOverview> {
    return this.products.stockOverview(actor, query);
  }

  @Get()
  list(@CurrentInventoryActor() actor: InventoryActor, @Query({ schema: ListQuery }) query: z.infer<typeof ListQuery>): Promise<Product[]> {
    return this.products.listProducts(actor, query);
  }

  @Post(':id/disable')
  disable(@CurrentInventoryActor() actor: InventoryActor, @Param('id', ParseUUIDPipe) id: string): Promise<Product> {
    return this.products.disableProduct(actor, id);
  }

  @Post(':id/enable')
  enable(@CurrentInventoryActor() actor: InventoryActor, @Param('id', ParseUUIDPipe) id: string): Promise<Product> {
    return this.products.enableProduct(actor, id);
  }

  @Delete(':id')
  @HttpCode(204)
  delete(@CurrentInventoryActor() actor: InventoryActor, @Param('id', ParseUUIDPipe) id: string): Promise<void> {
    return this.products.deleteProduct(actor, id);
  }

  @Get(':id')
  get(@CurrentInventoryActor() actor: InventoryActor, @Param('id', ParseUUIDPipe) id: string): Promise<Product> {
    return this.products.getProduct(actor, id);
  }

  @Post()
  create(@CurrentInventoryActor() actor: InventoryActor, @Body({ schema: CreateBody }) body: z.infer<typeof CreateBody>): Promise<Product> {
    return this.products.createProduct(actor, body);
  }

  @Patch(':id')
  update(
    @CurrentInventoryActor() actor: InventoryActor,
    @Param('id', ParseUUIDPipe) id: string,
    @Body({ schema: UpdateBody }) body: z.infer<typeof UpdateBody>,
  ): Promise<Product> {
    return this.products.updateProduct(actor, id, body);
  }
}
