import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BullModule } from '@nestjs/bullmq';

import { OrderOrmEntity } from './infrastructure/database/entities/OrderOrmEntity';
import { InventoryOrmEntity } from './infrastructure/database/entities/InventoryOrmEntity';
import { OrderMaterialOrmEntity } from './infrastructure/database/entities/OrderMaterialOrmEntity';

import { TypeOrmOrderRepository } from './infrastructure/repositories/TypeOrmOrderRepository';
import { TypeOrmInventoryRepository } from './infrastructure/repositories/TypeOrmInventoryRepository';
import { ORDER_REPOSITORY } from './domain/order/order.repository.interface';
import { INVENTORY_REPOSITORY } from './domain/inventory/inventory.repository.interface';

import { ReceiveShopifyOrderUseCase, ORDERS_QUEUE } from './application/use-cases/ReceiveShopifyOrderUseCase';
import { ProcessOrderUseCase } from './application/use-cases/ProcessOrderUseCase';
import { OrderProcessorWorker } from './application/workers/OrderProcessorWorker';

import { WebhookController } from './infrastructure/controllers/WebhookController';
import { OrdersController } from './infrastructure/controllers/OrdersController';
import { InventoryController } from './infrastructure/controllers/InventoryController';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),

    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        type: 'postgres',
        host: config.get<string>('POSTGRES_HOST', 'localhost'),
        port: config.get<number>('POSTGRES_PORT', 5432),
        database: config.get<string>('POSTGRES_DB'),
        username: config.get<string>('POSTGRES_USER'),
        password: config.get<string>('POSTGRES_PASSWORD'),
        entities: [OrderOrmEntity, InventoryOrmEntity, OrderMaterialOrmEntity],
        migrations: [__dirname + '/infrastructure/database/migrations/*{.ts,.js}'],
        synchronize: false,
      }),
    }),

    TypeOrmModule.forFeature([OrderOrmEntity, InventoryOrmEntity, OrderMaterialOrmEntity]),

    BullModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        connection: {
          host: config.get<string>('REDIS_HOST', 'localhost'),
          port: config.get<number>('REDIS_PORT', 6379),
        },
      }),
    }),

    BullModule.registerQueue({ name: ORDERS_QUEUE }),
  ],
  controllers: [WebhookController, OrdersController, InventoryController],
  providers: [
    { provide: ORDER_REPOSITORY, useClass: TypeOrmOrderRepository },
    { provide: INVENTORY_REPOSITORY, useClass: TypeOrmInventoryRepository },
    ReceiveShopifyOrderUseCase,
    ProcessOrderUseCase,
    OrderProcessorWorker,
  ],
})
export class AppModule {}
