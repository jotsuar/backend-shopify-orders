import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { QueryRunner, Repository } from 'typeorm';
import type {
  IOrderRepository,
  OrderFilters,
  PaginatedOrders,
} from '../../domain/order/order.repository.interface';
import { Order } from '../../domain/order/Order.entity';
import { OrderItem } from '../../domain/order/OrderItem.value-object';
import { OrderOrmEntity } from '../database/entities/OrderOrmEntity';
import { OrderStatus } from '../../domain/order/OrderStatus.enum';

@Injectable()
export class TypeOrmOrderRepository implements IOrderRepository {
  constructor(
    @InjectRepository(OrderOrmEntity)
    private readonly repo: Repository<OrderOrmEntity>,
  ) {}

  async save(order: Order, queryRunner?: QueryRunner): Promise<Order> {
    const orm = this.toOrm(order);
    const manager = queryRunner ? queryRunner.manager : this.repo.manager;
    const saved = await manager.save(OrderOrmEntity, orm);
    return this.toDomain(saved);
  }

  async findByShopifyId(shopifyOrderId: string): Promise<Order | null> {
    const orm = await this.repo.findOne({ where: { shopifyOrderId } });
    return orm ? this.toDomain(orm) : null;
  }

  async findById(id: string): Promise<Order | null> {
    const orm = await this.repo.findOne({ where: { id } });
    return orm ? this.toDomain(orm) : null;
  }

  async findAll(filters: OrderFilters): Promise<PaginatedOrders> {
    const page = filters.page ?? 1;
    const limit = filters.limit ?? 20;

    const qb = this.repo
      .createQueryBuilder('o')
      .leftJoinAndSelect('o.orderMaterials', 'om')
      .orderBy('o.createdAt', 'DESC')
      .skip((page - 1) * limit)
      .take(limit);

    if (filters.status) {
      qb.where('o.status = :status', { status: filters.status });
    }

    const [data, total] = await qb.getManyAndCount();

    return {
      data: data.map((orm) => ({
        order: this.toDomain(orm),
        materials: (orm.orderMaterials ?? []).map((om) => ({
          materialCode: om.materialCode,
          quantity: om.quantity,
        })),
      })),
      total,
      page,
      limit,
    };
  }

  private toOrm(order: Order): OrderOrmEntity {
    const orm = new OrderOrmEntity();
    orm.id = order.id;
    orm.shopifyOrderId = order.shopifyOrderId;
    orm.status = order.status as OrderStatus;
    orm.items = order.items.map((i) => ({
      productId: i.productId,
      quantity: i.quantity,
      isFragile: i.isFragile,
    }));
    orm.createdAt = order.createdAt;
    return orm;
  }

  private toDomain(orm: OrderOrmEntity): Order {
    const items = orm.items.map(
      (i) => new OrderItem(i.productId, i.quantity, i.isFragile),
    );
    return new Order(orm.id, orm.shopifyOrderId, orm.status, items, orm.createdAt);
  }
}
