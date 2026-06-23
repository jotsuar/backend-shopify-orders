import { Order } from './Order.entity';
import { OrderItem } from './OrderItem.value-object';
import { OrderStatus } from './OrderStatus.enum';

const makeItems = (count: number, isFragile = false): OrderItem[] =>
  Array.from({ length: count }, (_, i) => new OrderItem(`prod-${i}`, 1, isFragile));

const makeMixed = (total: number, fragileCount: number): OrderItem[] => [
  ...Array.from({ length: fragileCount }, (_, i) => new OrderItem(`frag-${i}`, 1, true)),
  ...Array.from({ length: total - fragileCount }, (_, i) => new OrderItem(`norm-${i}`, 1, false)),
];

describe('Order.calculateRequiredMaterials()', () => {
  const codesOf = (order: Order) =>
    order.calculateRequiredMaterials().map((r) => r.materialCode);

  it('1 product, no fragile → BOX_SMALL, LABEL, TAPE', () => {
    const order = Order.create('shop-1', makeItems(1));
    expect(codesOf(order)).toEqual(
      expect.arrayContaining(['BOX_SMALL', 'LABEL', 'TAPE']),
    );
    expect(codesOf(order)).not.toContain('BOX_MEDIUM');
    expect(codesOf(order)).not.toContain('BOX_LARGE');
    expect(codesOf(order)).not.toContain('FILLER');
  });

  it('2 products, no fragile → BOX_SMALL, LABEL, TAPE', () => {
    const order = Order.create('shop-2', makeItems(2));
    expect(codesOf(order)).toEqual(
      expect.arrayContaining(['BOX_SMALL', 'LABEL', 'TAPE']),
    );
    expect(codesOf(order)).not.toContain('BOX_MEDIUM');
  });

  it('3 products, no fragile → BOX_MEDIUM, LABEL, TAPE', () => {
    const order = Order.create('shop-3', makeItems(3));
    expect(codesOf(order)).toEqual(
      expect.arrayContaining(['BOX_MEDIUM', 'LABEL', 'TAPE']),
    );
    expect(codesOf(order)).not.toContain('BOX_SMALL');
    expect(codesOf(order)).not.toContain('BOX_LARGE');
  });

  it('5 products, no fragile → BOX_MEDIUM, LABEL, TAPE', () => {
    const order = Order.create('shop-4', makeItems(5));
    expect(codesOf(order)).toEqual(
      expect.arrayContaining(['BOX_MEDIUM', 'LABEL', 'TAPE']),
    );
  });

  it('6 products, no fragile → BOX_LARGE, LABEL, TAPE', () => {
    const order = Order.create('shop-5', makeItems(6));
    expect(codesOf(order)).toEqual(
      expect.arrayContaining(['BOX_LARGE', 'LABEL', 'TAPE']),
    );
    expect(codesOf(order)).not.toContain('BOX_SMALL');
    expect(codesOf(order)).not.toContain('BOX_MEDIUM');
    expect(codesOf(order)).not.toContain('FILLER');
  });

  it('1 product, fragile → BOX_SMALL, LABEL, TAPE, FILLER', () => {
    const order = Order.create('shop-6', makeItems(1, true));
    expect(codesOf(order)).toEqual(
      expect.arrayContaining(['BOX_SMALL', 'LABEL', 'TAPE', 'FILLER']),
    );
  });

  it('4 products, 1 fragile → BOX_MEDIUM, LABEL, TAPE, FILLER', () => {
    const order = Order.create('shop-7', makeMixed(4, 1));
    expect(codesOf(order)).toEqual(
      expect.arrayContaining(['BOX_MEDIUM', 'LABEL', 'TAPE', 'FILLER']),
    );
    expect(codesOf(order)).not.toContain('BOX_SMALL');
  });

  it('marks order as PROCESSED', () => {
    const order = Order.create('shop-8', makeItems(1));
    expect(order.status).toBe(OrderStatus.PENDING);
    order.markAsProcessed();
    expect(order.status).toBe(OrderStatus.PROCESSED);
  });

  it('marks order as FAILED', () => {
    const order = Order.create('shop-9', makeItems(1));
    order.markAsFailed();
    expect(order.status).toBe(OrderStatus.FAILED);
  });
});
