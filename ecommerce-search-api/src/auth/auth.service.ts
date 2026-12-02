import { ConflictException, Injectable, NotFoundException, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { PrismaService } from '../prisma/prisma.service';
import { LoginDto, RegisterDto } from './dto/auth.dto';

// Study note: passwords are never stored in plain text. bcrypt hashes
// them with a salt (cost 10). Login compares the given password with the
// stored hash — it never decrypts anything.
@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
  ) {}

  async register(dto: RegisterDto) {
    const existing = await this.prisma.user.findUnique({ where: { email: dto.email } });
    if (existing) throw new ConflictException('Email already registered');

    const password = await bcrypt.hash(dto.password, 10);
    // Role is NEVER taken from the request: every self-registration is
    // a CUSTOMER. (An earlier version read dto.role, so anyone could
    // register as ADMIN.) Admins are created by the seed script only.
    const user = await this.prisma.user.create({
      data: { email: dto.email, password, name: dto.name, role: 'CUSTOMER' },
      select: { id: true, email: true, name: true, role: true, createdAt: true },
    });
    return { user, accessToken: this.sign(user) };
  }

  async login(dto: LoginDto) {
    const user = await this.prisma.user.findUnique({ where: { email: dto.email } });
    if (!user) throw new UnauthorizedException('Invalid email or password');
    const ok = await bcrypt.compare(dto.password, user.password);
    if (!ok) throw new UnauthorizedException('Invalid email or password');

    const { password: _password, ...safe } = user;
    return { user: safe, accessToken: this.sign(user) };
  }

  // GET /auth/me: who is logged in right now (from the JWT). The
  // frontend calls this on load to restore the session from the
  // HttpOnly cookie, without ever seeing the token.
  async me(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, email: true, name: true, role: true },
    });
    if (!user) throw new NotFoundException('User not found');
    return user;
  }

  private sign(user: { id: string; email: string; role: string }): string {
    return this.jwtService.sign({ userId: user.id, email: user.email, role: user.role });
  }
}
