import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn } from 'typeorm';

/** A company whose products Resellers buy and resell. One shared list, kept by Admins. */
@Entity('suppliers')
export class SupplierEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  /** Unique, ignoring case and surrounding spaces. */
  @Column({ type: 'text' })
  name: string;

  @Column({ name: 'disabled_at', type: 'timestamptz', nullable: true })
  disabledAt: Date | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;
}

export interface Supplier {
  id: string;
  name: string;
  disabled: boolean;
}

export function toSupplier(entity: SupplierEntity): Supplier {
  return { id: entity.id, name: entity.name, disabled: entity.disabledAt !== null };
}
