import { Module } from '@nestjs/common';
import { ProductTypesController, SuppliersController } from './catalog.controllers.js';
import { ProductTypesService, SuppliersService } from './catalog.services.js';

/** The shared lists Admins maintain: Suppliers and Product Types. */
@Module({
  controllers: [SuppliersController, ProductTypesController],
  providers: [SuppliersService, ProductTypesService],
  exports: [SuppliersService, ProductTypesService],
})
export class CatalogModule {}
