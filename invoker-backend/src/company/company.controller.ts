import { Controller, Get, Param, UseGuards } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { CompanyService } from './company.service';
import { CurrentUser, CurrentUserPayload } from '../common/decorators/current-user.decorator';
import { RequirePermissions } from '../common/decorators/require-permission.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { PermissionsGuard } from '../common/guards/permissions.guard';

@ApiTags('Company')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller('companies')
export class CompanyController {
  constructor(private readonly companyService: CompanyService) {}

  @Get('me')
  @RequirePermissions({ feature: 'user', action: 'read' })
  @ApiOperation({ summary: 'Get current user company details' })
  async getMyCompany(@CurrentUser() user: CurrentUserPayload) {
    return this.companyService.findById(user, user.companyId);
  }

  @Get('dashboard')
  @RequirePermissions({ feature: 'user', action: 'read' })
  @ApiOperation({ summary: 'Get dashboard statistics for company' })
  async getDashboard(@CurrentUser() user: CurrentUserPayload) {
    return this.companyService.getDashboardStats(user);
  }

  @Get(':id')
  @RequirePermissions({ feature: 'user', action: 'read' })
  @ApiOperation({ summary: 'Get company by ID' })
  @ApiResponse({ status: 404, description: 'Company not found' })
  async findById(
    @CurrentUser() user: CurrentUserPayload,
    @Param('id') id: string,
  ) {
    return this.companyService.findById(user, id);
  }
}
