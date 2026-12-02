import { SearchService } from './search.service';

describe('SearchService (pure helpers — no database needed)', () => {
  const service = new SearchService({} as any, { get: jest.fn(), set: jest.fn() } as any);

  const products = [
    { name: 'Wireless Headphones', description: 'Bluetooth over-ear headphones', rating: 4.5 },
    { name: 'Headphone Stand', description: 'A stand for your desk', rating: 4.9 },
    { name: 'Coffee Maker', description: 'Drip coffee maker', rating: 4.0 },
  ];

  it('ranks an exact title match above a partial match', () => {
    const ranked = service.rankProducts(products, 'headphones');
    expect(ranked[0].name).toBe('Wireless Headphones');
    expect(ranked[ranked.length - 1].name).toBe('Coffee Maker');
  });

  it('gives a higher relevance score to a title match than to a description-only match', () => {
    const titleMatch = service.computeRelevance(products[0], 'headphones');
    const descOnly = service.computeRelevance(
      { name: 'Desk Lamp', description: 'headphones not included', rating: 4.5 },
      'headphones',
    );
    expect(titleMatch).toBeGreaterThan(descOnly);
  });

  it('builds SQL with full-text search AND trigram similarity for a query', () => {
    const { sql, params } = service.buildSearchQuery({
      q: 'wireless headphones',
      sort: 'relevance',
      page: 1,
      limit: 20,
    });
    expect(sql).toContain('ts_rank');
    expect(sql).toContain('plainto_tsquery');
    expect(sql).toContain('similarity');
    expect(sql).toContain('ORDER BY relevance DESC');
    expect(params).toContain('wireless headphones');
  });

  it('matches Arabic queries with ILIKE and similarity on the Arabic columns', () => {
    const { sql, params } = service.buildSearchQuery({
      q: 'سماعات',
      sort: 'relevance',
      page: 1,
      limit: 20,
    });
    expect(sql).toContain('p."nameAr"');
    expect(sql).toContain('p."descriptionAr"');
    expect(sql).toContain("ILIKE '%' || $");
    expect(sql).toContain('similarity(p."nameAr"');
    expect(sql).toContain('similarity(p."descriptionAr"');
    expect(params).toContain('سماعات');
  });

  it('scores an Arabic name match in computeRelevance', () => {
    const score = service.computeRelevance(
      {
        name: 'Wireless Headphones',
        nameAr: 'سماعات لاسلكية بعزل الضوضاء',
        description: 'Bluetooth headphones',
        rating: 4.5,
      },
      'سماعات',
    );
    expect(score).toBeGreaterThan(0.7);
  });

  it('builds SQL with category and price filters and pagination', () => {
    const { sql, params } = service.buildSearchQuery({
      category: 'electronics',
      minPrice: 10,
      maxPrice: 100,
      sort: 'price_asc',
      page: 2,
      limit: 10,
    });
    expect(sql).toContain('c.slug = $');
    expect(sql).toContain('p.price >= $');
    expect(sql).toContain('p.price <= $');
    expect(sql).toContain('ORDER BY p.price ASC');
    expect(sql).toContain('LIMIT $');
    expect(params).toEqual(expect.arrayContaining(['electronics', 10, 100, 10, 10]));
  });

  it('returns an empty query as a rating-only ranking (no crash)', () => {
    expect(service.computeRelevance(products[0], '')).toBeCloseTo(0.9, 5);
  });
});
