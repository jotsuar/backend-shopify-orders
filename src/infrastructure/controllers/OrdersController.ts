import { Controller, Get, Inject, Query } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import type { IOrderRepository } from '../../domain/order/order.repository.interface';
import { ORDER_REPOSITORY } from '../../domain/order/order.repository.interface';
import { OrderFilterDto } from '../dtos/OrderFilterDto';
import { PaginatedOrdersResponseDto } from '../dtos/OrderResponseDto';

@ApiTags('orders')
@Controller('orders')
export class OrdersController {
  constructor(
    @Inject(ORDER_REPOSITORY)
    private readonly orderRepository: IOrderRepository,
  ) {}

  @Get()
  @ApiOperation({
    summary: 'List orders',
    description:
      'Returns a paginated list of orders. Each order includes consumed materials for traceability. Optionally filter by status.',
  })
  @ApiResponse({
    status: 200,
    description: 'Paginated list of orders with consumed materials',
    type: PaginatedOrdersResponseDto,
  })
  async findAll(@Query() filters: OrderFilterDto): Promise<PaginatedOrdersResponseDto> {
    const result = await this.orderRepository.findAll(filters);

    return {
      data: result.data.map(({ order, materials }) => ({
        id: order.id,
        shopifyOrderId: order.shopifyOrderId,
        status: order.status,
        items: order.items.map((i) => ({
          productId: i.productId,
          quantity: i.quantity,
          isFragile: i.isFragile,
        })),
        createdAt: order.createdAt,
        orderMaterials: materials,
      })),
      total: result.total,
      page: result.page,
      limit: result.limit,
    };
  }
}
