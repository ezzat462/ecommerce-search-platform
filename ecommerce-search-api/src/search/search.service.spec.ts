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

  describe('Arabic stemming (normalizeArabicWord / arabicStems)', () => {
    it('stems singular and plural to the same root', () => {
      expect(service.normalizeArabicWord('سماعة')).toBe('سماع');
      expect(service.normalizeArabicWord('سماعات')).toBe('سماع');
      expect(service.normalizeArabicWord('السماعات')).toBe('سماع');
      expect(service.normalizeArabicWord('لاسلكية')).toBe('لاسلكي');
      expect(service.normalizeArabicWord('ساعات')).toBe('ساع');
    });

    it('leaves words whose ون is part of the root untouched', () => {
      expect(service.normalizeArabicWord('تلفزيون')).toBe('تلفزيون');
    });

    it('leaves English words unchanged', () => {
      expect(service.normalizeArabicWord('headphones')).toBe('headphones');
    });

    it('arabicStems dedupes and ignores non-Arabic words', () => {
      expect(service.arabicStems('سماعة لاسلكية')).toEqual(['سماع', 'لاسلكي']);
      expect(service.arabicStems('سماعة سماعات')).toEqual(['سماع']);
      expect(service.arabicStems('wireless سماعات')).toEqual(['سماع']);
      expect(service.arabicStems('headphones')).toEqual([]);
    });
  });

  it('adds a stem branch so a singular Arabic query finds the plural', () => {
    const { sql, params } = service.buildSearchQuery({
      q: 'سماعة',
      sort: 'relevance',
      page: 1,
      limit: 20,
    });
    // the stem is bound as its own parameter ($2) and reused for the
    // ILIKE match and the rank contribution; the stored column is
    // normalised with translate() so hamza-less stems match too
    expect(params).toEqual(['سماعة', 'سماع', 20, 0]);
    expect(sql).toContain(
      "translate(p.\"nameAr\", 'أإآى', 'اااي') ILIKE '%' || $2 || '%'",
    );
    expect(sql).toContain(
      "similarity(translate(p.\"nameAr\", 'أإآى', 'اااي'), $2)",
    );
  });

  it('matches a hamza-less query against a stored word with hamza', () => {
    const { sql, params } = service.buildSearchQuery({
      q: 'راس',
      sort: 'relevance',
      page: 1,
      limit: 20,
    });
    // "راس" stems to itself; the stem branch normalises the stored
    // column with translate(), so it finds a stored "رأس"
    expect(params).toEqual(['راس', 'راس', 20, 0]);
    expect(sql).toContain(
      "translate(p.\"nameAr\", 'أإآى', 'اااي') ILIKE '%' || $2 || '%'",
    );
  });

  it('ranks a product with رأس first for the hamza-less query راس', () => {
    const products = [
      {
        name: 'Hoodie',
        nameAr: 'هودي بغطاء رأس',
        description: 'Warm hoodie',
        rating: 4.5,
      },
      {
        name: 'Coffee Maker',
        nameAr: 'ماكينة قهوة بالتنقيط',
        description: 'Drip coffee maker',
        rating: 4.0,
      },
    ];
    const ranked = service.rankProducts(products, 'راس');
    expect(ranked[0].name).toBe('Hoodie');
  });

  it('stems ال-prefixed queries too', () => {
    const { params } = service.buildSearchQuery({
      q: 'السماعات',
      sort: 'relevance',
      page: 1,
      limit: 20,
    });
    expect(params).toContain('سماع');
  });

  it('requires every stem to match for multi-word Arabic queries', () => {
    const { sql, params } = service.buildSearchQuery({
      q: 'سماعة لاسلكية',
      sort: 'relevance',
      page: 1,
      limit: 20,
    });
    expect(params).toEqual(['سماعة لاسلكية', 'سماع', 'لاسلكي', 20, 0]);
    expect(sql).toContain(
      "translate(p.\"nameAr\", 'أإآى', 'اااي') ILIKE '%' || $2 || '%'",
    );
    expect(sql).toContain(
      "translate(p.\"nameAr\", 'أإآى', 'اااي') ILIKE '%' || $3 || '%'",
    );
    // AND across stems: both stem groups must match
    expect(sql).toContain("') AND (translate(p.\"nameAr\"");
  });

  it('adds no stem branch for English queries', () => {
    const { sql, params } = service.buildSearchQuery({
      q: 'headphones',
      sort: 'relevance',
      page: 1,
      limit: 20,
    });
    expect(params).toEqual(['headphones', 20, 0]);
    expect(sql).not.toContain("ILIKE '%' || $2");
  });

  it('ranks the headphones product first for the singular query سماعة', () => {
    const products = [
      {
        name: 'Wireless Headphones',
        nameAr: 'سماعات لاسلكية بعزل الضوضاء',
        description: 'Bluetooth headphones',
        rating: 4.5,
      },
      {
        name: 'Coffee Maker',
        nameAr: 'ماكينة قهوة بالتنقيط',
        description: 'Drip coffee maker',
        rating: 4.0,
      },
      {
        name: 'Yoga Mat',
        nameAr: 'سجادة يوغا مانعة للانزلاق',
        description: 'Non-slip yoga mat',
        rating: 4.2,
      },
    ];
    const ranked = service.rankProducts(products, 'سماعة');
    expect(ranked[0].name).toBe('Wireless Headphones');
    expect(service.computeRelevance(products[0], 'سماعة')).toBeGreaterThan(
      service.computeRelevance(products[1], 'سماعة'),
    );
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
