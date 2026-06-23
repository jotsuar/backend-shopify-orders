export class OrderItem {
  constructor(
    readonly productId: string,
    readonly quantity: number,
    readonly isFragile: boolean,
  ) {
    if (quantity <= 0) {
      throw new Error('OrderItem quantity must be greater than 0');
    }
  }
}
