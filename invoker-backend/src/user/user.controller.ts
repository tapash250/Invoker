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
import { ApiTags, ApiBearerAuth, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { UserService, CreateUserInput, UpdateUserInput } from './user.service';
import { CurrentUser, CurrentUserPayload } from '../common/decorators/current-user.decorator';
import { RequirePermissions } from '../common/decorators/require-permission.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { PermissionsGuard } from '../common/guards/permissions.guard';

class CreateUserDto implements CreateUserInput {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  branchId?: string | null;
  roleIds?: string[];
  isActive?: boolean;
}

class UpdateUserDto implements UpdateUserInput {
  email?: string;
  firstName?: string;
  lastName?: string;
  branchId?: string | null;
  roleIds?: string[];
  isActive?: boolean;
  avatarUrl?: string;
}

@ApiTags('Users')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller('users')
export class UserController {
  constructor(private readonly userService: UserService) {}

  @Get()
  @RequirePermissions({ feature: 'user', action: 'list' })
  @ApiOperation({ summary: 'List all users in company' })
  async findAll(@CurrentUser() user: CurrentUserPayload) {
    return this.userService.findAll(user);
  }

  @Get('me')
  @RequirePermissions({ feature: 'user', action: 'read' })
  @ApiOperation({ summary: 'Get current user profile' })
  async getMe(@CurrentUser() user: CurrentUserPayload) {
    return this.userService.findById(user, user.userId);
  }

  @Get(':id')
  @RequirePermissions({ feature: 'user', action: 'read' })
  @ApiOperation({ summary: 'Get user by ID' })
  @ApiResponse({ status: 404, description: 'User not found' })
  async findById(
    @CurrentUser() user: CurrentUserPayload,
    @Param('id') id: string,
  ) {
    return this.userService.findById(user, id);
  }

  @Post()
  @RequirePermissions({ feature: 'user', action: 'create' })
  @ApiOperation({ summary: 'Create a new user' })
  @ApiResponse({ status: 409, description: 'User already exists' })
  async create(
    @CurrentUser() user: CurrentUserPayload,
    @Body() dto: CreateUserDto,
  ) {
    return this.userService.create(user, dto);
  }

  @Patch(':id')
  @RequirePermissions({ feature: 'user', action: 'update' })
  @ApiOperation({ summary: 'Update user details' })
  async update(
    @CurrentUser() user: CurrentUserPayload,
    @Param('id') id: string,
    @Body() dto: UpdateUserDto,
  ) {
    return this.userService.update(user, id, dto);
  }

  @Delete(':id')
  @RequirePermissions({ feature: 'user', action: 'delete' })
  @ApiOperation({ summary: 'Deactivate a user' })
  async remove(
    @CurrentUser() user: CurrentUserPayload,
    @Param('id') id: string,
  ) {
    return this.userService.remove(user, id);
  }
}
