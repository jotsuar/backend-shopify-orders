import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BullModule } from '@nestjs/bullmq';
import request from 'supertest';
import { DataSource } from 'typeorm';

import { OrderOrmEntity } from '../src/infrastructure/database/entities/OrderOrmEntity';
import { InventoryOrmEntity } from '../src/infrastructure/database/entities/InventoryOrmEntity';
import { OrderMaterialOrmEntity } from '../src/infrastructure/database/entities/OrderMaterialOrmEntity';

import { TypeOrmOrderRepository } from '../src/infrastructure/repositories/TypeOrmOrderRepository';
import { TypeOrmInventoryRepository } from '../src/infrastructure/repositories/TypeOrmInventoryRepository';
import { ORDER_REPOSITORY } from '../src/domain/order/order.repository.interface';
import { INVENTORY_REPOSITORY } from '../src/domain/inventory/inventory.repository.interface';

import { ReceiveShopifyOrderUseCase, ORDERS_QUEUE } from '../src/application/use-cases/ReceiveShopifyOrderUseCase';
import { ProcessOrderUseCase } from '../src/application/use-cases/ProcessOrderUseCase';
import { OrderProcessorWorker } from '../src/application/workers/OrderProcessorWorker';
import { WebhookController } from '../src/infrastructure/controllers/WebhookController';
import { OrdersController } from '../src/infrastructure/controllers/OrdersController';
import { InventoryController } from '../src/infrastructure/controllers/InventoryController';
import { ConfigModule } from '@nestjs/config';
import { OrderStatus } from '../src/domain/order/OrderStatus.enum';

const DB_CONFIG = {
  type: 'postgres' as const,
  host: process.env.POSTGRES_HOST ?? 'localhost',
  port: Number(process.env.POSTGRES_PORT ?? 5433),
  database: process.env.POSTGRES_DB ?? 'shopify_orders',
  username: process.env.POSTGRES_USER ?? 'shopify_user',
  password: process.env.POSTGRES_PASSWORD ?? 'shopify_pass',
  entities: [OrderOrmEntity, InventoryOrmEntity, OrderMaterialOrmEntity],
  synchronize: true,
};

const SEED_INVENTORY = [
  { code: 'BOX_SMALL',  materialName: 'Caja pequeña',          stock: 10 },
  { code: 'BOX_MEDIUM', materialName: 'Caja mediana',           stock: 5  },
  { code: 'BOX_LARGE',  materialName: 'Caja grande',            stock: 2  },
  { code: 'LABEL',      materialName: 'Etiqueta',               stock: 50 },
  { code: 'TAPE',       materialName: 'Cinta',                  stock: 50 },
  { code: 'FILLER',     materialName: 'Material de protección', stock: 3  },
];

async function seedInventory(dataSource: DataSource) {
  for (const item of SEED_INVENTORY) {
    await dataSource.query(
      `INSERT INTO inventory (code, material_name, stock)
       VALUES ($1, $2, $3)
       ON CONFLICT (code) DO UPDATE SET stock = $3`,
      [item.code, item.materialName, item.stock],
    );
  }
}

async function clearTables(dataSource: DataSource) {
  await dataSource.query('TRUNCATE TABLE order_materials, orders, inventory RESTART IDENTITY CASCADE');
}

describe('Orders Integration (e2e)', () => {
  let app: INestApplication;
  let dataSource: DataSource;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({ isGlobal: true }),
        TypeOrmModule.forRoot(DB_CONFIG),
        TypeOrmModule.forFeature([OrderOrmEntity, InventoryOrmEntity, OrderMaterialOrmEntity]),
        BullModule.forRoot({ connection: { host: process.env.REDIS_HOST ?? 'localhost', port: 6379 } }),
        BullModule.registerQueue({ name: ORDERS_QUEUE }),
      ],
      controllers: [WebhookController, OrdersController, InventoryController],
      providers: [
        { provide: ORDER_REPOSITORY, useClass: TypeOrmOrderRepository },
        { provide: INVENTORY_REPOSITORY, useClass: TypeOrmInventoryRepository },
        ReceiveShopifyOrderUseCase,
        ProcessOrderUseCase,
        // OrderProcessorWorker intentionally omitted — tests call ProcessOrderUseCase
        // directly; leaving the worker registered would consume jobs from Redis
        // concurrently and cause double-deductions.
      ],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.setGlobalPrefix('api');
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
    await app.init();

    dataSource = moduleFixture.get<DataSource>(DataSource);
  });

  afterAll(async () => {
    await clearTables(dataSource);
    await app.close();
  });

  beforeEach(async () => {
    await clearTables(dataSource);
    await seedInventory(dataSource);
  });

  // ─── HU1: Idempotencia ───────────────────────────────────────────────────
  describe('HU1 — Webhook reception (idempotency)', () => {
    it('POST /api/webhooks/shopify → 200 OK, queued: true on first call', async () => {
      const payload = {
        id: 'order-idem-001',
        line_items: [{ product_id: 'p1', quantity: 1 }],
      };

      const res = await request(app.getHttpServer())
        .post('/api/webhooks/shopify')
        .send(payload)
        .expect(200);

      expect(res.body.ok).toBe(true);
      expect(res.body.queued).toBe(true);
    });

    it('POST /api/webhooks/shopify → queued: false on duplicate', async () => {
      const payload = {
        id: 'order-idem-002',
        line_items: [{ product_id: 'p1', quantity: 1 }],
      };

      await request(app.getHttpServer()).post('/api/webhooks/shopify').send(payload).expect(200);
      const res = await request(app.getHttpServer()).post('/api/webhooks/shopify').send(payload).expect(200);

      expect(res.body.queued).toBe(false);
    });
  });

  // ─── HU3+HU4: Cálculo y descuento de inventario ──────────────────────────
  describe('HU3+HU4 — Order processing & inventory deduction', () => {
    it('processes an order (2 items): deducts BOX_SMALL, LABEL, TAPE', async () => {
      const shopifyId = 'order-proc-001';
      const payload = {
        id: shopifyId,
        line_items: [
          { product_id: 'p1', quantity: 1 },
          { product_id: 'p2', quantity: 1 },
        ],
      };

      await request(app.getHttpServer()).post('/api/webhooks/shopify').send(payload).expect(200);

      // Process synchronously via use case (bypass queue for test)
      const processUseCase = app.get(ProcessOrderUseCase);
      const orderRow = await dataSource.query(
        `SELECT id FROM orders WHERE shopify_order_id = $1`,
        [shopifyId],
      );
      await processUseCase.execute(orderRow[0].id);

      const inventoryAfter = await dataSource.query(
        `SELECT code, stock FROM inventory ORDER BY code`,
      );
      const map = Object.fromEntries(inventoryAfter.map((r: { code: string; stock: number }) => [r.code, r.stock]));

      expect(map['BOX_SMALL']).toBe(9);
      expect(map['LABEL']).toBe(49);
      expect(map['TAPE']).toBe(49);
      expect(map['BOX_MEDIUM']).toBe(5);
      expect(map['BOX_LARGE']).toBe(2);

      const order = await dataSource.query(
        `SELECT status FROM orders WHERE shopify_order_id = $1`,
        [shopifyId],
      );
      expect(order[0].status).toBe(OrderStatus.PROCESSED);
    });

    it('processes a fragile order: deducts FILLER', async () => {
      const shopifyId = 'order-fragile-001';
      const payload = {
        id: shopifyId,
        line_items: [
          {
            product_id: 'p1',
            quantity: 1,
            properties: [{ name: 'fragile', value: 'true' }],
          },
        ],
      };

      await request(app.getHttpServer()).post('/api/webhooks/shopify').send(payload).expect(200);

      const processUseCase = app.get(ProcessOrderUseCase);
      const orderRow = await dataSource.query(
        `SELECT id FROM orders WHERE shopify_order_id = $1`,
        [shopifyId],
      );
      await processUseCase.execute(orderRow[0].id);

      const fillerRow = await dataSource.query(`SELECT stock FROM inventory WHERE code = 'FILLER'`);
      expect(fillerRow[0].stock).toBe(2);

      const mats = await dataSource.query(
        `SELECT material_code FROM order_materials WHERE order_id = $1`,
        [orderRow[0].id],
      );
      const codes = mats.map((m: { material_code: string }) => m.material_code);
      expect(codes).toContain('FILLER');
    });

    it('marks order FAILED when stock is insufficient — no partial deduction', async () => {
      // Drain BOX_LARGE stock to 0
      await dataSource.query(`UPDATE inventory SET stock = 0 WHERE code = 'BOX_LARGE'`);

      const shopifyId = 'order-fail-001';
      const payload = {
        id: shopifyId,
        line_items: Array.from({ length: 6 }, (_, i) => ({ product_id: `p${i}`, quantity: 1 })),
      };

      await request(app.getHttpServer()).post('/api/webhooks/shopify').send(payload).expect(200);

      const processUseCase = app.get(ProcessOrderUseCase);
      const orderRow = await dataSource.query(
        `SELECT id FROM orders WHERE shopify_order_id = $1`,
        [shopifyId],
      );

      await expect(processUseCase.execute(orderRow[0].id)).rejects.toThrow();

      const order = await dataSource.query(
        `SELECT status FROM orders WHERE shopify_order_id = $1`,
        [shopifyId],
      );
      expect(order[0].status).toBe(OrderStatus.FAILED);

      // No materials were deducted (transaction rolled back)
      const labelRow = await dataSource.query(`SELECT stock FROM inventory WHERE code = 'LABEL'`);
      expect(labelRow[0].stock).toBe(50);
    });
  });

  // ─── HU5: Panel operativo ─────────────────────────────────────────────────
  describe('HU5 — Operational panel endpoints', () => {
    it('GET /api/orders → 200 with pagination', async () => {
      const res = await request(app.getHttpServer()).get('/api/orders').expect(200);
      expect(res.body).toHaveProperty('data');
      expect(res.body).toHaveProperty('total');
      expect(res.body).toHaveProperty('page');
      expect(Array.isArray(res.body.data)).toBe(true);
    });

    it('GET /api/orders?status=PENDING → only PENDING orders', async () => {
      const payload = {
        id: 'order-filter-001',
        line_items: [{ product_id: 'p1', quantity: 1 }],
      };
      await request(app.getHttpServer()).post('/api/webhooks/shopify').send(payload);

      const res = await request(app.getHttpServer()).get('/api/orders?status=PENDING').expect(200);
      expect(res.body.data.every((o: { status: string }) => o.status === 'PENDING')).toBe(true);
    });

    it('GET /api/inventory → 200 with all 6 materials', async () => {
      const res = await request(app.getHttpServer()).get('/api/inventory').expect(200);
      expect(Array.isArray(res.body)).toBe(true);
      expect(res.body.length).toBe(6);
      const codes = res.body.map((m: { code: string }) => m.code);
      expect(codes).toContain('BOX_SMALL');
      expect(codes).toContain('FILLER');
    });

    it('GET /api/webhooks/shopify → 400 on invalid payload', async () => {
      await request(app.getHttpServer())
        .post('/api/webhooks/shopify')
        .send({ invalid: true })
        .expect(400);
    });
  });
});
