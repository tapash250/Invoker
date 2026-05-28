import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CurrentUserPayload } from '../common/decorators/current-user.decorator';

export interface QueryAuditLogInput {
  action?: string;
  entityType?: string;
  entityId?: string;
  dateFrom?: string;
  dateTo?: string;
  page?: number;
  limit?: number;
}

@Injectable()
export class AuditLogService {
  constructor(private readonly prisma: PrismaService) {}

  private buildTenantWhere(user: CurrentUserPayload) {
    const where: any = { companyId: user.companyId };
    if (user.branchId) {
      where.branchId = user.branchId;
    }
    return where;
  }

  async findAll(user: CurrentUserPayload, query: QueryAuditLogInput) {
    const { action, entityType, entityId, dateFrom, dateTo, page, limit } = query;
    const skip = ((page ?? 1) - 1) * (limit ?? 50);
    const take = limit ?? 50;

    const where = this.buildTenantWhere(user);

    if (action) where.action = action;
    if (entityType) where.entityType = entityType;
    if (entityId) where.entityId = entityId;
    if (dateFrom || dateTo) {
      where.createdAt = {};
      if (dateFrom) where.createdAt.gte = new Date(dateFrom);
      if (dateTo) where.createdAt.lte = new Date(dateTo);
    }

    const [data, total] = await Promise.all([
      this.prisma.auditLog.findMany({
        where,
        skip,
        take,
        orderBy: { createdAt: 'desc' },
        include: {
          user: { select: { firstName: true, lastName: true, email: true } },
          branch: { select: { name: true } },
        },
      }),
      this.prisma.auditLog.count({ where }),
    ]);

    return {
      data,
      meta: {
        total,
        page: page ?? 1,
        limit: take,
        totalPages: Math.ceil(total / take),
      },
    };
  }

  async findById(user: CurrentUserPayload, id: string) {
    const where = this.buildTenantWhere(user);
    where.id = id;

    const log = await this.prisma.auditLog.findFirst({
      where,
      include: {
        user: { select: { firstName: true, lastName: true, email: true } },
        branch: { select: { name: true } },
        company: { select: { name: true } },
      },
    });

    if (!log) {
      throw new NotFoundException('Audit log not found');
    }

    return log;
  }

  async createLog(
    user: CurrentUserPayload,
    data: {
      action: string;
      entityType: string;
      entityId?: string;
      oldValue?: any;
      newValue?: any;
      ipAddress?: string;
      userAgent?: string;
    },
  ) {
    return this.prisma.auditLog.create({
      data: {
        companyId: user.companyId,
        branchId: user.branchId ?? null,
        userId: user.userId,
        action: data.action,
        entityType: data.entityType,
        entityId: data.entityId ?? null,
        oldValue: data.oldValue ? JSON.stringify(data.oldValue) : null,
        newValue: data.newValue ? JSON.stringify(data.newValue) : null,
        ipAddress: data.ipAddress ?? null,
        userAgent: data.userAgent ?? null,
      },
    });
  }
}
