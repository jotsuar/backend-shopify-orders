import { OrderItem } from './OrderItem.value-object';
import { OrderStatus } from './OrderStatus.enum';
import { MaterialRequirement } from './MaterialRequirement';

const MATERIAL_CODES = {
  BOX_SMALL: 'BOX_SMALL',
  BOX_MEDIUM: 'BOX_MEDIUM',
  BOX_LARGE: 'BOX_LARGE',
  LABEL: 'LABEL',
  TAPE: 'TAPE',
  FILLER: 'FILLER',
} as const;

export class Order {
  constructor(
    readonly id: string,
    readonly shopifyOrderId: string,
    private _status: OrderStatus,
    readonly items: OrderItem[],
    readonly createdAt: Date,
  ) {}

  get status(): OrderStatus {
    return this._status;
  }

  markAsProcessed(): void {
    this._status = OrderStatus.PROCESSED;
  }

  markAsFailed(): void {
    this._status = OrderStatus.FAILED;
  }

  calculateRequiredMaterials(): MaterialRequirement[] {
    const requirements: MaterialRequirement[] = [];

    const itemCount = this.items.length;

    if (itemCount <= 2) {
      requirements.push(new MaterialRequirement(MATERIAL_CODES.BOX_SMALL, 1));
    } else if (itemCount <= 5) {
      requirements.push(new MaterialRequirement(MATERIAL_CODES.BOX_MEDIUM, 1));
    } else {
      requirements.push(new MaterialRequirement(MATERIAL_CODES.BOX_LARGE, 1));
    }

    requirements.push(new MaterialRequirement(MATERIAL_CODES.LABEL, 1));
    requirements.push(new MaterialRequirement(MATERIAL_CODES.TAPE, 1));

    const hasFragileItem = this.items.some((item) => item.isFragile);
    if (hasFragileItem) {
      requirements.push(new MaterialRequirement(MATERIAL_CODES.FILLER, 1));
    }

    return requirements;
  }

  static create(shopifyOrderId: string, items: OrderItem[]): Order {
    return new Order(
      crypto.randomUUID(),
      shopifyOrderId,
      OrderStatus.PENDING,
      items,
      new Date(),
    );
  }
}
