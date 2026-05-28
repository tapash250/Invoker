import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CurrentUserPayload } from '../common/decorators/current-user.decorator';

@Injectable()
export class CompanyService {
  constructor(private readonly prisma: PrismaService) {}

  async findById(user: CurrentUserPayload, id: string) {
    if (id !== user.companyId) {
      throw new NotFoundException('Company not found');
    }

    const company = await this.prisma.company.findUnique({
      where: { id },
      include: {
        branches: { where: { isActive: true } },
        _count: {
          select: { users: true, invoices: true, reports: true, certificates: true },
        },
      },
    });

    if (!company) {
      throw new NotFoundException('Company not found');
    }

    return company;
  }

  async getDashboardStats(user: CurrentUserPayload) {
    const companyId = user.companyId;

    const [
      totalUsers,
      totalBranches,
      totalInvoices,
      totalReports,
      totalCertificates,
      totalPayments,
      recentInvoices,
      recentPayments,
    ] = await Promise.all([
      this.prisma.user.count({ where: { companyId, isActive: true } }),
      this.prisma.branch.count({ where: { companyId, isActive: true } }),
      this.prisma.invoice.count({ where: { companyId } }),
      this.prisma.report.count({ where: { companyId } }),
      this.prisma.certificate.count({ where: { companyId } }),
      this.prisma.payment.count({ where: { companyId } }),
      this.prisma.invoice.findMany({
        where: { companyId },
        orderBy: { createdAt: 'desc' },
        take: 5,
        select: {
          id: true,
          invoiceNumber: true,
          customerName: true,
          totalAmount: true,
          status: true,
          createdAt: true,
        },
      }),
      this.prisma.payment.findMany({
        where: { companyId },
        orderBy: { createdAt: 'desc' },
        take: 5,
        select: {
          id: true,
          amount: true,
          method: true,
          status: true,
          paidAt: true,
        },
      }),
    ]);

    return {
      counts: {
        users: totalUsers,
        branches: totalBranches,
        invoices: totalInvoices,
        reports: totalReports,
        certificates: totalCertificates,
        payments: totalPayments,
      },
      recentInvoices,
      recentPayments,
    };
  }
}
