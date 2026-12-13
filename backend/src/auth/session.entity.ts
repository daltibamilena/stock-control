import { Column, Entity, Index, PrimaryColumn } from 'typeorm';

/** A server-side sign-in session, keyed by the SHA-256 of its cookie token. */
@Entity('sessions')
export class SessionEntity {
  @PrimaryColumn({ type: 'text' })
  id: string;

  @Index()
  @Column({ name: 'account_id', type: 'uuid' })
  accountId: string;

  @Column({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @Column({ name: 'expires_at', type: 'timestamptz' })
  expiresAt: Date;

  @Column({ name: 'last_active_at', type: 'timestamptz' })
  lastActiveAt: Date;

  @Column({ type: 'jsonb', nullable: true })
  mfa: unknown;

  @Column({ type: 'jsonb', nullable: true })
  metadata: Record<string, unknown> | null;
}
