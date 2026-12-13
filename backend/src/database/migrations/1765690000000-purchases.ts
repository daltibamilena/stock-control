import type { MigrationInterface, QueryRunner } from 'typeorm';

export class Purchases1765690000000 implements MigrationInterface {
  name = 'Purchases1765690000000';

  async up(q: QueryRunner): Promise<void> {
    await q.query(`
      CREATE TABLE purchases (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        product_id uuid NOT NULL REFERENCES products(id),
        quantity integer NOT NULL CHECK (quantity > 0),
        purchased_on date NOT NULL,
        unit_cost numeric(12,2) NOT NULL CHECK (unit_cost > 0),
        suggested_price numeric(12,2) NOT NULL CHECK (suggested_price > 0),
        created_at timestamptz NOT NULL DEFAULT clock_timestamp()
      )`);
    await q.query(`CREATE INDEX purchases_product_id_idx ON purchases (product_id, purchased_on DESC, created_at DESC)`);
  }

  async down(q: QueryRunner): Promise<void> {
    await q.query(`DROP TABLE purchases`);
  }
}
