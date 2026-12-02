import { Module } from '@nestjs/common';
import { OrdersService } from './orders.service';
import { OrdersController } from './orders.controller';
import { MockPaymentService } from './mock-payment.service';

@Module({
  controllers: [OrdersController],
  providers: [OrdersService, MockPaymentService],
  exports: [OrdersService],
})
export class OrdersModule {}
