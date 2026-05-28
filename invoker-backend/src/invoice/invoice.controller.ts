import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  HttpCode,
  HttpStatus,
  UseGuards,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth, ApiQuery } from '@nestjs/swagger';
import { InvoiceService } from './invoice.service';
import { CreateInvoiceDto } from './dto/create-invoice.dto';
import { UpdateInvoiceDto } from './dto/update-invoice.dto';
import { QueryInvoiceDto } from './dto/query-invoice.dto';
import { CurrentUser, CurrentUserPayload } from '../common/decorators/current-user.decorator';
import { RequirePermissions } from '../common/decorators/require-permission.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { PermissionsGuard } from '../common/guards/permissions.guard';

@ApiTags('Invoices')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller('invoices')
export class InvoiceController {
  constructor(private readonly invoiceService: InvoiceService) {}

  @Post()
  @RequirePermissions({ feature: 'invoice', action: 'create' })
  @ApiOperation({ summary: 'Create a new invoice' })
  @ApiResponse({ status: 201, description: 'Invoice created successfully' })
  @ApiResponse({ status: 409, description: 'Invoice number already exists' })
  @ApiResponse({ status: 403, description: 'Insufficient permissions' })
  async create(
    @CurrentUser() user: CurrentUserPayload,
    @Body() dto: CreateInvoiceDto,
  ) {
    return this.invoiceService.create(user, dto);
  }

  @Get()
  @RequirePermissions({ feature: 'invoice', action: 'list' })
  @ApiOperation({ summary: 'List invoices with filtering and pagination' })
  @ApiResponse({ status: 200, description: 'List of invoices' })
  async findAll(
    @CurrentUser() user: CurrentUserPayload,
    @Query() query: QueryInvoiceDto,
  ) {
    return this.invoiceService.findAll(user, query);
  }

  @Get('statistics')
  @RequirePermissions({ feature: 'invoice', action: 'read' })
  @ApiOperation({ summary: 'Get invoice statistics for dashboard' })
  @ApiResponse({ status: 200, description: 'Invoice statistics' })
  async getStatistics(@CurrentUser() user: CurrentUserPayload) {
    return this.invoiceService.getStatistics(user);
  }

  @Get(':id')
  @RequirePermissions({ feature: 'invoice', action: 'read' })
  @ApiOperation({ summary: 'Get a single invoice by ID' })
  @ApiResponse({ status: 200, description: 'Invoice found' })
  @ApiResponse({ status: 404, description: 'Invoice not found' })
  async findOne(
    @CurrentUser() user: CurrentUserPayload,
    @Param('id') id: string,
  ) {
    return this.invoiceService.findOne(user, id);
  }

  @Patch(':id')
  @RequirePermissions({ feature: 'invoice', action: 'update' })
  @ApiOperation({ summary: 'Update an existing invoice' })
  @ApiResponse({ status: 200, description: 'Invoice updated successfully' })
  @ApiResponse({ status: 404, description: 'Invoice not found' })
  @ApiResponse({ status: 403, description: 'Cannot modify paid invoice' })
  async update(
    @CurrentUser() user: CurrentUserPayload,
    @Param('id') id: string,
    @Body() dto: UpdateInvoiceDto,
  ) {
    return this.invoiceService.update(user, id, dto);
  }

  @Delete(':id')
  @RequirePermissions({ feature: 'invoice', action: 'delete' })
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete an invoice' })
  @ApiResponse({ status: 204, description: 'Invoice deleted successfully' })
  @ApiResponse({ status: 404, description: 'Invoice not found' })
  @ApiResponse({ status: 403, description: 'Cannot delete paid invoice' })
  async remove(
    @CurrentUser() user: CurrentUserPayload,
    @Param('id') id: string,
  ) {
    await this.invoiceService.remove(user, id);
  }
}
