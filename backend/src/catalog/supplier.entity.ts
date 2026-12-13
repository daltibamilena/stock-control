import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn } from 'typeorm';
import type { CatalogItem, CatalogRow } from './catalog-list.js';

/** A company whose products Resellers buy and resell. One shared list, kept by Admins. */
@Entity('suppliers')
export class SupplierEntity implements CatalogRow {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  /** Unique, ignoring case. */
  @Column({ type: 'text' })
  name: string;

  @Column({ name: 'disabled_at', type: 'timestamptz', nullable: true })
  disabledAt: Date | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;
}

export type Supplier = CatalogItem;
