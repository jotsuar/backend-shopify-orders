import { Inject, Injectable, Logger } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import type { IOrderRepository } from '../../domain/order/order.repository.interface';
import { ORDER_REPOSITORY } from '../../domain/order/order.repository.interface';
import { Order } from '../../domain/order/Order.entity';
import { OrderItem } from '../../domain/order/OrderItem.value-object';

export interface ShopifyOrderPayload {
  id: string | number;
  line_items: {
    product_id: string | number;
    quantity: number;
    properties?: { name: string; value: string }[];
  }[];
}

export const ORDERS_QUEUE = 'orders-queue';

@Injectable()
export class ReceiveShopifyOrderUseCase {
  private readonly logger = new Logger(ReceiveShopifyOrderUseCase.name);

  constructor(
    @Inject(ORDER_REPOSITORY)
    private readonly orderRepository: IOrderRepository,
    @InjectQueue(ORDERS_QUEUE)
    private readonly ordersQueue: Queue,
  ) {}

  async execute(payload: ShopifyOrderPayload): Promise<{ queued: boolean }> {
    const shopifyOrderId = String(payload.id);

    const existing = await this.orderRepository.findByShopifyId(shopifyOrderId);
    if (existing) {
      this.logger.log(`Order ${shopifyOrderId} already exists — skipping`);
      return { queued: false };
    }

    const items = payload.line_items.map(
      (li) =>
        new OrderItem(
          String(li.product_id),
          li.quantity,
          li.properties?.some(
            (p) => p.name === 'fragile' && p.value === 'true',
          ) ?? false,
        ),
    );

    const order = Order.create(shopifyOrderId, items);
    await this.orderRepository.save(order);

    await this.ordersQueue.add('process-order', { orderId: order.id }, {
      attempts: 3,
      backoff: { type: 'exponential', delay: 2000 },
    });

    this.logger.log(`Order ${shopifyOrderId} received and queued (id: ${order.id})`);
    return { queued: true };
  }
}
