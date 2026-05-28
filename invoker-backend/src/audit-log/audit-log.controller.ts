import { Controller, Get, Query, Param, UseGuards } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { AuditLogService, QueryAuditLogInput } from './audit-log.service';
import { CurrentUser, CurrentUserPayload } from '../common/decorators/current-user.decorator';
import { RequirePermissions } from '../common/decorators/require-permission.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { PermissionsGuard } from '../common/guards/permissions.guard';

class QueryAuditLogDto implements QueryAuditLogInput {
  action?: string;
  entityType?: string;
  entityId?: string;
  dateFrom?: string;
  dateTo?: string;
  page?: number;
  limit?: number;
}

@ApiTags('Audit Logs')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller('audit-logs')
export class AuditLogController {
  constructor(private readonly auditLogService: AuditLogService) {}

  @Get()
  @RequirePermissions({ feature: 'user', action: 'read' })
  @ApiOperation({ summary: 'List audit logs with filtering' })
  async findAll(
    @CurrentUser() user: CurrentUserPayload,
    @Query() query: QueryAuditLogDto,
  ) {
    return this.auditLogService.findAll(user, query);
  }

  @Get(':id')
  @RequirePermissions({ feature: 'user', action: 'read' })
  @ApiOperation({ summary: 'Get audit log by ID' })
  async findById(
    @CurrentUser() user: CurrentUserPayload,
    @Param('id') id: string,
  ) {
    return this.auditLogService.findById(user, id);
  }
}
