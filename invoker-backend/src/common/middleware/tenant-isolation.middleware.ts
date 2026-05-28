import { Injectable, NestMiddleware, UnauthorizedException } from '@nestjs/common';
import { Request, Response, NextFunction } from 'express';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../../prisma/prisma.service';

export interface TenantRequest extends Request {
  tenantContext?: {
    companyId: string;
    branchId?: string | null;
    userId: string;
  };
}

/**
 * Middleware that extracts tenant information from JWT and attaches it to the request.
 * This ensures all downstream services can apply tenant isolation.
 */
@Injectable()
export class TenantIsolationMiddleware implements NestMiddleware {
  constructor(
    private readonly jwtService: JwtService,
    private readonly prisma: PrismaService,
  ) {}

  async use(req: TenantRequest, res: Response, next: NextFunction): Promise<void> {
    // Skip tenant isolation for public routes (auth, health checks)
    const publicPaths = ['/auth/login', '/auth/register', '/auth/refresh', '/health'];
    if (publicPaths.some((path) => req.path.startsWith(path))) {
      return next();
    }

    const authHeader = req.headers.authorization;
    if (!authHeader) {
      return next(); // Let the guard handle missing auth
    }

    const [type, token] = authHeader.split(' ');
    if (type !== 'Bearer' || !token) {
      return next();
    }

    try {
      const payload = this.jwtService.verify<{
        sub: string;
        companyId: string;
        branchId?: string | null;
      }>(token);

      // Validate company exists and is active
      const company = await this.prisma.company.findUnique({
        where: { id: payload.companyId },
      });

      if (!company || !company.isActive) {
        throw new UnauthorizedException('Invalid or inactive company tenant');
      }

      // Validate branch if provided
      if (payload.branchId) {
        const branch = await this.prisma.branch.findUnique({
          where: { id: payload.branchId },
        });

        if (!branch || branch.companyId !== payload.companyId || !branch.isActive) {
          throw new UnauthorizedException('Invalid or inactive branch context');
        }
      }

      req.tenantContext = {
        companyId: payload.companyId,
        branchId: payload.branchId ?? null,
        userId: payload.sub,
      };

      next();
    } catch (error) {
      if (error instanceof UnauthorizedException) {
        throw error;
      }
      next();
    }
  }
}
