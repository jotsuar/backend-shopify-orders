import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  OneToMany,
} from 'typeorm';
import { OrderStatus } from '../../../domain/order/OrderStatus.enum';
import { OrderMaterialOrmEntity } from './OrderMaterialOrmEntity';

@Entity('orders')
export class OrderOrmEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'shopify_order_id', unique: true })
  shopifyOrderId: string;

  @Column({ type: 'enum', enum: OrderStatus, default: OrderStatus.PENDING })
  status: OrderStatus;

  @Column({ type: 'jsonb', default: '[]' })
  items: { productId: string; quantity: number; isFragile: boolean }[];

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;

  @OneToMany(() => OrderMaterialOrmEntity, (om) => om.order, { cascade: true })
  orderMaterials: OrderMaterialOrmEntity[];
}
