import type { MigrationInterface, QueryRunner } from 'typeorm';

export class StockExits1765700000000 implements MigrationInterface {
  name = 'StockExits1765700000000';

  async up(q: QueryRunner): Promise<void> {
    await q.query(
      `CREATE TYPE exit_reason AS ENUM ('sold', 'personal_use_or_gift', 'damaged_or_lost', 'returned_to_supplier')`,
    );
    await q.query(`
      CREATE TABLE stock_exits (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        purchase_id uuid NOT NULL REFERENCES purchases(id),
        quantity integer NOT NULL CHECK (quantity > 0),
        exited_on date NOT NULL,
        reason exit_reason NOT NULL,
        created_at timestamptz NOT NULL DEFAULT clock_timestamp()
      )`);
    await q.query(`CREATE INDEX stock_exits_purchase_id_idx ON stock_exits (purchase_id)`);
  }

  async down(q: QueryRunner): Promise<void> {
    await q.query(`DROP TABLE stock_exits`);
    await q.query(`DROP TYPE exit_reason`);
  }
}
