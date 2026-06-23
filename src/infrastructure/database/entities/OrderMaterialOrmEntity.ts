import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
  Index,
} from 'typeorm';
import { OrderOrmEntity } from './OrderOrmEntity';

@Entity('order_materials')
@Index(['orderId'])
export class OrderMaterialOrmEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'order_id' })
  orderId: string;

  @ManyToOne(() => OrderOrmEntity, (order) => order.orderMaterials)
  @JoinColumn({ name: 'order_id' })
  order: OrderOrmEntity;

  @Column({ name: 'material_code' })
  materialCode: string;

  @Column({ type: 'int' })
  quantity: number;
}
