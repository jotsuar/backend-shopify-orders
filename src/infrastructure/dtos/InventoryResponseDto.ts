import { ApiProperty } from '@nestjs/swagger';

export class InventoryResponseDto {
  @ApiProperty({ example: 'uuid-5678' })
  id: string;

  @ApiProperty({ example: 'BOX_SMALL' })
  code: string;

  @ApiProperty({ example: 'Caja pequeña' })
  materialName: string;

  @ApiProperty({ example: 100 })
  stock: number;
}
