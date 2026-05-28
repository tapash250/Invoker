import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CurrentUserPayload } from '../common/decorators/current-user.decorator';

export interface CreateBranchInput {
  name: string;
  address?: string;
  phone?: string;
}

export interface UpdateBranchInput {
  name?: string;
  address?: string;
  phone?: string;
  isActive?: boolean;
}

@Injectable()
export class BranchService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(user: CurrentUserPayload) {
    return this.prisma.branch.findMany({
      where: {
        companyId: user.companyId,
        isActive: true,
      },
      include: {
        _count: {
          select: { users: true, invoices: true },
        },
      },
      orderBy: { name: 'asc' },
    });
  }

  async findById(user: CurrentUserPayload, id: string) {
    const branch = await this.prisma.branch.findFirst({
      where: {
        id,
        companyId: user.companyId,
      },
      include: {
        company: { select: { name: true } },
        _count: {
          select: { users: true, invoices: true, reports: true, certificates: true },
        },
      },
    });

    if (!branch) {
      throw new NotFoundException('Branch not found');
    }

    return branch;
  }

  async create(user: CurrentUserPayload, input: CreateBranchInput) {
    return this.prisma.branch.create({
      data: {
        companyId: user.companyId,
        name: input.name,
        address: input.address ?? null,
        phone: input.phone ?? null,
      },
    });
  }

  async update(user: CurrentUserPayload, id: string, input: UpdateBranchInput) {
    await this.findById(user, id);

    return this.prisma.branch.update({
      where: { id },
      data: {
        name: input.name,
        address: input.address,
        phone: input.phone,
        isActive: input.isActive,
      },
    });
  }

  async remove(user: CurrentUserPayload, id: string) {
    await this.findById(user, id);

    // Soft delete by deactivating
    return this.prisma.branch.update({
      where: { id },
      data: { isActive: false },
    });
  }
}
