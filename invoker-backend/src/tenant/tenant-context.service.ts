import { Injectable } from '@nestjs/common';

export interface TenantContext {
  companyId: string;
  branchId?: string | null;
  userId: string;
  roles: string[];
  permissions: string[];
}

@Injectable()
export class TenantContextService {
  private readonly storage = new Map<string, TenantContext>();

  set(contextId: string, context: TenantContext): void {
    this.storage.set(contextId, context);
  }

  get(contextId: string): TenantContext | undefined {
    return this.storage.get(contextId);
  }

  delete(contextId: string): void {
    this.storage.delete(contextId);
  }

  getCurrentContext(): TenantContext | undefined {
    // In a real async context, we'd use AsyncLocalStorage
    // For this implementation, we use the request-scoped approach via decorators
    return undefined;
  }
}
