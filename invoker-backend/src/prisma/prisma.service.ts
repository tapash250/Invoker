import { Injectable, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  async onModuleInit() {
    await this.$connect();
  }

  async onModuleDestroy() {
    await this.$disconnect();
  }

  /**
   * Returns a Prisma client instance scoped to a specific tenant.
   * All queries will be automatically filtered by companyId and optionally branchId.
   */
  getTenantScopedClient(companyId: string, branchId?: string | null) {
    const extended = this.$extends({
      query: {
        $allModels: {
          async findMany({ args, query, model }) {
            args.where = { ...args.where, companyId };
            if (branchId && model !== 'Company' && model !== 'Branch') {
              args.where = { ...args.where, branchId: branchId ?? null };
            }
            return query(args);
          },
          async findFirst({ args, query, model }) {
            args.where = { ...args.where, companyId };
            if (branchId && model !== 'Company' && model !== 'Branch') {
              args.where = { ...args.where, branchId: branchId ?? null };
            }
            return query(args);
          },
          async findUnique({ args, query, model }) {
            // findUnique requires the unique fields; we can't inject companyId here easily
            // so we rely on the service layer to validate ownership after retrieval
            return query(args);
          },
          async findFirstOrThrow({ args, query, model }) {
            args.where = { ...args.where, companyId };
            if (branchId && model !== 'Company' && model !== 'Branch') {
              args.where = { ...args.where, branchId: branchId ?? null };
            }
            return query(args);
          },
          async count({ args, query, model }) {
            args.where = { ...args.where, companyId };
            if (branchId && model !== 'Company' && model !== 'Branch') {
              args.where = { ...args.where, branchId: branchId ?? null };
            }
            return query(args);
          },
          async aggregate({ args, query, model }) {
            args.where = { ...args.where, companyId };
            if (branchId && model !== 'Company' && model !== 'Branch') {
              args.where = { ...args.where, branchId: branchId ?? null };
            }
            return query(args);
          },
        },
      },
    });

    return extended;
  }
}
