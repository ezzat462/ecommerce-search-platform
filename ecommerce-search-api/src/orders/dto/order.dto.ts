import { IsEnum, IsIn, IsOptional, IsString, Matches } from 'class-validator';
import { OrderStatus } from '@prisma/client';

export type PaymentMethod = 'MOCK_CARD' | 'COD';

export class CreateOrderDto {
  // How the customer pays. MOCK_CARD = the mock (test-mode) card charge,
  // COD = cash on delivery. Defaults to COD so old clients that POST
  // /orders with no body keep working.
  @IsOptional()
  @IsIn(['MOCK_CARD', 'COD'])
  paymentMethod: PaymentMethod = 'COD';

  // Last 4 digits of the mock card, for display only — the full card
  // number is never sent to or stored by the server.
  @IsOptional()
  @IsString()
  @Matches(/^\d{4}$/)
  cardLast4?: string;
}

export class UpdateOrderStatusDto {
  @IsEnum(OrderStatus)
  status!: OrderStatus;
}

export class ListOrdersDto {
  @IsOptional()
  @IsEnum(OrderStatus)
  status?: OrderStatus;
}
