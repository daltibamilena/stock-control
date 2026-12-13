import type { MigrationInterface, QueryRunner } from 'typeorm';

export class Sales1765720000000 implements MigrationInterface {
  name = 'Sales1765720000000';

  async up(q: QueryRunner): Promise<void> {
    await q.query(`
      CREATE TABLE sales (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        reseller_id uuid NOT NULL REFERENCES accounts(id),
        sold_on date NOT NULL,
        created_at timestamptz NOT NULL DEFAULT now()
      )`);
    await q.query(`CREATE INDEX sales_reseller_id_idx ON sales (reseller_id)`);
    // A Sale Line's quantity is the sum of its Stock Exits. The Sale Price is null only on
    // Sales migrated from old "sold" Stock Exits.
    await q.query(`
      CREATE TABLE sale_lines (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        sale_id uuid NOT NULL REFERENCES sales(id),
        product_id uuid NOT NULL REFERENCES products(id),
        sale_price numeric(12,2) CHECK (sale_price > 0),
        UNIQUE (sale_id, product_id)
      )`);
    await q.query(`CREATE INDEX sale_lines_product_id_idx ON sale_lines (product_id)`);
    // A Sale owns its Stock Exits (ADR 0002); only those carry the reason sold from now on.
    await q.query(`ALTER TABLE stock_exits ADD COLUMN sale_line_id uuid REFERENCES sale_lines(id)`);
    await q.query(`CREATE INDEX stock_exits_sale_line_id_idx ON stock_exits (sale_line_id)`);
    await q.query(
      `ALTER TABLE stock_exits ADD CONSTRAINT stock_exits_sale_line_sold CHECK (sale_line_id IS NULL OR reason = 'sold')`,
    );
  }

  async down(q: QueryRunner): Promise<void> {
    await q.query(`ALTER TABLE stock_exits DROP COLUMN sale_line_id`);
    await q.query(`DROP TABLE sale_lines`);
    await q.query(`DROP TABLE sales`);
  }
}
