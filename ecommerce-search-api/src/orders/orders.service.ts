import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { OrderStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateOrderDto } from './dto/order.dto';
import { MockPaymentService } from './mock-payment.service';

/**
 * Orders — the transaction module.
 *
 * Creating an order must be all-or-nothing: if any item is out of stock,
 * nothing is created and no stock is decremented. That is why the whole
 * flow runs inside one prisma.$transaction callback. Study note: a
 * transaction is the difference between "usually correct" and "correct".
 *
 * Payment (TEST MODE): the order is created with paymentMethod +
 * paymentStatus. MOCK_CARD simulates a card charge first and creates a
 * PAID order with a fake transaction id; COD creates a PENDING order
 * (pay on delivery). No real gateway, no real money.
 */
@Injectable()
export class OrdersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly mockPayment: MockPaymentService,
  ) {}

  async createOrder(userId: string, dto: CreateOrderDto = { paymentMethod: 'COD' }) {
    const paymentMethod = dto.paymentMethod ?? 'COD';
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

      // 2. Mock payment (TEST MODE): simulate the charge before the
      // order is created, so a failed charge creates no order.
      let paymentStatus = 'PENDING';
      let transactionId: string | null = null;
      let status: OrderStatus = OrderStatus.PENDING;
      if (paymentMethod === 'MOCK_CARD') {
        const charge = await this.mockPayment.chargeMockCard(total);
        transactionId = charge.transactionId;
        paymentStatus = 'PAID';
        status = OrderStatus.PAID;
      }

      // 3. Create the order + its items (price is snapshotted per item).
      const order = await tx.order.create({
        data: {
          userId,
          total,
          status,
          paymentMethod,
          paymentStatus,
          transactionId,
          shippingAddress: dto.shippingAddress?.trim() || null,
          shippingCity: dto.shippingCity?.trim() || null,
          shippingPhone: dto.shippingPhone?.trim() || null,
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

      // 4. Decrement stock, then clear the cart — same transaction.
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
