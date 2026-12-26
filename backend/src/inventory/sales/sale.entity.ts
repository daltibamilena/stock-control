import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';
import { MONEY_COLUMN, type Money } from '../core/money.js';

/** That the Reseller sold on a date. Its stock leaves through Stock Exits its lines own (ADR 0002). */
@Entity('sales')
export class SaleEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Index()
  @Column({ name: 'reseller_id', type: 'uuid' })
  resellerId: string;

  /** `YYYY-MM-DD`. */
  @Column({ name: 'sold_on', type: 'date' })
  soldOn: string;

  /** Optional: quick sales may have no named buyer. */
  @Index()
  @Column({ name: 'customer_id', type: 'uuid', nullable: true })
  customerId: string | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;
}

/** One Product within a Sale, at one Sale Price per unit. */
@Entity('sale_lines')
export class SaleLineEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Index()
  @Column({ name: 'sale_id', type: 'uuid' })
  saleId: string;

  @Column({ name: 'product_id', type: 'uuid' })
  productId: string;

  /** Null only on Sales migrated from old "sold" Stock Exits. */
  @Column({ ...MONEY_COLUMN, name: 'sale_price', nullable: true })
  salePrice: Money | null;
}

export interface SaleLine {
  id: string;
  product: { id: string; name: string; supplier: string; productType: string };
  /** Per unit; null means "price missing". */
  salePrice: Money | null;
  quantity: number;
  /** Where its units came from: one Stock Exit per Purchase. */
  parts: { stockExitId: string; purchase: { id: string; purchasedOn: string; unitCost: Money }; quantity: number }[];
}

export interface Sale {
  id: string;
  soldOn: string;
  customer: { id: string; name: string } | null;
  lines: SaleLine[];
  /** Units over all lines. */
  itemCount: number;
  /** Quantity × Sale Price over the lines; null when a line's price is missing. */
  total: Money | null;
}
