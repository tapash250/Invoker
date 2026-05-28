import {
  Controller,
  Get,
  Post,
  Patch,
  Body,
  Param,
  UseGuards,
} from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { PaymentService, CreatePaymentInput, UpdatePaymentInput } from './payment.service';
import { CurrentUser, CurrentUserPayload } from '../common/decorators/current-user.decorator';
import { RequirePermissions } from '../common/decorators/require-permission.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { PermissionsGuard } from '../common/guards/permissions.guard';
import { PaymentMethod, PaymentStatus } from '@prisma/client';
import { IsEnum, IsOptional, IsString, IsDecimal } from 'class-validator';

class CreatePaymentDto implements CreatePaymentInput {
  @IsOptional()
  @IsString()
  invoiceId?: string;

  @IsDecimal({ decimal_digits: '0,2' })
  amount: string;

  @IsEnum(PaymentMethod)
  method: PaymentMethod;

  @IsOptional()
  @IsString()
  notes?: string;

  @IsOptional()
  @IsDecimal({ decimal_digits: '0,2' })
  receivedAmount?: string;

  @IsOptional()
  @IsDecimal({ decimal_digits: '0,2' })
  changeAmount?: string;

  @IsOptional()
  @IsString()
  cardLastFour?: string;

  @IsOptional()
  @IsString()
  cardType?: string;

  @IsOptional()
  @IsString()
  mobileNumber?: string;

  @IsOptional()
  @IsString()
  authorizationCode?: string;

  @IsOptional()
  @IsString()
  branchId?: string;
}

class UpdatePaymentDto implements UpdatePaymentInput {
  @IsOptional()
  @IsEnum(PaymentStatus)
  status?: PaymentStatus;

  @IsOptional()
  @IsString()
  notes?: string;

  @IsOptional()
  @IsString()
  transactionId?: string;

  @IsOptional()
  @IsString()
  referenceNumber?: string;
}

@ApiTags('Payments')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller('payments')
export class PaymentController {
  constructor(private readonly paymentService: PaymentService) {}

  @Post()
  @RequirePermissions({ feature: 'payment', action: 'create' })
  @ApiOperation({ summary: 'Create a new payment' })
  @ApiResponse({ status: 201, description: 'Payment created' })
  @ApiResponse({ status: 400, description: 'Invalid payment amount or invoice already paid' })
  async create(
    @CurrentUser() user: CurrentUserPayload,
    @Body() dto: CreatePaymentDto,
  ) {
    return this.paymentService.create(user, dto);
  }

  @Get()
  @RequirePermissions({ feature: 'payment', action: 'list' })
  @ApiOperation({ summary: 'List all payments' })
  async findAll(@CurrentUser() user: CurrentUserPayload) {
    return this.paymentService.findAll(user);
  }

  @Get('statistics')
  @RequirePermissions({ feature: 'payment', action: 'read' })
  @ApiOperation({ summary: 'Get payment statistics' })
  async getStatistics(@CurrentUser() user: CurrentUserPayload) {
    return this.paymentService.getStatistics(user);
  }

  @Get(':id')
  @RequirePermissions({ feature: 'payment', action: 'read' })
  @ApiOperation({ summary: 'Get payment by ID' })
  async findById(
    @CurrentUser() user: CurrentUserPayload,
    @Param('id') id: string,
  ) {
    return this.paymentService.findById(user, id);
  }

  @Patch(':id/status')
  @RequirePermissions({ feature: 'payment', action: 'update' })
  @ApiOperation({ summary: 'Update payment status' })
  async updateStatus(
    @CurrentUser() user: CurrentUserPayload,
    @Param('id') id: string,
    @Body() dto: UpdatePaymentDto,
  ) {
    return this.paymentService.updateStatus(user, id, dto);
  }
}
