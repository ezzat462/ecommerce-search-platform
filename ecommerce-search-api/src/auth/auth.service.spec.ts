import { AuthService } from './auth.service';

describe('AuthService (mocked Prisma + JWT)', () => {
  const jwtService = { sign: jest.fn().mockReturnValue('fake-jwt-token') } as any;

  function makeService(user: any) {
    const prisma = {
      user: {
        findUnique: jest.fn().mockResolvedValue(user),
        create: jest.fn().mockImplementation(async ({ data }: any) => ({
          id: 'u1',
          email: data.email,
          name: data.name,
          role: data.role,
          createdAt: new Date(),
        })),
      },
    } as any;
    return { service: new AuthService(prisma, jwtService), prisma };
  }

  it('registers a new user and returns a token', async () => {
    const { service } = makeService(null);
    const result = await service.register({
      email: 'new@shop.local',
      password: 'Password123',
      name: 'New User',
    });
    expect(result.accessToken).toBe('fake-jwt-token');
    expect(result.user.email).toBe('new@shop.local');
    expect(result.user.role).toBe('CUSTOMER');
  });

  it('ignores a client-supplied role and always registers as CUSTOMER', async () => {
    // Regression test: an earlier version read dto.role, so anyone
    // could self-register as ADMIN by sending {"role":"ADMIN"}.
    const { service, prisma } = makeService(null);
    const result = await service.register({
      email: 'evil@shop.local',
      password: 'Password123',
      name: 'Evil',
      role: 'ADMIN',
    } as any);
    expect(result.user.role).toBe('CUSTOMER');
    expect(prisma.user.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ role: 'CUSTOMER' }),
      }),
    );
  });

  it('refuses to register an existing email', async () => {
    const { service } = makeService({ email: 'a@b.com' });
    await expect(
      service.register({ email: 'a@b.com', password: 'Password123', name: 'X' }),
    ).rejects.toThrow('Email already registered');
  });

  it('refuses login with a wrong password', async () => {
    // bcrypt hash of "Correct123" — generated once, stored as a fixture.
    const bcrypt = require('bcryptjs');
    const hash = await bcrypt.hash('Correct123', 10);
    const { service } = makeService({ id: 'u1', email: 'a@b.com', password: hash, role: 'CUSTOMER' });
    await expect(service.login({ email: 'a@b.com', password: 'Wrong123' })).rejects.toThrow(
      'Invalid email or password',
    );
  });

  it('me returns the current user (id, email, name, role)', async () => {
    const { service } = makeService({
      id: 'u1',
      email: 'a@b.com',
      name: 'A',
      role: 'CUSTOMER',
    });
    const result = await service.me('u1');
    expect(result).toEqual({
      id: 'u1',
      email: 'a@b.com',
      name: 'A',
      role: 'CUSTOMER',
    });
  });

  it('me throws when the user no longer exists', async () => {
    const { service } = makeService(null);
    await expect(service.me('gone')).rejects.toThrow('User not found');
  });

  it('logs in with the correct password', async () => {
    const bcrypt = require('bcryptjs');
    const hash = await bcrypt.hash('Correct123', 10);
    const { service } = makeService({ id: 'u1', email: 'a@b.com', password: hash, role: 'CUSTOMER', name: 'A' });
    const result = await service.login({ email: 'a@b.com', password: 'Correct123' });
    expect(result.accessToken).toBe('fake-jwt-token');
    expect(result.user).not.toHaveProperty('password');
  });
});
