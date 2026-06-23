import { ApiProperty } from '@nestjs/swagger';
import { OrderStatus } from '../../domain/order/OrderStatus.enum';

export class OrderItemResponseDto {
  @ApiProperty({ example: 'prod-123' })
  productId: string;

  @ApiProperty({ example: 2 })
  quantity: number;

  @ApiProperty({ example: false })
  isFragile: boolean;
}

export class OrderMaterialResponseDto {
  @ApiProperty({ example: 'BOX_SMALL' })
  materialCode: string;

  @ApiProperty({ example: 1 })
  quantity: number;
}

export class OrderResponseDto {
  @ApiProperty({ example: 'uuid-1234' })
  id: string;

  @ApiProperty({ example: '987654321' })
  shopifyOrderId: string;

  @ApiProperty({ enum: OrderStatus, example: OrderStatus.PROCESSED })
  status: OrderStatus;

  @ApiProperty({ type: [OrderItemResponseDto] })
  items: OrderItemResponseDto[];

  @ApiProperty({ example: '2026-06-22T10:00:00.000Z' })
  createdAt: Date;

  @ApiProperty({ type: [OrderMaterialResponseDto], required: false })
  orderMaterials?: OrderMaterialResponseDto[];
}

export class PaginatedOrdersResponseDto {
  @ApiProperty({ type: [OrderResponseDto] })
  data: OrderResponseDto[];

  @ApiProperty({ example: 42 })
  total: number;

  @ApiProperty({ example: 1 })
  page: number;

  @ApiProperty({ example: 20 })
  limit: number;
}
