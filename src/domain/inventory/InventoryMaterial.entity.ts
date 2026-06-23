export class InsufficientStockError extends Error {
  constructor(materialCode: string, required: number, available: number) {
    super(
      `Insufficient stock for ${materialCode}: required ${required}, available ${available}`,
    );
    this.name = 'InsufficientStockError';
  }
}

export class InventoryMaterial {
  constructor(
    readonly id: string,
    readonly code: string,
    readonly materialName: string,
    private _stock: number,
  ) {}

  get stock(): number {
    return this._stock;
  }

  hasStock(quantity: number): boolean {
    return this._stock >= quantity;
  }

  deduct(quantity: number): void {
    if (!this.hasStock(quantity)) {
      throw new InsufficientStockError(this.code, quantity, this._stock);
    }
    this._stock -= quantity;
  }
}
