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
    const mockPayment = {
      chargeMockCard: jest
        .fn()
        .mockResolvedValue({ transactionId: 'MOCK-TEST-123' }),
    };
    return {
      service: new OrdersService(prisma, mockPayment as any),
      prisma,
      tx,
      mockPayment,
    };
  }

  const headphones = { productId: 'p1', quantity: 2, product: { name: 'Headphones', price: 50, stock: 5 } };
  const mouse = { productId: 'p2', quantity: 1, product: { name: 'Mouse', price: 25, stock: 10 } };

  it('stores the shipping details on the order', async () => {
    const { service, tx } = makeService([mouse]);
    await service.createOrder('user-1', {
      paymentMethod: 'COD',
      shippingAddress: ' 12 Tahrir St ',
      shippingCity: 'Cairo',
      shippingPhone: '01012345678',
    });
    const data = tx.order.create.mock.calls[0][0].data;
    expect(data.shippingAddress).toBe('12 Tahrir St');
    expect(data.shippingCity).toBe('Cairo');
    expect(data.shippingPhone).toBe('01012345678');
  });

  it('still works with no shipping details (old clients)', async () => {
    const { service, tx } = makeService([mouse]);
    await service.createOrder('user-1');
    const data = tx.order.create.mock.calls[0][0].data;
    expect(data.shippingAddress).toBeNull();
  });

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

  it('creates a COD order as PENDING without charging anything', async () => {
    const { service, tx, mockPayment } = makeService([headphones, mouse]);
    const order = await service.createOrder('user-1', { paymentMethod: 'COD' });
    expect(order.paymentMethod).toBe('COD');
    expect(order.paymentStatus).toBe('PENDING');
    expect(order.status).toBe('PENDING');
    expect(order.transactionId).toBeNull();
    expect(mockPayment.chargeMockCard).not.toHaveBeenCalled();
  });

  it('creates a mock-card order as PAID with a fake transaction id', async () => {
    const { service, tx, mockPayment } = makeService([headphones, mouse]);
    const order = await service.createOrder('user-1', {
      paymentMethod: 'MOCK_CARD',
      cardLast4: '4242',
    });
    expect(mockPayment.chargeMockCard).toHaveBeenCalledWith(125);
    expect(order.paymentMethod).toBe('MOCK_CARD');
    expect(order.paymentStatus).toBe('PAID');
    expect(order.status).toBe('PAID');
    expect(order.transactionId).toBe('MOCK-TEST-123');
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
