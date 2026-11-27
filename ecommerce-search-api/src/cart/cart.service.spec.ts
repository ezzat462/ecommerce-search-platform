import { CartService } from './cart.service';

describe('CartService (mocked Prisma)', () => {
  function makeService(product: any) {
    const prisma = {
      cartItem: {
        findMany: jest.fn().mockResolvedValue([
          { productId: 'p1', quantity: 2, product: { price: 50 } },
          { productId: 'p2', quantity: 1, product: { price: 25.5 } },
        ]),
        upsert: jest.fn().mockResolvedValue({}),
      },
      product: { findUnique: jest.fn().mockResolvedValue(product) },
    } as any;
    return { service: new CartService(prisma), prisma };
  }

  it('calculates the cart total from price x quantity', async () => {
    const { service } = makeService({ id: 'p1', stock: 10 });
    const cart = await service.getCart('user-1');
    expect(cart.total).toBeCloseTo(125.5, 2);
  });

  it('refuses to add more than the available stock', async () => {
    const { service } = makeService({ id: 'p1', stock: 1 });
    await expect(service.addItem('user-1', { productId: 'p1', quantity: 5 })).rejects.toThrow(
      'Only 1 in stock',
    );
  });
});
