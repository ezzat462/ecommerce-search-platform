import { OrdersService } from './orders.service';

describe('OrdersService — transaction & stock logic (mocked Prisma)', () => {
  function makeService(cartItems: any[]) {
    const tx = {
      cartItem: {
        findMany: jest.fn().mockResolvedValue(cartItems),
        deleteMany: jest.fn().mockResolvedValue({ count: cartItems.length }),
      },
      order: {
        create: jest.fn().mockImplementation(async ({ data }: any) => ({
          id: 'order-1',
          ...data,
          items: data.items.create,
        })),
      },
      product: { update: jest.fn().mockResolvedValue({}) },
    };
    const prisma = { $transaction: jest.fn((cb: any) => cb(tx)) } as any;
    return { service: new OrdersService(prisma), prisma, tx };
  }

  const headphones = { productId: 'p1', quantity: 2, product: { name: 'Headphones', price: 50, stock: 5 } };
  const mouse = { productId: 'p2', quantity: 1, product: { name: 'Mouse', price: 25, stock: 10 } };

  it('creates an order, decrements stock and clears the cart', async () => {
    const { service, tx } = makeService([headphones, mouse]);
    const order = await service.createOrder('user-1');
    expect(order.total).toBe(125);
    expect(tx.product.update).toHaveBeenCalledWith({
      where: { id: 'p1' },
      data: { stock: { decrement: 2 } },
    });
    expect(tx.product.update).toHaveBeenCalledWith({
      where: { id: 'p2' },
      data: { stock: { decrement: 1 } },
    });
    expect(tx.cartItem.deleteMany).toHaveBeenCalledWith({ where: { userId: 'user-1' } });
  });

  it('refuses an empty cart', async () => {
    const { service, tx } = makeService([]);
    await expect(service.createOrder('user-1')).rejects.toThrow('Cart is empty');
    expect(tx.order.create).not.toHaveBeenCalled();
  });

  it('refuses when stock is insufficient and creates nothing', async () => {
    const outOfStock = { productId: 'p1', quantity: 10, product: { name: 'Headphones', price: 50, stock: 2 } };
    const { service, tx } = makeService([outOfStock]);
    await expect(service.createOrder('user-1')).rejects.toThrow('Not enough stock');
    expect(tx.order.create).not.toHaveBeenCalled();
    expect(tx.product.update).not.toHaveBeenCalled();
  });
});
