import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CacheService } from '../cache/cache.service';
import { SearchDto } from './search.dto';

/**
 * THE CORE OF THIS PROJECT — product search.
 *
 * How ranking works (see README for the full explanation):
 *  1. Full-text search: PostgreSQL `tsvector` column `searchVector`
 *     (name weighted A, description weighted B) is queried with
 *     `plainto_tsquery`, and `ts_rank` gives a relevance score.
 *  2. Trigram fallback: `similarity(name, query)` from the pg_trgm
 *     extension catches typos and partial words (e.g. "headphon").
 *  2b. Arabic queries: the English tsvector cannot match Arabic text,
 *     so Arabic words also match with `ILIKE %query%` and
 *     `similarity()` on the Arabic columns `nameAr` / `descriptionAr`.
 *     On top of that, a light stemmer (`normalizeArabicWord`) strips
 *     the article ال and one plural/feminine suffix (ات، ون، ين، ان،
 *     ة، ه) after normalising أ/إ/آ → ا and ى → ي, so a singular
 *     query and its plural share one stem ("سماعة" / "سماعات" →
 *     "سماع") and find the same products. Each stem is bound as its
 *     own parameter and matched with `ILIKE %stem%` on nameAr /
 *     descriptionAr (AND across stems, OR between the columns), and
 *     adds `similarity(nameAr, stem)` to the rank. The stem branch
 *     also normalises the stored columns with
 *     `translate(..., 'أإآى', 'اااي')`, so a query typed without
 *     hamza ("راس") still finds a stored "رأس" (the translate()
 *     wrapper means the trigram index cannot serve the stem branch —
 *     irrelevant at this catalog size). Broken plurals
 *     (حذاء / أحذية) are NOT handled — suffix stripping only.
 *  3. Final relevance = ts_rank + similarity. Results are sorted by
 *     that score unless the caller asks for price / rating / newest.
 *  4. Results are cached for 60 seconds (Redis if available, otherwise
 *     in-memory) — search is the most repeated query in a shop.
 *
 * How to measure latency (README § Search):
 *  run the query with EXPLAIN ANALYZE before and after creating the
 *  GIN index on searchVector and compare "Execution Time".
 */
@Injectable()
export class SearchService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cache: CacheService,
  ) {}

  // ------------------------------------------------------------------
  // Pure, testable helpers (no database needed)
  // ------------------------------------------------------------------

  /**
   * Light Arabic stemming for search (see the header comment §2b).
   *
   * Why it exists: the English tsvector cannot stem Arabic, and a
   * singular is usually NOT a substring of its plural — "سماعة" is
   * not inside "سماعات" (ة vs ات) — so `ILIKE %query%` misses it and
   * the trigram similarity (~0.16) stays below the 0.2 threshold.
   * Stemming the query to the same root as the stored word fixes the
   * common singular/plural cases without a dictionary.
   *
   * Rules, in order:
   *  1. Normalise alef forms أ/إ/آ → ا, and ى → ي.
   *  2. Strip a leading ال (definite article).
   *  3. Strip ONE trailing suffix, longest first: ات, then ون / ين /
   *     ان, then ة / ه — only if at least 2 letters remain, and ون /
   *     ين / ان are only stripped when the letter before them is not
   *     ي or و (in "تلفزيون" the ون is part of the root, not a plural
   *     suffix, so it stays untouched).
   * Words without Arabic letters are returned unchanged.
   */
  normalizeArabicWord(word: string): string {
    if (!/[\u0600-\u06FF]/.test(word)) return word;
    let w = word.replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي');
    if (w.startsWith('ال')) w = w.slice(2);
    const suffixes = ['ات', 'ون', 'ين', 'ان', 'ة', 'ه'];
    for (const suf of suffixes) {
      if (!w.endsWith(suf)) continue;
      if (w.length - suf.length < 2) continue;
      if (
        (suf === 'ون' || suf === 'ين' || suf === 'ان') &&
        (w[w.length - suf.length - 1] === 'ي' ||
          w[w.length - suf.length - 1] === 'و')
      ) {
        continue;
      }
      w = w.slice(0, -suf.length);
      break;
    }
    return w;
  }

  /**
   * Stems of the Arabic words in a query, deduplicated, in order.
   * Non-Arabic words are ignored; words that stem to nothing are
   * dropped.
   */
  arabicStems(query: string): string[] {
    const stems: string[] = [];
    for (const word of query.split(/\s+/)) {
      if (!word || !/[\u0600-\u06FF]/.test(word)) continue;
      const stem = this.normalizeArabicWord(word);
      if (stem && !stems.includes(stem)) stems.push(stem);
    }
    return stems;
  }

  /**
   * Simple in-memory relevance score, used by tests and as a fallback.
   * Title matches count most, then description matches, then rating.
   * Arabic names/descriptions are scored too (they are part of the
   * searchable text when present). Returns a number in [0, ~1.5];
   * higher = more relevant.
   */
  computeRelevance(
    product: {
      name: string;
      description: string;
      rating: number;
      nameAr?: string | null;
      descriptionAr?: string | null;
    },
    query: string,
  ): number {
    const q = query.trim().toLowerCase();
    if (!q) return product.rating / 5;
    // Arabic query words are stemmed first (سماعة / سماعات → سماع),
    // so the in-memory ranking agrees with the SQL stem branch.
    // English words pass through normalizeArabicWord unchanged.
    const words = q
      .split(/\s+/)
      .filter(Boolean)
      .map((w) => this.normalizeArabicWord(w));
    let score = 0;
    // Stored text is normalised the same way as the query stems
    // (أ/إ/آ → ا, ى → ي) so "راس" matches a stored "رأس".
    // Suffixes are NOT stripped from stored text — only the query
    // is stemmed.
    const normalizeStored = (s: string) =>
      s.replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي');
    const name = normalizeStored(
      `${product.name} ${product.nameAr ?? ''}`,
    ).toLowerCase();
    const desc = normalizeStored(
      `${product.description} ${product.descriptionAr ?? ''}`,
    ).toLowerCase();
    for (const w of words) {
      if (name === w) score += 1.0;
      else if (name.includes(w)) score += 0.7;
      else if (name.split(/\s+/).some((t) => t.startsWith(w))) score += 0.5;
      if (desc.includes(w)) score += 0.2;
    }
    return score + product.rating / 50; // rating as a small tie-breaker
  }

  /** Rank an in-memory list of products by relevance to a query. */
  rankProducts<
    T extends {
      name: string;
      description: string;
      rating: number;
      nameAr?: string | null;
      descriptionAr?: string | null;
    },
  >(
    products: T[],
    query: string,
  ): T[] {
    return [...products].sort(
      (a, b) => this.computeRelevance(b, query) - this.computeRelevance(a, query),
    );
  }

  /**
   * Build the parameterised SQL for a search. Kept separate from
   * `search()` so tests can assert on the SQL without a live database.
   * All values are bound as parameters ($1, $2, ...); `sort` is an enum
   * validated by SearchDto, so it is never interpolated from user input.
   */
  buildSearchQuery(dto: SearchDto): { sql: string; countSql: string; params: unknown[] } {
    const params: unknown[] = [];
    const conditions: string[] = [];
    let rankExpr = 'p.rating / 5.0';

    if (dto.q?.trim()) {
      const query = dto.q.trim();
      params.push(query);
      const qParam = `$${params.length}`;
      // plainto_tsquery turns "wireless headphones" into a tsquery;
      // ts_rank scores the match; similarity() is the typo-tolerant part.
      // Arabic queries cannot use the English tsvector, so they also
      // match with ILIKE %query% and similarity() on the Arabic columns
      // (nameAr/descriptionAr) — the same parameter is reused for both,
      // so English queries simply never match the Arabic conditions.
      rankExpr = `(ts_rank(p."searchVector", plainto_tsquery('english', ${qParam})) + similarity(p.name, ${qParam}) + coalesce(similarity(p."nameAr", ${qParam}), 0) + coalesce(similarity(p."descriptionAr", ${qParam}), 0))`;
      const queryParts = [
        `p."searchVector" @@ plainto_tsquery('english', ${qParam})`,
        `similarity(p.name, ${qParam}) > 0.2`,
        `p."nameAr" ILIKE '%' || ${qParam} || '%'`,
        `p."descriptionAr" ILIKE '%' || ${qParam} || '%'`,
        `similarity(p."nameAr", ${qParam}) > 0.2`,
        `similarity(p."descriptionAr", ${qParam}) > 0.2`,
      ];
      // Arabic stemming: a singular query must find the plural form
      // ("سماعة" → stem "سماع" → matches "سماعات"). Each stem is its
      // own bound parameter, reused for the ILIKE match and for the
      // rank contribution, exactly like the main query parameter.
      // The stem branch is one more OR alternative (all previous
      // branches are untouched), requiring EVERY stem to match nameAr
      // or descriptionAr — AND across stems, OR between the columns.
      const stems = this.arabicStems(query);
      if (stems.length > 0) {
        const stemParams: string[] = [];
        const stemBranch = stems
          .map((stem) => {
            params.push(stem);
            const stemParam = `$${params.length}`;
            stemParams.push(stemParam);
            return `(translate(p."nameAr", 'أإآى', 'اااي') ILIKE '%' || ${stemParam} || '%' OR translate(p."descriptionAr", 'أإآى', 'اااي') ILIKE '%' || ${stemParam} || '%')`;
          })
          .join(' AND ');
        queryParts.push(`(${stemBranch})`);
        rankExpr = `(${rankExpr} + ${stemParams
          .map((sp) => `coalesce(similarity(translate(p."nameAr", 'أإآى', 'اااي'), ${sp}), 0)`)
          .join(' + ')})`;
      }
      conditions.push(`(${queryParts.join(' OR ')})`);
    }
    if (dto.category) {
      params.push(dto.category);
      conditions.push(`c.slug = $${params.length}`);
    }
    if (dto.minPrice !== undefined) {
      params.push(dto.minPrice);
      conditions.push(`p.price >= $${params.length}`);
    }
    if (dto.maxPrice !== undefined) {
      params.push(dto.maxPrice);
      conditions.push(`p.price <= $${params.length}`);
    }

    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const orderBy =
      dto.sort === 'price_asc'
        ? 'p.price ASC'
        : dto.sort === 'price_desc'
          ? 'p.price DESC'
          : dto.sort === 'rating'
            ? 'p.rating DESC'
            : dto.sort === 'newest'
              ? 'p."createdAt" DESC'
              : 'relevance DESC';

    const offset = (dto.page - 1) * dto.limit;
    params.push(dto.limit, offset);
    const limitParam = `$${params.length - 1}`;
    const offsetParam = `$${params.length}`;

    const base = `FROM "Product" p JOIN "Category" c ON c.id = p."categoryId" ${where}`;
    const sql = `SELECT p.id, p.name, p."nameAr", p.description, p."descriptionAr", p.price, p.stock, p.rating, p."reviewCount", p."imageUrl", p."categoryId", c.name AS "categoryName", c.slug AS "categorySlug", ${rankExpr} AS relevance ${base} ORDER BY ${orderBy} LIMIT ${limitParam} OFFSET ${offsetParam}`;
    const countSql = `SELECT COUNT(*)::int AS count ${base}`;
    return { sql, countSql, params };
  }

  // ------------------------------------------------------------------
  // Live search (needs PostgreSQL)
  // ------------------------------------------------------------------

  async search(dto: SearchDto) {
    const cacheKey = `search:${JSON.stringify(dto)}`;
    const cached = await this.cache.get(cacheKey);
    if (cached) return JSON.parse(cached);

    const startedAt = Date.now();
    const { sql, countSql, params } = this.buildSearchQuery(dto);
    // $queryRawUnsafe is used because the SQL is built dynamically;
    // every value is a bound parameter, and the ORDER BY clause comes
    // from a validated enum — see buildSearchQuery.
    const [items, countRows] = await Promise.all([
      this.prisma.$queryRawUnsafe<any[]>(sql, ...params),
      this.prisma.$queryRawUnsafe<{ count: number }[]>(countSql, ...params.slice(0, -2)),
    ]);
    const total = countRows[0]?.count ?? 0;
    const result = {
      items,
      total,
      page: dto.page,
      limit: dto.limit,
      pages: Math.ceil(total / dto.limit),
      tookMs: Date.now() - startedAt,
    };
    await this.cache.set(cacheKey, JSON.stringify(result), 60);
    return result;
  }

  /** Time one search call (used by the latency experiment in the README). */
  async measureLatency(dto: SearchDto): Promise<{ tookMs: number; total: number }> {
    const startedAt = Date.now();
    const result = await this.search(dto);
    return { tookMs: Date.now() - startedAt, total: result.total };
  }
}
