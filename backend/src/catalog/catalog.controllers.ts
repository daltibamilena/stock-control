import { Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Patch, Post, type Type } from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import { z } from 'zod';
import type { Account } from '../accounts/account.entity.js';
import type { CatalogItem, CatalogList, CatalogRow } from './catalog-list.js';
import { ProductTypesService, SuppliersService } from './catalog.services.js';

const NameBody = z.object({ name: z.string().trim().min(1).max(200) });
type NameBody = z.infer<typeof NameBody>;

/** The same routes for every shared list, mounted at `path`. */
function catalogController<S extends CatalogList<CatalogRow>>(path: string, service: Type<S>) {
  @Controller(path)
  class CatalogController {
    constructor(readonly list: S) {}

    @Get()
    all(@CurrentUser() actor: Account): Promise<CatalogItem[]> {
      return this.list.list(actor);
    }

    @Post()
    create(@CurrentUser() actor: Account, @Body({ schema: NameBody }) body: NameBody): Promise<CatalogItem> {
      return this.list.create(actor, body.name);
    }

    @Patch(':id')
    rename(
      @CurrentUser() actor: Account,
      @Param('id', ParseUUIDPipe) id: string,
      @Body({ schema: NameBody }) body: NameBody,
    ): Promise<CatalogItem> {
      return this.list.rename(actor, id, body.name);
    }

    @Post(':id/disable')
    disable(@CurrentUser() actor: Account, @Param('id', ParseUUIDPipe) id: string): Promise<CatalogItem> {
      return this.list.disable(actor, id);
    }

    @Post(':id/enable')
    enable(@CurrentUser() actor: Account, @Param('id', ParseUUIDPipe) id: string): Promise<CatalogItem> {
      return this.list.enable(actor, id);
    }

    @Delete(':id')
    @HttpCode(204)
    delete(@CurrentUser() actor: Account, @Param('id', ParseUUIDPipe) id: string): Promise<void> {
      return this.list.delete(actor, id);
    }
  }
  // Nest resolves constructor dependencies from metadata; give it the concrete service.
  Reflect.defineMetadata('design:paramtypes', [service], CatalogController);
  return CatalogController;
}

export const SuppliersController = catalogController('suppliers', SuppliersService);
export const ProductTypesController = catalogController('product-types', ProductTypesService);
