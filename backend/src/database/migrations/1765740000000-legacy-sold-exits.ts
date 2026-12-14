import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Stock Exits recorded as sold before Sales existed each become a one-line
 * Sale on the exit's date, with no Customer and the Sale Price missing; the
 * Reseller fills the price in by editing the Sale. The exits themselves are
 * kept, so On Hand doesn't change. From then on, every sold exit has a Sale.
 */
export class LegacySoldExits1765740000000 implements MigrationInterface {
  name = 'LegacySoldExits1765740000000';

  async up(q: QueryRunner): Promise<void> {
    await q.query(`
      DO $$
      DECLARE
        exit record;
        new_sale uuid;
        new_line uuid;
      BEGIN
        FOR exit IN
          SELECT e.id, e.exited_on, e.created_at, p.product_id, pr.reseller_id
            FROM stock_exits e
            JOIN purchases p ON p.id = e.purchase_id
            JOIN products pr ON pr.id = p.product_id
           WHERE e.reason = 'sold' AND e.sale_line_id IS NULL
           ORDER BY e.created_at
        LOOP
          INSERT INTO sales (reseller_id, sold_on, created_at)
            VALUES (exit.reseller_id, exit.exited_on, exit.created_at) RETURNING id INTO new_sale;
          INSERT INTO sale_lines (sale_id, product_id, sale_price)
            VALUES (new_sale, exit.product_id, NULL) RETURNING id INTO new_line;
          UPDATE stock_exits SET sale_line_id = new_line WHERE id = exit.id;
        END LOOP;
      END $$`);
    await q.query(
      `ALTER TABLE stock_exits ADD CONSTRAINT stock_exits_sold_has_sale CHECK (reason <> 'sold' OR sale_line_id IS NOT NULL)`,
    );
  }

  async down(q: QueryRunner): Promise<void> {
    // The migrated Sales stay; only the rule is lifted.
    await q.query(`ALTER TABLE stock_exits DROP CONSTRAINT stock_exits_sold_has_sale`);
  }
}
