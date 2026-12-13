import { Column, CreateDateColumn, Entity, Index, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import { PurchaseEntity } from '../purchases/purchase.entity.js';

/** Why stock left (see GLOSSARY.md). */
export const EXIT_REASONS = ['sold', 'personal_use_or_gift', 'damaged_or_lost', 'returned_to_supplier'] as const;
export type ExitReason = (typeof EXIT_REASONS)[number];

/** A quantity that left the Reseller's inventory on a date, from one Purchase. */
@Entity('stock_exits')
export class StockExitEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Index()
  @Column({ name: 'purchase_id', type: 'uuid' })
  purchaseId: string;

  @ManyToOne(() => PurchaseEntity, { nullable: false })
  @JoinColumn({ name: 'purchase_id' })
  purchase: PurchaseEntity;

  @Column({ type: 'integer' })
  quantity: number;

  /** The day it left, `YYYY-MM-DD`. */
  @Column({ name: 'exited_on', type: 'date' })
  exitedOn: string;

  @Column({ type: 'enum', enum: EXIT_REASONS, enumName: 'exit_reason' })
  reason: ExitReason;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;
}

export interface StockExit {
  id: string;
  product: { id: string; name: string };
  purchase: { id: string; purchasedOn: string; unitCost: string };
  quantity: number;
  exitedOn: string;
  reason: ExitReason;
}
