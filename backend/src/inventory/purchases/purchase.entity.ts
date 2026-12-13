import { Column, CreateDateColumn, Entity, Index, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import { MONEY_COLUMN, type Money } from '../core/money.js';
import { ProductEntity } from '../products/product.entity.js';

/** One acquisition of a Product: a quantity bought on a date at a Unit Cost, with the Suggested Price at the time. */
@Entity('purchases')
export class PurchaseEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Index()
  @Column({ name: 'product_id', type: 'uuid' })
  productId: string;

  @ManyToOne(() => ProductEntity, { nullable: false })
  @JoinColumn({ name: 'product_id' })
  product: ProductEntity;

  @Column({ type: 'integer' })
  quantity: number;

  /** The day it was bought, `YYYY-MM-DD`. */
  @Column({ name: 'purchased_on', type: 'date' })
  purchasedOn: string;

  @Column({ name: 'unit_cost', ...MONEY_COLUMN })
  unitCost: Money;

  @Column({ name: 'suggested_price', ...MONEY_COLUMN })
  suggestedPrice: Money;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;
}

export interface Purchase {
  id: string;
  product: { id: string; name: string };
  quantity: number;
  purchasedOn: string;
  unitCost: Money;
  suggestedPrice: Money;
  /** Units of this Purchase still held. */
  onHand: number;
}
