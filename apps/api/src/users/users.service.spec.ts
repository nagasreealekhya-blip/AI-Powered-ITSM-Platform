import { ConflictException, NotFoundException } from '@nestjs/common';
import bcrypt from 'bcryptjs';
import { UsersService } from './users.service';

jest.mock('bcryptjs', () => ({
  __esModule: true,
  default: { hash: jest.fn(async (pw: string) => `hashed:${pw}`), compare: jest.fn() },
}));

function makeService() {
  const rows: any[] = [
    { id: 'u-1', email: 'agent@x.local', passwordHash: 'hashed:secret', role: 'AGENT', status: 'ACTIVE', deletedAt: null, jobTitle: 'Engineer' },
  ];
  const prisma: any = {
    user: {
      findUnique: jest.fn(async ({ where }: any) => rows.find((r) => r.email === where.email) ?? rows.find((r) => r.id === where.id) ?? null),
      findFirst: jest.fn(async ({ where }: any) => rows.find((r) => r.id === where.id && !r.deletedAt) ?? null),
      findMany: jest.fn(async () => rows.filter((r) => !r.deletedAt)),
      create: jest.fn(async ({ data }: any) => { const row = { id: 'u-new', deletedAt: null, ...data }; rows.push(row); return row; }),
      update: jest.fn(async ({ where, data }: any) => { const row = rows.find((r) => r.id === where.id); Object.assign(row, data); return row; }),
    },
  };
  const service = new UsersService(prisma);
  return { service, prisma, rows };
}

describe('UsersService.create', () => {
  it('hashes the password and never stores it in plaintext', async () => {
    const { service, prisma } = makeService();
    const user = await service.create({ email: 'New@X.local', password: 'supersecret', role: 'AGENT' } as any);

    expect(user.email).toBe('new@x.local');
    const data = prisma.user.create.mock.calls[0][0].data;
    expect(data.passwordHash).toBe('hashed:supersecret');
    expect(data.password).toBeUndefined();
  });

  it('rejects duplicate emails', async () => {
    const { service } = makeService();
    await expect(service.create({ email: 'agent@x.local', password: 'supersecret' } as any)).rejects.toBeInstanceOf(ConflictException);
  });
});

describe('UsersService.update', () => {
  it('edits fields without a password and leaves the old hash intact (regression)', async () => {
    const { service, prisma, rows } = makeService();
    const updated = await service.update('u-1', { jobTitle: 'Senior Engineer', role: 'TEAM_LEAD' } as any);

    expect(updated.jobTitle).toBe('Senior Engineer');
    const data = prisma.user.update.mock.calls[0][0].data;
    expect(data.password).toBeUndefined();        // never sent to Prisma
    expect(data.passwordHash).toBeUndefined();    // password untouched
    expect(rows[0].passwordHash).toBe('hashed:secret');
  });

  it('hashes and applies a new password when provided', async () => {
    const { service, rows } = makeService();
    await service.update('u-1', { password: 'brand-new-pw' } as any);
    expect(rows[0].passwordHash).toBe('hashed:brand-new-pw');
  });

  it('throws for unknown users', async () => {
    const { service } = makeService();
    await expect(service.update('ghost', { jobTitle: 'X' } as any)).rejects.toBeInstanceOf(NotFoundException);
  });
});

describe('UsersService.remove', () => {
  it('soft-deletes and deactivates instead of destroying the row', async () => {
    const { service, rows } = makeService();
    await service.remove('u-1');
    expect(rows[0].deletedAt).toBeInstanceOf(Date);
    expect(rows[0].status).toBe('INACTIVE');
  });
});
