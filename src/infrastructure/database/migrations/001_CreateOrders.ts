import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateOrders1700000000001 implements MigrationInterface {
  name = 'CreateOrders1700000000001';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TYPE "public"."orders_status_enum" AS ENUM('PENDING', 'PROCESSED', 'FAILED')
    `);

    await queryRunner.query(`
      CREATE TABLE "orders" (
        "id"               UUID NOT NULL DEFAULT gen_random_uuid(),
        "shopify_order_id" VARCHAR NOT NULL,
        "status"           "public"."orders_status_enum" NOT NULL DEFAULT 'PENDING',
        "items"            JSONB NOT NULL DEFAULT '[]',
        "created_at"       TIMESTAMP NOT NULL DEFAULT now(),
        "updated_at"       TIMESTAMP NOT NULL DEFAULT now(),
        CONSTRAINT "UQ_orders_shopify_order_id" UNIQUE ("shopify_order_id"),
        CONSTRAINT "PK_orders" PRIMARY KEY ("id")
      )
    `);

    await queryRunner.query(`
      CREATE INDEX "IDX_orders_status" ON "orders" ("status")
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX "IDX_orders_status"`);
    await queryRunner.query(`DROP TABLE "orders"`);
    await queryRunner.query(`DROP TYPE "public"."orders_status_enum"`);
  }
}
