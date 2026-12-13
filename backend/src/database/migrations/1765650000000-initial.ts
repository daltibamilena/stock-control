import type { MigrationInterface, QueryRunner } from 'typeorm';

export class Initial1765650000000 implements MigrationInterface {
  name = 'Initial1765650000000';

  async up(q: QueryRunner): Promise<void> {
    await q.query(`CREATE TYPE account_role AS ENUM ('admin', 'reseller')`);
    await q.query(`
      CREATE TABLE accounts (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        email text NOT NULL UNIQUE,
        name text NOT NULL,
        password_hash text NOT NULL,
        role account_role NOT NULL,
        disabled_at timestamptz,
        created_at timestamptz NOT NULL DEFAULT now()
      )`);
    await q.query(`
      CREATE TABLE sessions (
        id text PRIMARY KEY,
        account_id uuid NOT NULL REFERENCES accounts(id),
        created_at timestamptz NOT NULL,
        expires_at timestamptz NOT NULL,
        last_active_at timestamptz NOT NULL,
        mfa jsonb,
        metadata jsonb
      )`);
    await q.query(`CREATE INDEX sessions_account_id_idx ON sessions (account_id)`);
  }

  async down(q: QueryRunner): Promise<void> {
    await q.query(`DROP TABLE sessions`);
    await q.query(`DROP TABLE accounts`);
    await q.query(`DROP TYPE account_role`);
  }
}
