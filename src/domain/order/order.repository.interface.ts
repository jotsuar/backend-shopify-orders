import { QueryRunner } from 'typeorm';
import { Order } from './Order.entity';
import { OrderStatus } from './OrderStatus.enum';

export interface OrderFilters {
  status?: OrderStatus;
  page?: number;
  limit?: number;
}

export interface OrderMaterialRecord {
  materialCode: string;
  quantity: number;
}

export interface OrderWithMaterials {
  order: Order;
  materials: OrderMaterialRecord[];
}

export interface PaginatedOrders {
  data: OrderWithMaterials[];
  total: number;
  page: number;
  limit: number;
}

export const ORDER_REPOSITORY = Symbol('IOrderRepository');

export interface IOrderRepository {
  save(order: Order, queryRunner?: QueryRunner): Promise<Order>;
  findByShopifyId(shopifyOrderId: string): Promise<Order | null>;
  findById(id: string): Promise<Order | null>;
  findAll(filters: OrderFilters): Promise<PaginatedOrders>;
}
