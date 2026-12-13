import { Column, CreateDateColumn, Entity, Index, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import { ProductTypeEntity } from '../../catalog/product-type.entity.js';
import { SupplierEntity } from '../../catalog/supplier.entity.js';
import type { Money } from '../core/money.js';
import type { ProductStock } from '../core/stock.js';

/** A kind of physical good a Reseller holds and sells. Each Reseller has their own. */
@Entity('products')
export class ProductEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  /** The Reseller who owns it. */
  @Index()
  @Column({ name: 'reseller_id', type: 'uuid' })
  resellerId: string;

  @Column({ type: 'text' })
  name: string;

  /** The Supplier's code for it. Optional and not unique. */
  @Column({ name: 'product_code', type: 'text', nullable: true })
  productCode: string | null;

  /** Fixed once the Product is created. */
  @Column({ name: 'supplier_id', type: 'uuid' })
  supplierId: string;

  @ManyToOne(() => SupplierEntity, { nullable: false })
  @JoinColumn({ name: 'supplier_id' })
  supplier: SupplierEntity;

  @Column({ name: 'product_type_id', type: 'uuid' })
  productTypeId: string;

  @ManyToOne(() => ProductTypeEntity, { nullable: false })
  @JoinColumn({ name: 'product_type_id' })
  productType: ProductTypeEntity;

  @Column({ name: 'disabled_at', type: 'timestamptz', nullable: true })
  disabledAt: Date | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;
}

export interface Product {
  id: string;
  name: string;
  productCode: string | null;
  supplier: { id: string; name: string };
  productType: { id: string; name: string };
  disabled: boolean;
  /** Units held across all its Purchases. */
  onHand: number;
  /** What the units still held cost: On Hand × Unit Cost over its Purchases. */
  heldCost: Money;
  /** From its latest Purchase; null before the first. */
  suggestedPrice: Money | null;
}

/** Needs `supplier` and `productType` loaded. */
export function toProduct(row: ProductEntity, stock: ProductStock | undefined): Product {
  return {
    id: row.id,
    name: row.name,
    productCode: row.productCode,
    supplier: { id: row.supplier.id, name: row.supplier.name },
    productType: { id: row.productType.id, name: row.productType.name },
    disabled: row.disabledAt !== null,
    onHand: stock?.onHand ?? 0,
    heldCost: stock?.heldCost ?? '0.00',
    suggestedPrice: stock?.suggestedPrice ?? null,
  };
}
