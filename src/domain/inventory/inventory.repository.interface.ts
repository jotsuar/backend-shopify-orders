import { QueryRunner } from 'typeorm';
import { InventoryMaterial } from './InventoryMaterial.entity';

export const INVENTORY_REPOSITORY = Symbol('IInventoryRepository');

export interface IInventoryRepository {
  findAll(): Promise<InventoryMaterial[]>;
  findByCodes(codes: string[]): Promise<InventoryMaterial[]>;
  findByCodesWithLock(
    codes: string[],
    queryRunner: QueryRunner,
  ): Promise<InventoryMaterial[]>;
  saveMany(
    materials: InventoryMaterial[],
    queryRunner: QueryRunner,
  ): Promise<void>;
}
