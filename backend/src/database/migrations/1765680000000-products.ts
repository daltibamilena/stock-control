import type { MigrationInterface, QueryRunner } from 'typeorm';

export class Products1765680000000 implements MigrationInterface {
  name = 'Products1765680000000';

  async up(q: QueryRunner): Promise<void> {
    // No ON DELETE CASCADE anywhere: what a Product refers to can't be deleted, only Disabled.
    await q.query(`
      CREATE TABLE products (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        reseller_id uuid NOT NULL REFERENCES accounts(id),
        name text NOT NULL,
        product_code text,
        supplier_id uuid NOT NULL REFERENCES suppliers(id),
        product_type_id uuid NOT NULL REFERENCES product_types(id),
        disabled_at timestamptz,
        created_at timestamptz NOT NULL DEFAULT now()
      )`);
    await q.query(`CREATE INDEX products_reseller_id_idx ON products (reseller_id)`);
    await q.query(`CREATE INDEX products_supplier_id_idx ON products (supplier_id)`);
    await q.query(`CREATE INDEX products_product_type_id_idx ON products (product_type_id)`);
  }

  async down(q: QueryRunner): Promise<void> {
    await q.query(`DROP TABLE products`);
  }
}
