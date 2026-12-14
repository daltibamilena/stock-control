import type { MigrationInterface, QueryRunner } from 'typeorm';

export class SaleCustomer1765730000000 implements MigrationInterface {
  name = 'SaleCustomer1765730000000';

  async up(q: QueryRunner): Promise<void> {
    // Optional. No ON DELETE: a Customer with Sales can only be Disabled.
    await q.query(`ALTER TABLE sales ADD COLUMN customer_id uuid REFERENCES customers(id)`);
    await q.query(`CREATE INDEX sales_customer_id_idx ON sales (customer_id)`);
  }

  async down(q: QueryRunner): Promise<void> {
    await q.query(`ALTER TABLE sales DROP COLUMN customer_id`);
  }
}
