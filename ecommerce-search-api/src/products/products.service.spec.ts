import { ProductsService } from './products.service';

describe('ProductsService (mocked Prisma)', () => {
  function makeService() {
    const prisma = {
      product: {
        findMany: jest.fn().mockResolvedValue([{ id: 'p1', name: 'Headphones' }]),
        count: jest.fn().mockResolvedValue(1),
        findUnique: jest.fn().mockResolvedValue(null),
        create: jest.fn().mockResolvedValue({ id: 'p1', name: 'New' }),
        update: jest.fn().mockResolvedValue({ id: 'p1', name: 'Updated' }),
      },
      category: {
        findMany: jest.fn().mockResolvedValue([]),
        findUnique: jest.fn().mockResolvedValue({ id: 'c1', name: 'Electronics' }),
      },
    } as any;
    return { service: new ProductsService(prisma), prisma };
  }

  it('lists products with pagination metadata', async () => {
    const { service } = makeService();
    const result = await service.list(2, 10);
    expect(result.page).toBe(2);
    expect(result.pages).toBe(1);
    expect(result.items).toHaveLength(1);
  });

  it('throws NotFound for a missing product', async () => {
    const { service } = makeService();
    await expect(service.getById('missing')).rejects.toThrow('Product not found');
  });

  it('refuses to create a product with an unknown category', async () => {
    const { service, prisma } = makeService();
    prisma.category.findUnique.mockResolvedValue(null);
    await expect(
      service.create({ categoryId: 'nope' } as any),
    ).rejects.toThrow('Category not found');
    expect(prisma.product.create).not.toHaveBeenCalled();
  });

  it('creates a product when the category exists', async () => {
    const { service, prisma } = makeService();
    await service.create({ categoryId: 'c1', name: 'New' } as any);
    expect(prisma.product.create).toHaveBeenCalled();
  });
});
