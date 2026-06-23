import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsArray,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Min,
  ValidateNested,
} from 'class-validator';

class LineItemPropertyDto {
  @ApiProperty({ example: 'fragile' })
  @IsString()
  name: string;

  @ApiProperty({ example: 'true' })
  @IsString()
  value: string;
}

class LineItemDto {
  @ApiProperty({ example: '123456' })
  @IsString()
  @IsNotEmpty()
  product_id: string;

  @ApiProperty({ example: 2 })
  @IsNumber()
  @Min(1)
  quantity: number;

  @ApiProperty({ type: [LineItemPropertyDto], required: false })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => LineItemPropertyDto)
  properties?: LineItemPropertyDto[];
}

export class ShopifyWebhookDto {
  @ApiProperty({ example: '987654321', description: 'Shopify order ID' })
  @IsString()
  @IsNotEmpty()
  id: string;

  @ApiProperty({ type: [LineItemDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => LineItemDto)
  line_items: LineItemDto[];
}
