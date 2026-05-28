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
import { RoleService, CreateRoleInput, UpdateRoleInput } from './role.service';
import { RequirePermissions } from '../common/decorators/require-permission.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { PermissionsGuard } from '../common/guards/permissions.guard';

class CreateRoleDto implements CreateRoleInput {
  name: string;
  description?: string;
  permissionIds?: string[];
}

class UpdateRoleDto implements UpdateRoleInput {
  name?: string;
  description?: string;
  permissionIds?: string[];
}

@ApiTags('Roles')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller('roles')
export class RoleController {
  constructor(private readonly roleService: RoleService) {}

  @Get()
  @RequirePermissions({ feature: 'user', action: 'list' })
  @ApiOperation({ summary: 'List all roles' })
  async findAll() {
    return this.roleService.findAll();
  }

  @Get(':id')
  @RequirePermissions({ feature: 'user', action: 'read' })
  @ApiOperation({ summary: 'Get role by ID' })
  async findById(@Param('id') id: string) {
    return this.roleService.findById(id);
  }

  @Post()
  @RequirePermissions({ feature: 'user', action: 'create' })
  @ApiOperation({ summary: 'Create a new role' })
  async create(@Body() dto: CreateRoleDto) {
    return this.roleService.create(dto);
  }

  @Patch(':id')
  @RequirePermissions({ feature: 'user', action: 'update' })
  @ApiOperation({ summary: 'Update role details' })
  async update(
    @Param('id') id: string,
    @Body() dto: UpdateRoleDto,
  ) {
    return this.roleService.update(id, dto);
  }

  @Delete(':id')
  @RequirePermissions({ feature: 'user', action: 'delete' })
  @ApiOperation({ summary: 'Delete a role' })
  async remove(@Param('id') id: string) {
    return this.roleService.remove(id);
  }
}
