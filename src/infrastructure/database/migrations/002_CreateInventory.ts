import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateInventory1700000000002 implements MigrationInterface {
  name = 'CreateInventory1700000000002';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "inventory" (
        "id"            UUID NOT NULL DEFAULT gen_random_uuid(),
        "code"          VARCHAR NOT NULL,
        "material_name" VARCHAR NOT NULL,
        "stock"         INTEGER NOT NULL DEFAULT 0,
        CONSTRAINT "UQ_inventory_code" UNIQUE ("code"),
        CONSTRAINT "PK_inventory" PRIMARY KEY ("id")
      )
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "inventory"`);
  }
}
