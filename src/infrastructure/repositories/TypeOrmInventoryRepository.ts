import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { QueryRunner, Repository } from 'typeorm';
import {
  IInventoryRepository,
} from '../../domain/inventory/inventory.repository.interface';
import { InventoryMaterial } from '../../domain/inventory/InventoryMaterial.entity';
import { InventoryOrmEntity } from '../database/entities/InventoryOrmEntity';

@Injectable()
export class TypeOrmInventoryRepository implements IInventoryRepository {
  constructor(
    @InjectRepository(InventoryOrmEntity)
    private readonly repo: Repository<InventoryOrmEntity>,
  ) {}

  async findAll(): Promise<InventoryMaterial[]> {
    const orms = await this.repo.find({ order: { code: 'ASC' } });
    return orms.map(this.toDomain);
  }

  async findByCodes(codes: string[]): Promise<InventoryMaterial[]> {
    const orms = await this.repo
      .createQueryBuilder('i')
      .where('i.code IN (:...codes)', { codes })
      .getMany();
    return orms.map(this.toDomain);
  }

  async findByCodesWithLock(
    codes: string[],
    queryRunner: QueryRunner,
  ): Promise<InventoryMaterial[]> {
    const orms = await queryRunner.manager
      .createQueryBuilder(InventoryOrmEntity, 'i')
      .where('i.code IN (:...codes)', { codes })
      .setLock('pessimistic_write')
      .getMany();
    return orms.map(this.toDomain);
  }

  async saveMany(
    materials: InventoryMaterial[],
    queryRunner: QueryRunner,
  ): Promise<void> {
    for (const m of materials) {
      await queryRunner.manager.update(InventoryOrmEntity, { code: m.code }, { stock: m.stock });
    }
  }

  private toDomain(orm: InventoryOrmEntity): InventoryMaterial {
    return new InventoryMaterial(orm.id, orm.code, orm.materialName, orm.stock);
  }
}
