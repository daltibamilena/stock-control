import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { CatalogList } from './catalog-list.js';
import { ProductTypeEntity } from './product-type.entity.js';
import { SupplierEntity } from './supplier.entity.js';

@Injectable()
export class SuppliersService extends CatalogList<SupplierEntity> {
  constructor(@InjectDataSource() db: DataSource) {
    super(db, SupplierEntity, 'Supplier');
  }
}

@Injectable()
export class ProductTypesService extends CatalogList<ProductTypeEntity> {
  constructor(@InjectDataSource() db: DataSource) {
    super(db, ProductTypeEntity, 'Product Type');
  }
}
