import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import bcrypt from 'bcryptjs';
import { PrismaService } from '../database/prisma.service';
import { env } from '../config/env';
import { DEFAULT_TENANT_ID } from '@resolveiq/shared';
import type { UpsertUserDto } from './dto/user.dto';

// Fields an administrator is allowed to change on a user record. `password`
// is handled separately (hashed into passwordHash) and never sent to Prisma.
const UPDATABLE_FIELDS = [
  'email', 'firstName', 'lastName', 'role', 'status',
  'phone', 'jobTitle', 'departmentId', 'teamId',
] as const;

const SAFE = {
  id: true,
  tenantId: true,
  email: true,
  firstName: true,
  lastName: true,
  role: true,
  status: true,
  phone: true,
  jobTitle: true,
  departmentId: true,
  teamId: true,
  avatarUrl: true,
  mfaEnabled: true,
  lastLoginAt: true,
  createdAt: true,
} as const;

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  async list(query: { q?: string; role?: string; teamId?: string; departmentId?: string }) {
    const where: any = { deletedAt: null };
    if (query.role) where.role = query.role;
    if (query.teamId) where.teamId = query.teamId;
    if (query.departmentId) where.departmentId = query.departmentId;
    if (query.q) {
      where.OR = [
        { email: { contains: query.q } },
        { firstName: { contains: query.q } },
        { lastName: { contains: query.q } },
      ];
    }
    return this.prisma.user.findMany({ where, select: SAFE, orderBy: { createdAt: 'desc' }, take: 300 });
  }

  async findOne(id: string) {
    const user = await this.prisma.user.findFirst({ where: { id, deletedAt: null }, select: SAFE });
    if (!user) throw new NotFoundException('User not found');
    return user;
  }

  async create(dto: UpsertUserDto) {
    if (!dto.email || !dto.password) throw new ConflictException('Email and password are required');
    const email = dto.email.toLowerCase();
    const existing = await this.prisma.user.findUnique({ where: { email } });
    if (existing) throw new ConflictException('Email already in use');
    const passwordHash = await bcrypt.hash(dto.password, env.BCRYPT_ROUNDS);
    return this.prisma.user.create({
      data: {
        tenantId: DEFAULT_TENANT_ID,
        email,
        passwordHash,
        firstName: dto.firstName ?? null,
        lastName: dto.lastName ?? null,
        role: dto.role ?? 'AGENT',
        status: dto.status ?? 'ACTIVE',
        phone: dto.phone ?? null,
        jobTitle: dto.jobTitle ?? null,
        departmentId: dto.departmentId ?? null,
        teamId: dto.teamId ?? null,
      },
      select: SAFE,
    });
  }

  async update(id: string, dto: UpsertUserDto) {
    await this.findOne(id);

    // Never spread the whole body into Prisma: unknown keys (e.g. an empty
    // `password` from the edit form) make Prisma reject the update. Copy only
    // known columns and treat the password as a hash-only side channel.
    const data: Record<string, unknown> = {};
    for (const field of UPDATABLE_FIELDS) {
      const value = dto[field];
      if (value !== undefined) data[field] = value;
    }
    if (dto.email) data.email = dto.email.toLowerCase();
    if (dto.password && dto.password.length > 0) {
      data.passwordHash = await bcrypt.hash(dto.password, env.BCRYPT_ROUNDS);
    }

    return this.prisma.user.update({ where: { id }, data, select: SAFE });
  }

  async remove(id: string) {
    await this.findOne(id);
    await this.prisma.user.update({ where: { id }, data: { deletedAt: new Date(), status: 'INACTIVE' } });
    return { success: true };
  }
}
