import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';

/** Someone a Reseller sells to. Each Reseller keeps their own, private list. */
@Entity('customers')
export class CustomerEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  /** The Reseller who keeps this Customer. */
  @Index()
  @Column({ name: 'reseller_id', type: 'uuid' })
  resellerId: string;

  /** Not unique. */
  @Column({ type: 'text' })
  name: string;

  @Column({ type: 'text', nullable: true })
  phone: string | null;

  @Column({ type: 'text', nullable: true })
  notes: string | null;

  @Column({ name: 'disabled_at', type: 'timestamptz', nullable: true })
  disabledAt: Date | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;
}

export interface Customer {
  id: string;
  name: string;
  phone: string | null;
  notes: string | null;
  disabled: boolean;
}

export function toCustomer(row: CustomerEntity): Customer {
  return { id: row.id, name: row.name, phone: row.phone, notes: row.notes, disabled: row.disabledAt !== null };
}
