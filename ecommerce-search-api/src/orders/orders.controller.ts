import { Body, Controller, Get, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { OrdersService } from './orders.service';
import { CreateOrderDto, ListOrdersDto, UpdateOrderStatusDto } from './dto/order.dto';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';

@ApiTags('orders')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('orders')
export class OrdersController {
  constructor(private readonly ordersService: OrdersService) {}

  @Post()
  createOrder(
    @CurrentUser() user: { userId: string },
    @Body() dto?: CreateOrderDto,
  ) {
    // dto is optional: old clients POST /orders with no body (COD).
    return this.ordersService.createOrder(user.userId, dto);
  }

  @Get()
  listMyOrders(@CurrentUser() user: { userId: string }, @Query() dto: ListOrdersDto) {
    return this.ordersService.listUserOrders(user.userId, dto.status);
  }

  // لازم يتعرّف قبل GET ':id' — وإلا "admin" هتتفسّر كـ id للطلب.
  @Get('admin/all')
  @UseGuards(RolesGuard)
  @Roles(Role.ADMIN)
  listAllOrders(@Query() dto: ListOrdersDto) {
    return this.ordersService.listAllOrders(dto.status);
  }

  @Get(':id')
  getOrder(@CurrentUser() user: { userId: string }, @Param('id') id: string) {
    return this.ordersService.getOrder(user.userId, id);
  }

  @Patch(':id/status')
  @UseGuards(RolesGuard)
  @Roles(Role.ADMIN)
  updateStatus(@Param('id') id: string, @Body() dto: UpdateOrderStatusDto) {
    return this.ordersService.updateStatus(id, dto.status);
  }
}
