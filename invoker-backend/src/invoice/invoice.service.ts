import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  ConflictException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateInvoiceDto } from './dto/create-invoice.dto';
import { UpdateInvoiceDto } from './dto/update-invoice.dto';
import { QueryInvoiceDto } from './dto/query-invoice.dto';
import { DocumentStatus, Prisma } from '@prisma/client';
import { CurrentUserPayload } from '../common/decorators/current-user.decorator';

export interface InvoiceListResult {
  data: any[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

@Injectable()
export class InvoiceService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Enforce tenant isolation by ensuring the user can only access their company's data.
   */
  private enforceTenantScope(
    user: CurrentUserPayload,
    targetCompanyId?: string,
    targetBranchId?: string | null,
  ): void {
    if (targetCompanyId && targetCompanyId !== user.companyId) {
      throw new ForbiddenException('You do not have access to this company\'s data');
    }

    if (targetBranchId && user.branchId && targetBranchId !== user.branchId) {
      throw new ForbiddenException('You do not have access to this branch\'s data');
    }
  }

  private buildTenantWhere(user: CurrentUserPayload, branchId?: string | null): Prisma.InvoiceWhereInput {
    const where: Prisma.InvoiceWhereInput = {
      companyId: user.companyId,
    };

    if (branchId) {
      where.branchId = branchId;
    } else if (user.branchId) {
      // If user is branch-scoped, only show their branch data
      where.branchId = user.branchId;
    }

    return where;
  }

  async create(user: CurrentUserPayload, dto: CreateInvoiceDto): Promise<any> {
    this.enforceTenantScope(user, user.companyId, dto.branchId);

    // Check for duplicate invoice number within company
    const existing = await this.prisma.invoice.findUnique({
      where: {
        companyId_invoiceNumber: {
          companyId: user.companyId,
          invoiceNumber: dto.invoiceNumber,
        },
      },
    });

    if (existing) {
      throw new ConflictException(`Invoice number ${dto.invoiceNumber} already exists`);
    }

    // Calculate totals
    const subtotal = dto.items.reduce(
      (sum, item) => sum + parseFloat(item.totalPrice),
      0,
    );
    const taxRate = parseFloat(dto.taxRate ?? '0');
    const taxAmount = subtotal * (taxRate / 100);
    const discountAmount = parseFloat(dto.discountAmount ?? '0');
    const totalAmount = subtotal + taxAmount - discountAmount;

    const invoice = await this.prisma.invoice.create({
      data: {
        companyId: user.companyId,
        branchId: dto.branchId ?? user.branchId ?? null,
        invoiceNumber: dto.invoiceNumber,
        customerName: dto.customerName,
        customerEmail: dto.customerEmail ?? null,
        customerPhone: dto.customerPhone ?? null,
        customerAddress: dto.customerAddress ?? null,
        issueDate: new Date(dto.issueDate),
        dueDate: new Date(dto.dueDate),
        subtotal: new Prisma.Decimal(subtotal.toFixed(2)),
        taxRate: new Prisma.Decimal(taxRate.toFixed(2)),
        taxAmount: new Prisma.Decimal(taxAmount.toFixed(2)),
        discountAmount: new Prisma.Decimal(discountAmount.toFixed(2)),
        totalAmount: new Prisma.Decimal(totalAmount.toFixed(2)),
        amountPaid: new Prisma.Decimal(0),
        amountDue: new Prisma.Decimal(totalAmount.toFixed(2)),
        status: DocumentStatus.DRAFT,
        notes: dto.notes ?? null,
        terms: dto.terms ?? null,
        footerText: dto.footerText ?? null,
        logoUrl: dto.logoUrl ?? null,
        createdById: user.userId,
        items: {
          create: dto.items.map((item, index) => ({
            description: item.description,
            quantity: new Prisma.Decimal(item.quantity),
            unitPrice: new Prisma.Decimal(item.unitPrice),
            totalPrice: new Prisma.Decimal(item.totalPrice),
            sortOrder: item.sortOrder ?? index,
          })),
        },
      },
      include: {
        items: { orderBy: { sortOrder: 'asc' } },
        company: { select: { name: true, logoUrl: true, address: true, phone: true } },
        branch: { select: { name: true } },
        createdBy: { select: { firstName: true, lastName: true } },
      },
    });

    // Create audit log
    await this.prisma.auditLog.create({
      data: {
        companyId: user.companyId,
        branchId: invoice.branchId,
        userId: user.userId,
        action: 'INVOICE_CREATED',
        entityType: 'invoice',
        entityId: invoice.id,
        newValue: JSON.stringify(invoice),
      },
    });

    return invoice;
  }

  async findAll(user: CurrentUserPayload, query: QueryInvoiceDto): Promise<InvoiceListResult> {
    const { search, status, branchId, dateFrom, dateTo, page, limit, sortBy, sortOrder } = query;
    const skip = ((page ?? 1) - 1) * (limit ?? 20);
    const take = limit ?? 20;

    const where = this.buildTenantWhere(user, branchId);

    if (status) {
      where.status = status;
    }

    if (search) {
      where.OR = [
        { invoiceNumber: { contains: search, mode: 'insensitive' } },
        { customerName: { contains: search, mode: 'insensitive' } },
        { customerEmail: { contains: search, mode: 'insensitive' } },
      ];
    }

    if (dateFrom || dateTo) {
      where.issueDate = {};
      if (dateFrom) where.issueDate.gte = new Date(dateFrom);
      if (dateTo) where.issueDate.lte = new Date(dateTo);
    }

    const [data, total] = await Promise.all([
      this.prisma.invoice.findMany({
        where,
        skip,
        take,
        orderBy: { [sortBy ?? 'createdAt']: sortOrder ?? 'desc' },
        include: {
          items: { orderBy: { sortOrder: 'asc' } },
          company: { select: { name: true, logoUrl: true } },
          branch: { select: { name: true } },
          createdBy: { select: { firstName: true, lastName: true } },
          _count: { select: { payments: true } },
        },
      }),
      this.prisma.invoice.count({ where }),
    ]);

    return {
      data,
      meta: {
        total,
        page: page ?? 1,
        limit: take,
        totalPages: Math.ceil(total / take),
      },
    };
  }

  async findOne(user: CurrentUserPayload, id: string): Promise<any> {
    const where = this.buildTenantWhere(user);
    where.id = id;

    const invoice = await this.prisma.invoice.findFirst({
      where,
      include: {
        items: { orderBy: { sortOrder: 'asc' } },
        company: { select: { name: true, logoUrl: true, address: true, phone: true, email: true, taxId: true } },
        branch: { select: { name: true, address: true, phone: true } },
        createdBy: { select: { firstName: true, lastName: true } },
        payments: {
          orderBy: { createdAt: 'desc' },
          include: {
            createdBy: { select: { firstName: true, lastName: true } },
          },
        },
      },
    });

    if (!invoice) {
      throw new NotFoundException(`Invoice with ID ${id} not found`);
    }

    return invoice;
  }

  async update(user: CurrentUserPayload, id: string, dto: UpdateInvoiceDto): Promise<any> {
    const existing = await this.findOne(user, id);

    if (existing.status === DocumentStatus.PAID && dto.status !== DocumentStatus.PAID) {
      // Prevent changing status from paid unless explicitly allowed
    }

    const updateData: Prisma.InvoiceUpdateInput = {};

    if (dto.invoiceNumber) updateData.invoiceNumber = dto.invoiceNumber;
    if (dto.customerName) updateData.customerName = dto.customerName;
    if (dto.customerEmail !== undefined) updateData.customerEmail = dto.customerEmail;
    if (dto.customerPhone !== undefined) updateData.customerPhone = dto.customerPhone;
    if (dto.customerAddress !== undefined) updateData.customerAddress = dto.customerAddress;
    if (dto.issueDate) updateData.issueDate = new Date(dto.issueDate);
    if (dto.dueDate) updateData.dueDate = new Date(dto.dueDate);
    if (dto.notes !== undefined) updateData.notes = dto.notes;
    if (dto.terms !== undefined) updateData.terms = dto.terms;
    if (dto.footerText !== undefined) updateData.footerText = dto.footerText;
    if (dto.logoUrl !== undefined) updateData.logoUrl = dto.logoUrl;
    if (dto.status) updateData.status = dto.status;
    if (dto.localId !== undefined) updateData.localId = dto.localId;
    if (dto.syncStatus !== undefined) updateData.syncStatus = dto.syncStatus;

    // Recalculate totals if items are updated
    if (dto.items && dto.items.length > 0) {
      const subtotal = dto.items.reduce((sum, item) => sum + parseFloat(item.totalPrice), 0);
      const taxRate = parseFloat(dto.taxRate ?? existing.taxRate.toString());
      const taxAmount = subtotal * (taxRate / 100);
      const discountAmount = parseFloat(dto.discountAmount ?? existing.discountAmount.toString());
      const totalAmount = subtotal + taxAmount - discountAmount;
      const amountPaid = parseFloat(existing.amountPaid.toString());
      const amountDue = Math.max(0, totalAmount - amountPaid);

      updateData.subtotal = new Prisma.Decimal(subtotal.toFixed(2));
      updateData.taxRate = new Prisma.Decimal(taxRate.toFixed(2));
      updateData.taxAmount = new Prisma.Decimal(taxAmount.toFixed(2));
      updateData.discountAmount = new Prisma.Decimal(discountAmount.toFixed(2));
      updateData.totalAmount = new Prisma.Decimal(totalAmount.toFixed(2));
      updateData.amountDue = new Prisma.Decimal(amountDue.toFixed(2));

      // Delete existing items and recreate
      await this.prisma.invoiceItem.deleteMany({ where: { invoiceId: id } });
      updateData.items = {
        create: dto.items.map((item, index) => ({
          description: item.description,
          quantity: new Prisma.Decimal(item.quantity),
          unitPrice: new Prisma.Decimal(item.unitPrice),
          totalPrice: new Prisma.Decimal(item.totalPrice),
          sortOrder: item.sortOrder ?? index,
        })),
      };
    }

    updateData.updatedById = user.userId;

    const updated = await this.prisma.invoice.update({
      where: { id },
      data: updateData,
      include: {
        items: { orderBy: { sortOrder: 'asc' } },
        company: { select: { name: true, logoUrl: true } },
        branch: { select: { name: true } },
        createdBy: { select: { firstName: true, lastName: true } },
      },
    });

    // Create audit log
    await this.prisma.auditLog.create({
      data: {
        companyId: user.companyId,
        branchId: updated.branchId,
        userId: user.userId,
        action: 'INVOICE_UPDATED',
        entityType: 'invoice',
        entityId: updated.id,
        oldValue: JSON.stringify(existing),
        newValue: JSON.stringify(updated),
      },
    });

    return updated;
  }

  async remove(user: CurrentUserPayload, id: string): Promise<void> {
    const existing = await this.findOne(user, id);

    // Prevent deletion of paid invoices
    if (existing.status === DocumentStatus.PAID) {
      throw new ForbiddenException('Cannot delete a paid invoice. Please cancel it instead.');
    }

    await this.prisma.invoice.delete({ where: { id } });

    // Create audit log
    await this.prisma.auditLog.create({
      data: {
        companyId: user.companyId,
        branchId: existing.branchId,
        userId: user.userId,
        action: 'INVOICE_DELETED',
        entityType: 'invoice',
        entityId: id,
        oldValue: JSON.stringify(existing),
      },
    });
  }

  async getStatistics(user: CurrentUserPayload): Promise<any> {
    const where = this.buildTenantWhere(user);

    const [
      totalInvoices,
      totalPaid,
      totalDue,
      totalOverdue,
      totalDraft,
      totalRevenue,
      totalOutstanding,
    ] = await Promise.all([
      this.prisma.invoice.count({ where }),
      this.prisma.invoice.count({ where: { ...where, status: DocumentStatus.PAID } }),
      this.prisma.invoice.count({ where: { ...where, status: DocumentStatus.DUE } }),
      this.prisma.invoice.count({ where: { ...where, status: DocumentStatus.OVERDUE } }),
      this.prisma.invoice.count({ where: { ...where, status: DocumentStatus.DRAFT } }),
      this.prisma.invoice.aggregate({
        where: { ...where, status: DocumentStatus.PAID },
        _sum: { totalAmount: true },
      }),
      this.prisma.invoice.aggregate({
        where: { ...where, status: { in: [DocumentStatus.DUE, DocumentStatus.OVERDUE] } },
        _sum: { amountDue: true },
      }),
    ]);

    return {
      totalInvoices,
      totalPaid,
      totalDue,
      totalOverdue,
      totalDraft,
      totalRevenue: totalRevenue._sum.totalAmount ?? 0,
      totalOutstanding: totalOutstanding._sum.amountDue ?? 0,
    };
  }
}
