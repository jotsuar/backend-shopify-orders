import { Controller, Get, Inject } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import type { IInventoryRepository } from '../../domain/inventory/inventory.repository.interface';
import { INVENTORY_REPOSITORY } from '../../domain/inventory/inventory.repository.interface';
import { InventoryResponseDto } from '../dtos/InventoryResponseDto';

@ApiTags('inventory')
@Controller('inventory')
export class InventoryController {
  constructor(
    @Inject(INVENTORY_REPOSITORY)
    private readonly inventoryRepository: IInventoryRepository,
  ) {}

  @Get()
  @ApiOperation({
    summary: 'Get inventory status',
    description: 'Returns all packaging materials with current stock levels.',
  })
  @ApiResponse({
    status: 200,
    description: 'List of all materials with stock',
    type: [InventoryResponseDto],
  })
  async findAll(): Promise<InventoryResponseDto[]> {
    const materials = await this.inventoryRepository.findAll();
    return materials.map((m) => ({
      id: m.id,
      code: m.code,
      materialName: m.materialName,
      stock: m.stock,
    }));
  }
}
