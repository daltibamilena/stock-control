import type { MigrationInterface, QueryRunner } from 'typeorm';

export class Customers1765710000000 implements MigrationInterface {
  name = 'Customers1765710000000';

  async up(q: QueryRunner): Promise<void> {
    // Names aren't unique: two people called Ana are two Customers.
    await q.query(`
      CREATE TABLE customers (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        reseller_id uuid NOT NULL REFERENCES accounts(id),
        name text NOT NULL,
        phone text,
        notes text,
        disabled_at timestamptz,
        created_at timestamptz NOT NULL DEFAULT now()
      )`);
    await q.query(`CREATE INDEX customers_reseller_id_idx ON customers (reseller_id)`);
  }

  async down(q: QueryRunner): Promise<void> {
    await q.query(`DROP TABLE customers`);
  }
}
