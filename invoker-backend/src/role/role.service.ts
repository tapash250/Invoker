import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

export interface CreateRoleInput {
  name: string;
  description?: string;
  permissionIds?: string[];
}

export interface UpdateRoleInput {
  name?: string;
  description?: string;
  permissionIds?: string[];
}

@Injectable()
export class RoleService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll() {
    return this.prisma.role.findMany({
      include: {
        permissions: {
          include: {
            permission: true,
          },
        },
        _count: {
          select: { users: true },
        },
      },
      orderBy: { name: 'asc' },
    });
  }

  async findById(id: string) {
    const role = await this.prisma.role.findUnique({
      where: { id },
      include: {
        permissions: {
          include: {
            permission: true,
          },
        },
        _count: {
          select: { users: true },
        },
      },
    });

    if (!role) {
      throw new NotFoundException('Role not found');
    }

    return role;
  }

  async create(input: CreateRoleInput) {
    return this.prisma.role.create({
      data: {
        name: input.name,
        description: input.description,
        permissions: input.permissionIds?.length
          ? {
              create: input.permissionIds.map((pid) => ({
                permission: { connect: { id: pid } },
              })),
            }
          : undefined,
      },
      include: {
        permissions: {
          include: {
            permission: true,
          },
        },
      },
    });
  }

  async update(id: string, input: UpdateRoleInput) {
    await this.findById(id);

    return this.prisma.role.update({
      where: { id },
      data: {
        name: input.name,
        description: input.description,
        permissions: input.permissionIds
          ? {
              deleteMany: {},
              create: input.permissionIds.map((pid) => ({
                permission: { connect: { id: pid } },
              })),
            }
          : undefined,
      },
      include: {
        permissions: {
          include: {
            permission: true,
          },
        },
      },
    });
  }

  async remove(id: string) {
    await this.findById(id);

    // Prevent deletion of system roles
    const role = await this.prisma.role.findUnique({ where: { id } });
    if (role?.isSystem) {
      throw new Error('Cannot delete system roles');
    }

    return this.prisma.role.delete({ where: { id } });
  }
}
