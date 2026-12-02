import { IsInt, IsString, Max, MaxLength, Min } from 'class-validator';
import { Type } from 'class-transformer';

export class AddToCartDto {
  @IsString()
  @MaxLength(50)
  productId!: string;

  @IsInt()
  @Min(1)
  @Max(99)
  @Type(() => Number)
  quantity = 1;
}

export class UpdateCartItemDto {
  @IsInt()
  @Min(1)
  @Max(99)
  @Type(() => Number)
  quantity!: number;
}
