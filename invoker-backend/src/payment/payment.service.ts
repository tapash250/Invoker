import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CurrentUserPayload } from '../common/decorators/current-user.decorator';
import { PaymentMethod, PaymentStatus, DocumentStatus, Prisma } from '@prisma/client';

export interface CreatePaymentInput {
  invoiceId?: string;
  amount: string;
  method: PaymentMethod;
  notes?: string;
  receivedAmount?: string;
  changeAmount?: string;
  cardLastFour?: string;
  cardType?: string;
  mobileNumber?: string;
  authorizationCode?: string;
  branchId?: string;
}

export interface UpdatePaymentInput {
  status?: PaymentStatus;
  notes?: string;
  transactionId?: string;
  referenceNumber?: string;
}

@Injectable()
export class PaymentService {
  constructor(private readonly prisma: PrismaService) {}

  private buildTenantWhere(user: CurrentUserPayload) {
    const where: any = { companyId: user.companyId };
    if (user.branchId) {
      where.branchId = user.branchId;
    }
    return where;
  }

  async create(user: CurrentUserPayload, input: CreatePaymentInput) {
    const amount = parseFloat(input.amount);
    if (isNaN(amount) || amount <= 0) {
      throw new BadRequestException('Invalid payment amount');
    }

    let invoice = null;
    if (input.invoiceId) {
      invoice = await this.prisma.invoice.findFirst({
        where: {
          id: input.invoiceId,
          companyId: user.companyId,
        },
      });

      if (!invoice) {
        throw new NotFoundException('Invoice not found');
      }

      if (invoice.status === DocumentStatus.PAID) {
        throw new BadRequestException('Invoice is already fully paid');
      }

      if (amount > parseFloat(invoice.amountDue.toString())) {
        throw new BadRequestException('Payment amount exceeds remaining balance');
      }
    }

    const payment = await this.prisma.payment.create({
      data: {
        companyId: user.companyId,
        branchId: input.branchId ?? user.branchId ?? null,
        invoiceId: input.invoiceId ?? null,
        amount: new Prisma.Decimal(amount.toFixed(2)),
        method: input.method,
        status: PaymentStatus.PENDING,
        notes: input.notes ?? null,
        receivedAmount: input.receivedAmount
          ? new Prisma.Decimal(parseFloat(input.receivedAmount).toFixed(2))
          : null,
        changeAmount: input.changeAmount
          ? new Prisma.Decimal(parseFloat(input.changeAmount).toFixed(2))
          : null,
        cardLastFour: input.cardLastFour ?? null,
        cardType: input.cardType ?? null,
        mobileNumber: input.mobileNumber ?? null,
        authorizationCode: input.authorizationCode ?? null,
        createdById: user.userId,
      },
      include: {
        invoice: true,
        createdBy: { select: { firstName: true, lastName: true } },
      },
    });

    // If payment is for an invoice, update invoice amounts
    if (invoice) {
      const newAmountPaid = parseFloat(invoice.amountPaid.toString()) + amount;
      const totalAmount = parseFloat(invoice.totalAmount.toString());
      const newAmountDue = Math.max(0, totalAmount - newAmountPaid);
      const newStatus = newAmountDue <= 0 ? DocumentStatus.PAID : DocumentStatus.DUE;

      await this.prisma.invoice.update({
        where: { id: invoice.id },
        data: {
          amountPaid: new Prisma.Decimal(newAmountPaid.toFixed(2)),
          amountDue: new Prisma.Decimal(newAmountDue.toFixed(2)),
          status: newStatus,
        },
      });
    }

    // Create audit log
    await this.prisma.auditLog.create({
      data: {
        companyId: user.companyId,
        branchId: payment.branchId,
        userId: user.userId,
        action: 'PAYMENT_CREATED',
        entityType: 'payment',
        entityId: payment.id,
        newValue: JSON.stringify(payment),
      },
    });

    return payment;
  }

  async findAll(user: CurrentUserPayload) {
    const where = this.buildTenantWhere(user);
    return this.prisma.payment.findMany({
      where,
      include: {
        invoice: {
          select: {
            id: true,
            invoiceNumber: true,
            customerName: true,
          },
        },
        createdBy: { select: { firstName: true, lastName: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async findById(user: CurrentUserPayload, id: string) {
    const where = this.buildTenantWhere(user);
    where.id = id;

    const payment = await this.prisma.payment.findFirst({
      where,
      include: {
        invoice: true,
        createdBy: { select: { firstName: true, lastName: true } },
      },
    });

    if (!payment) {
      throw new NotFoundException('Payment not found');
    }

    return payment;
  }

  async updateStatus(user: CurrentUserPayload, id: string, input: UpdatePaymentInput) {
    const payment = await this.findById(user, id);

    if (payment.status === PaymentStatus.COMPLETED && input.status !== PaymentStatus.REFUNDED) {
      throw new ForbiddenException('Cannot modify a completed payment unless refunding');
    }

    const updated = await this.prisma.payment.update({
      where: { id },
      data: {
        status: input.status,
        notes: input.notes,
        transactionId: input.transactionId,
        referenceNumber: input.referenceNumber,
      },
      include: {
        invoice: true,
      },
    });

    // If marking as completed and linked to invoice, ensure invoice is updated
    if (input.status === PaymentStatus.COMPLETED && updated.invoice) {
      const invoice = await this.prisma.invoice.findUnique({
        where: { id: updated.invoice.id },
      });

      if (invoice && invoice.status !== DocumentStatus.PAID) {
        const newAmountPaid = parseFloat(invoice.amountPaid.toString()) + parseFloat(updated.amount.toString());
        const totalAmount = parseFloat(invoice.totalAmount.toString());
        const newAmountDue = Math.max(0, totalAmount - newAmountPaid);
        const newStatus = newAmountDue <= 0 ? DocumentStatus.PAID : DocumentStatus.DUE;

        await this.prisma.invoice.update({
          where: { id: invoice.id },
          data: {
            amountPaid: new Prisma.Decimal(newAmountPaid.toFixed(2)),
            amountDue: new Prisma.Decimal(newAmountDue.toFixed(2)),
            status: newStatus,
          },
        });
      }
    }

    // Create audit log
    await this.prisma.auditLog.create({
      data: {
        companyId: user.companyId,
        branchId: payment.branchId,
        userId: user.userId,
        action: 'PAYMENT_STATUS_UPDATED',
        entityType: 'payment',
        entityId: updated.id,
        oldValue: JSON.stringify(payment),
        newValue: JSON.stringify(updated),
      },
    });

    return updated;
  }

  async getStatistics(user: CurrentUserPayload) {
    const where = this.buildTenantWhere(user);

    const [totalPayments, totalCompleted, totalPending, totalFailed, totalRevenue] = await Promise.all([
      this.prisma.payment.count({ where }),
      this.prisma.payment.count({ where: { ...where, status: PaymentStatus.COMPLETED } }),
      this.prisma.payment.count({ where: { ...where, status: PaymentStatus.PENDING } }),
      this.prisma.payment.count({ where: { ...where, status: PaymentStatus.FAILED } }),
      this.prisma.payment.aggregate({
        where: { ...where, status: PaymentStatus.COMPLETED },
        _sum: { amount: true },
      }),
    ]);

    const byMethod = await this.prisma.payment.groupBy({
      by: ['method'],
      where: { ...where, status: PaymentStatus.COMPLETED },
      _sum: { amount: true },
      _count: { id: true },
    });

    return {
      totalPayments,
      totalCompleted,
      totalPending,
      totalFailed,
      totalRevenue: totalRevenue._sum.amount ?? 0,
      byMethod,
    };
  }
}
