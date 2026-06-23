import { Inject, Injectable, Logger } from '@nestjs/common';
import { DataSource } from 'typeorm';
import type { IOrderRepository } from '../../domain/order/order.repository.interface';
import { ORDER_REPOSITORY } from '../../domain/order/order.repository.interface';
import type { IInventoryRepository } from '../../domain/inventory/inventory.repository.interface';
import { INVENTORY_REPOSITORY } from '../../domain/inventory/inventory.repository.interface';
import { InsufficientStockError } from '../../domain/inventory/InventoryMaterial.entity';
import { OrderMaterialOrmEntity } from '../../infrastructure/database/entities/OrderMaterialOrmEntity';

@Injectable()
export class ProcessOrderUseCase {
  private readonly logger = new Logger(ProcessOrderUseCase.name);

  constructor(
    @Inject(ORDER_REPOSITORY)
    private readonly orderRepository: IOrderRepository,
    @Inject(INVENTORY_REPOSITORY)
    private readonly inventoryRepository: IInventoryRepository,
    private readonly dataSource: DataSource,
  ) {}

  async execute(orderId: string): Promise<void> {
    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      const order = await this.orderRepository.findById(orderId);
      if (!order) throw new Error(`Order ${orderId} not found`);

      const requirements = order.calculateRequiredMaterials();
      const codes = requirements.map((r) => r.materialCode);

      // Pessimistic lock — prevents race conditions on shared inventory
      const materials = await this.inventoryRepository.findByCodesWithLock(
        codes,
        queryRunner,
      );

      for (const req of requirements) {
        const material = materials.find((m) => m.code === req.materialCode);
        if (!material) throw new Error(`Material ${req.materialCode} not found`);
        material.deduct(req.quantity);
      }

      await this.inventoryRepository.saveMany(materials, queryRunner);

      const orderMaterials = requirements.map((req) => {
        const om = new OrderMaterialOrmEntity();
        om.orderId = orderId;
        om.materialCode = req.materialCode;
        om.quantity = req.quantity;
        return om;
      });
      await queryRunner.manager.save(OrderMaterialOrmEntity, orderMaterials);

      order.markAsProcessed();
      await this.orderRepository.save(order, queryRunner);

      await queryRunner.commitTransaction();
      this.logger.log(`Order ${orderId} processed successfully`);
    } catch (err) {
      await queryRunner.rollbackTransaction();

      if (err instanceof InsufficientStockError || err instanceof Error) {
        this.logger.warn(`Order ${orderId} failed: ${err.message}`);
        const order = await this.orderRepository.findById(orderId);
        if (order) {
          order.markAsFailed();
          await this.orderRepository.save(order);
        }
      }

      throw err;
    } finally {
      await queryRunner.release();
    }
  }
}
