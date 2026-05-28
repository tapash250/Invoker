import { SetMetadata } from '@nestjs/common';

export const PERMISSIONS_KEY = 'permissions';

export interface PermissionRequirement {
  feature: string;
  action: string;
}

/**
 * Decorator to specify required permissions for a route handler.
 * Usage: @RequirePermissions({ feature: 'invoice', action: 'create' })
 * Or multiple: @RequirePermissions({ feature: 'invoice', action: 'create' }, { feature: 'invoice', action: 'update' })
 */
export const RequirePermissions = (...permissions: PermissionRequirement[]) =>
  SetMetadata(PERMISSIONS_KEY, permissions);
