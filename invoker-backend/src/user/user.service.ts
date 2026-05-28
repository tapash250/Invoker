import { Injectable, NotFoundException, ConflictException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CurrentUserPayload } from '../common/decorators/current-user.decorator';
import * as bcrypt from 'bcrypt';

export interface CreateUserInput {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  branchId?: string | null;
  roleIds?: string[];
  isActive?: boolean;
}

export interface UpdateUserInput {
  email?: string;
  firstName?: string;
  lastName?: string;
  branchId?: string | null;
  roleIds?: string[];
  isActive?: boolean;
  avatarUrl?: string;
}

@Injectable()
export class UserService {
  constructor(private readonly prisma: PrismaService) {}

  private buildTenantWhere(user: CurrentUserPayload) {
    const where: any = { companyId: user.companyId };
    if (user.branchId) {
      where.branchId = user.branchId;
    }
    return where;
  }

  async findAll(user: CurrentUserPayload) {
    const where = this.buildTenantWhere(user);
    return this.prisma.user.findMany({
      where,
      include: {
        branch: { select: { id: true, name: true } },
        roles: {
          include: {
            role: { select: { id: true, name: true } },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async findById(user: CurrentUserPayload, id: string) {
    const where = this.buildTenantWhere(user);
    where.id = id;

    const found = await this.prisma.user.findFirst({
      where,
      include: {
        branch: { select: { id: true, name: true } },
        roles: {
          include: {
            role: {
              include: {
                permissions: {
                  include: { permission: true },
                },
              },
            },
          },
        },
        _count: {
          select: { auditLogs: true },
        },
      },
    });

    if (!found) {
      throw new NotFoundException('User not found');
    }

    return found;
  }

  async create(user: CurrentUserPayload, input: CreateUserInput) {
    const existing = await this.prisma.user.findFirst({
      where: {
        email: input.email,
        companyId: user.companyId,
      },
    });

    if (existing) {
      throw new ConflictException('User with this email already exists in the company');
    }

    const passwordHash = await bcrypt.hash(input.password, 12);

    return this.prisma.user.create({
      data: {
        email: input.email,
        passwordHash,
        firstName: input.firstName,
        lastName: input.lastName,
        companyId: user.companyId,
        branchId: input.branchId ?? user.branchId ?? null,
        isActive: input.isActive ?? true,
        roles: input.roleIds?.length
          ? {
              create: input.roleIds.map((roleId) => ({
                role: { connect: { id: roleId } },
              })),
            }
          : undefined,
      },
      include: {
        branch: { select: { id: true, name: true } },
        roles: { include: { role: { select: { id: true, name: true } } } },
      },
    });
  }

  async update(user: CurrentUserPayload, id: string, input: UpdateUserInput) {
    const existing = await this.findById(user, id);

    if (input.email && input.email !== existing.email) {
      const duplicate = await this.prisma.user.findFirst({
        where: {
          email: input.email,
          companyId: user.companyId,
          id: { not: id },
        },
      });
      if (duplicate) {
        throw new ConflictException('Email already in use by another user');
      }
    }

    return this.prisma.user.update({
      where: { id },
      data: {
        email: input.email,
        firstName: input.firstName,
        lastName: input.lastName,
        branchId: input.branchId,
        isActive: input.isActive,
        avatarUrl: input.avatarUrl,
        roles: input.roleIds
          ? {
              deleteMany: {},
              create: input.roleIds.map((roleId) => ({
                role: { connect: { id: roleId } },
              })),
            }
          : undefined,
      },
      include: {
        branch: { select: { id: true, name: true } },
        roles: { include: { role: { select: { id: true, name: true } } } },
      },
    });
  }

  async remove(user: CurrentUserPayload, id: string) {
    const existing = await this.findById(user, id);

    // Soft delete by deactivating
    return this.prisma.user.update({
      where: { id },
      data: { isActive: false },
    });
  }
}
