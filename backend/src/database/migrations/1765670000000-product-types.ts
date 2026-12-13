import type { MigrationInterface, QueryRunner } from 'typeorm';

export class ProductTypes1765670000000 implements MigrationInterface {
  name = 'ProductTypes1765670000000';

  async up(q: QueryRunner): Promise<void> {
    await q.query(`
      CREATE TABLE product_types (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        name text NOT NULL,
        disabled_at timestamptz,
        created_at timestamptz NOT NULL DEFAULT now()
      )`);
    await q.query(`CREATE UNIQUE INDEX product_types_name_key ON product_types (lower(name))`);
  }

  async down(q: QueryRunner): Promise<void> {
    await q.query(`DROP TABLE product_types`);
  }
}
