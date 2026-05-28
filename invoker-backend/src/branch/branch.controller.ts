import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  UseGuards,
} from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { BranchService, CreateBranchInput, UpdateBranchInput } from './branch.service';
import { CurrentUser, CurrentUserPayload } from '../common/decorators/current-user.decorator';
import { RequirePermissions } from '../common/decorators/require-permission.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { PermissionsGuard } from '../common/guards/permissions.guard';

class CreateBranchDto implements CreateBranchInput {
  name: string;
  address?: string;
  phone?: string;
}

class UpdateBranchDto implements UpdateBranchInput {
  name?: string;
  address?: string;
  phone?: string;
  isActive?: boolean;
}

@ApiTags('Branches')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller('branches')
export class BranchController {
  constructor(private readonly branchService: BranchService) {}

  @Get()
  @RequirePermissions({ feature: 'user', action: 'list' })
  @ApiOperation({ summary: 'List all branches in company' })
  async findAll(@CurrentUser() user: CurrentUserPayload) {
    return this.branchService.findAll(user);
  }

  @Get(':id')
  @RequirePermissions({ feature: 'user', action: 'read' })
  @ApiOperation({ summary: 'Get branch by ID' })
  async findById(
    @CurrentUser() user: CurrentUserPayload,
    @Param('id') id: string,
  ) {
    return this.branchService.findById(user, id);
  }

  @Post()
  @RequirePermissions({ feature: 'user', action: 'create' })
  @ApiOperation({ summary: 'Create a new branch' })
  async create(
    @CurrentUser() user: CurrentUserPayload,
    @Body() dto: CreateBranchDto,
  ) {
    return this.branchService.create(user, dto);
  }

  @Patch(':id')
  @RequirePermissions({ feature: 'user', action: 'update' })
  @ApiOperation({ summary: 'Update branch details' })
  async update(
    @CurrentUser() user: CurrentUserPayload,
    @Param('id') id: string,
    @Body() dto: UpdateBranchDto,
  ) {
    return this.branchService.update(user, id, dto);
  }

  @Delete(':id')
  @RequirePermissions({ feature: 'user', action: 'delete' })
  @ApiOperation({ summary: 'Deactivate a branch' })
  async remove(
    @CurrentUser() user: CurrentUserPayload,
    @Param('id') id: string,
  ) {
    return this.branchService.remove(user, id);
  }
}
