import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { OrderStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

/**
 * Orders — the transaction module.
 *
 * Creating an order must be all-or-nothing: if any item is out of stock,
 * nothing is created and no stock is decremented. That is why the whole
 * flow runs inside one prisma.$transaction callback. Study note: a
 * transaction is the difference between "usually correct" and "correct".
 */
@Injectable()
export class OrdersService {
  constructor(private readonly prisma: PrismaService) {}

  async createOrder(userId: string) {
    return this.prisma.$transaction(async (tx) => {
      const cartItems = await tx.cartItem.findMany({
        where: { userId },
        include: { product: true },
      });
      if (cartItems.length === 0) {
        throw new BadRequestException('Cart is empty');
      }

      // 1. Check stock for every item before changing anything.
      for (const item of cartItems) {
        if (item.product.stock < item.quantity) {
          throw new BadRequestException(
            `Not enough stock for ${item.product.name} (available: ${item.product.stock})`,
          );
        }
      }

      const total = cartItems.reduce(
        (sum, item) => sum + Number(item.product.price) * item.quantity,
        0,
      );

      // 2. Create the order + its items (price is snapshotted per item).
      const order = await tx.order.create({
        data: {
          userId,
          total,
          items: {
            create: cartItems.map((item) => ({
              productId: item.productId,
              quantity: item.quantity,
              price: item.product.price,
            })),
          },
        },
        include: { items: true },
      });

      // 3. Decrement stock, then clear the cart — same transaction.
      for (const item of cartItems) {
        await tx.product.update({
          where: { id: item.productId },
          data: { stock: { decrement: item.quantity } },
        });
      }
      await tx.cartItem.deleteMany({ where: { userId } });

      return order;
    });
  }

  listUserOrders(userId: string, status?: OrderStatus) {
    return this.prisma.order.findMany({
      where: { userId, ...(status ? { status } : {}) },
      include: { items: { include: { product: true } } },
      orderBy: { createdAt: 'desc' },
    });
  }

  // كل الطلبات — للأدمن بس: بيرجع طلبات كل المستخدمين مع بيانات المشتري.
  listAllOrders(status?: OrderStatus) {
    return this.prisma.order.findMany({
      where: { ...(status ? { status } : {}) },
      include: {
        items: { include: { product: true } },
        user: { select: { id: true, name: true, email: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async getOrder(userId: string, orderId: string) {
    const order = await this.prisma.order.findFirst({
      where: { id: orderId, userId },
      include: { items: { include: { product: true } } },
    });
    if (!order) throw new NotFoundException('Order not found');
    return order;
  }

  async updateStatus(orderId: string, status: OrderStatus) {
    const order = await this.prisma.order.findUnique({ where: { id: orderId } });
    if (!order) throw new NotFoundException('Order not found');
    return this.prisma.order.update({ where: { id: orderId }, data: { status } });
  }
}
