import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateReviewDto } from './dto/review.dto';

/**
 * Reviews — after a review is added we recompute the product's average
 * rating from ALL its reviews and store it on the product row, so
 * search can sort by rating without an expensive join every time.
 * (Denormalisation with a reason: read-heavy, write-light field.)
 */
@Injectable()
export class ReviewsService {
  constructor(private readonly prisma: PrismaService) {}

  listForProduct(productId: string) {
    return this.prisma.review.findMany({
      where: { productId },
      include: { user: { select: { id: true, name: true } } },
      orderBy: { createdAt: 'desc' },
    });
  }

  async addReview(userId: string, productId: string, dto: CreateReviewDto) {
    const product = await this.prisma.product.findUnique({ where: { id: productId } });
    if (!product) throw new NotFoundException('Product not found');

    // One review per user per product — a second review updates the first.
    const review = await this.prisma.review.upsert({
      where: { userId_productId: { userId, productId } },
      update: { rating: dto.rating, comment: dto.comment },
      create: { userId, productId, rating: dto.rating, comment: dto.comment },
    });
    await this.recomputeRating(productId);
    return review;
  }

  async recomputeRating(productId: string) {
    const agg = await this.prisma.review.aggregate({
      where: { productId },
      _avg: { rating: true },
      _count: { rating: true },
    });
    const rating = agg._avg.rating ?? 0;
    return this.prisma.product.update({
      where: { id: productId },
      data: { rating: Math.round(rating * 10) / 10, reviewCount: agg._count.rating },
    });
  }
}
