import { IsEmail, IsNotEmpty, IsString, MaxLength, MinLength } from 'class-validator';

// SECURITY: there is deliberately NO `role` field here. The first version
// of this DTO accepted one, which meant anyone could self-register as
// ADMIN by sending {"role":"ADMIN"} — the server now always creates
// CUSTOMER accounts (see AuthService.register). Admins are created by
// the seed script / an existing admin only.
export class RegisterDto {
  @IsEmail()
  @MaxLength(254)
  email!: string;

  @IsString()
  @MinLength(8)
  @MaxLength(128)
  password!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  name!: string;
}

export class LoginDto {
  @IsEmail()
  @MaxLength(254)
  email!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(128)
  password!: string;
}
