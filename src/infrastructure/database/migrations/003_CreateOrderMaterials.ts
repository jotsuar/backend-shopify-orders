import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateOrderMaterials1700000000003 implements MigrationInterface {
  name = 'CreateOrderMaterials1700000000003';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "order_materials" (
        "id"            UUID NOT NULL DEFAULT gen_random_uuid(),
        "order_id"      UUID NOT NULL,
        "material_code" VARCHAR NOT NULL,
        "quantity"      INTEGER NOT NULL,
        CONSTRAINT "PK_order_materials" PRIMARY KEY ("id"),
        CONSTRAINT "FK_order_materials_order"
          FOREIGN KEY ("order_id") REFERENCES "orders"("id") ON DELETE CASCADE
      )
    `);

    await queryRunner.query(`
      CREATE INDEX "IDX_order_materials_order_id" ON "order_materials" ("order_id")
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX "IDX_order_materials_order_id"`);
    await queryRunner.query(`DROP TABLE "order_materials"`);
  }
}
