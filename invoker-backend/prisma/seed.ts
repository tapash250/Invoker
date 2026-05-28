import { PrismaClient, DocumentStatus, PaymentMethod, PaymentStatus } from '@prisma/client';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Seeding database...');

  // Create Company
  const company = await prisma.company.create({
    data: {
      name: 'Invoker Demo Corp',
      slug: 'invoker-demo',
      address: '123 Business Ave, Tech City, TC 12345',
      phone: '+1-555-0100',
      email: 'contact@invoker.demo',
      taxId: 'TAX-123456789',
      currency: 'USD',
    },
  });
  console.log(`✅ Created company: ${company.name}`);

  // Create Branches
  const branch1 = await prisma.branch.create({
    data: {
      companyId: company.id,
      name: 'Main Headquarters',
      address: '123 Business Ave, Tech City, TC 12345',
      phone: '+1-555-0101',
    },
  });

  const branch2 = await prisma.branch.create({
    data: {
      companyId: company.id,
      name: 'Downtown Branch',
      address: '456 Commerce St, Tech City, TC 12346',
      phone: '+1-555-0102',
    },
  });
  console.log(`✅ Created 2 branches`);

  // Create Roles and Permissions
  const permissions = [
    { feature: 'invoice', action: 'create' },
    { feature: 'invoice', action: 'read' },
    { feature: 'invoice', action: 'update' },
    { feature: 'invoice', action: 'delete' },
    { feature: 'invoice', action: 'list' },
    { feature: 'invoice', action: 'export' },
    { feature: 'report', action: 'create' },
    { feature: 'report', action: 'read' },
    { feature: 'report', action: 'update' },
    { feature: 'report', action: 'delete' },
    { feature: 'report', action: 'list' },
    { feature: 'certificate', action: 'create' },
    { feature: 'certificate', action: 'read' },
    { feature: 'certificate', action: 'update' },
    { feature: 'certificate', action: 'delete' },
    { feature: 'certificate', action: 'list' },
    { feature: 'payment', action: 'create' },
    { feature: 'payment', action: 'read' },
    { feature: 'payment', action: 'update' },
    { feature: 'payment', action: 'delete' },
    { feature: 'payment', action: 'list' },
    { feature: 'user', action: 'create' },
    { feature: 'user', action: 'read' },
    { feature: 'user', action: 'update' },
    { feature: 'user', action: 'delete' },
    { feature: 'user', action: 'list' },
  ];

  const createdPermissions = await Promise.all(
    permissions.map((perm) =>
      prisma.permission.upsert({
        where: { feature_action: { feature: perm.feature, action: perm.action } },
        update: {},
        create: perm,
      }),
    ),
  );
  console.log(`✅ Created ${createdPermissions.length} permissions`);

  const adminRole = await prisma.role.create({
    data: {
      name: 'Admin',
      description: 'Full system access',
      isSystem: true,
      permissions: {
        create: createdPermissions.map((perm) => ({
          permission: { connect: { id: perm.id } },
        })),
      },
    },
  });

  const managerRole = await prisma.role.create({
    data: {
      name: 'Manager',
      description: 'Can manage invoices, reports, and certificates',
      isSystem: true,
      permissions: {
        create: createdPermissions
          .filter((p) => ['invoice', 'report', 'certificate', 'payment'].includes(p.feature))
          .map((perm) => ({
            permission: { connect: { id: perm.id } },
          })),
      },
    },
  });

  const cashierRole = await prisma.role.create({
    data: {
      name: 'Cashier',
      description: 'Can create invoices and process payments',
      isSystem: true,
      permissions: {
        create: createdPermissions
          .filter(
            (p) =>
              (p.feature === 'invoice' && ['create', 'read', 'list'].includes(p.action)) ||
              (p.feature === 'payment' && ['create', 'read', 'list'].includes(p.action)),
          )
          .map((perm) => ({
            permission: { connect: { id: perm.id } },
          })),
      },
    },
  });
  console.log(`✅ Created 3 roles`);

  // Create Users
  const passwordHash = await bcrypt.hash('password123', 12);

  const adminUser = await prisma.user.create({
    data: {
      companyId: company.id,
      branchId: branch1.id,
      email: 'admin@invoker.demo',
      passwordHash,
      firstName: 'System',
      lastName: 'Administrator',
      roles: {
        create: [{ role: { connect: { id: adminRole.id } } }],
      },
    },
  });

  const managerUser = await prisma.user.create({
    data: {
      companyId: company.id,
      branchId: branch2.id,
      email: 'manager@invoker.demo',
      passwordHash,
      firstName: 'Branch',
      lastName: 'Manager',
      roles: {
        create: [{ role: { connect: { id: managerRole.id } } }],
      },
    },
  });

  const cashierUser = await prisma.user.create({
    data: {
      companyId: company.id,
      branchId: branch1.id,
      email: 'cashier@invoker.demo',
      passwordHash,
      firstName: 'Front',
      lastName: 'Cashier',
      roles: {
        create: [{ role: { connect: { id: cashierRole.id } } }],
      },
    },
  });
  console.log(`✅ Created 3 users`);

  // Create Sample Invoices
  const sampleInvoices = [
    {
      invoiceNumber: 'INV-2024-001',
      customerName: 'Acme Corporation',
      customerEmail: 'billing@acme.com',
      customerPhone: '+1-555-0201',
      customerAddress: '789 Industrial Way, Factory Town, FT 23456',
      issueDate: new Date('2024-01-15'),
      dueDate: new Date('2024-02-15'),
      subtotal: 2500.0,
      taxRate: 10.0,
      taxAmount: 250.0,
      discountAmount: 0,
      totalAmount: 2750.0,
      amountPaid: 2750.0,
      amountDue: 0,
      status: DocumentStatus.PAID,
      notes: 'Payment received in full via bank transfer',
      items: [
        { description: 'Consulting Services - January 2024', quantity: 40, unitPrice: 50.0, totalPrice: 2000.0 },
        { description: 'Software License - Annual', quantity: 1, unitPrice: 500.0, totalPrice: 500.0 },
      ],
    },
    {
      invoiceNumber: 'INV-2024-002',
      customerName: 'Global Logistics Inc',
      customerEmail: 'accounts@global-logistics.com',
      customerPhone: '+1-555-0202',
      customerAddress: '321 Shipping Lane, Port City, PC 34567',
      issueDate: new Date('2024-02-01'),
      dueDate: new Date('2024-03-01'),
      subtotal: 4500.0,
      taxRate: 8.0,
      taxAmount: 360.0,
      discountAmount: 100.0,
      totalAmount: 4760.0,
      amountPaid: 2000.0,
      amountDue: 2760.0,
      status: DocumentStatus.DUE,
      notes: 'Partial payment received',
      items: [
        { description: 'Freight Management Platform Setup', quantity: 1, unitPrice: 3000.0, totalPrice: 3000.0 },
        { description: 'Training Sessions (5 hours)', quantity: 5, unitPrice: 200.0, totalPrice: 1000.0 },
        { description: 'Integration Services', quantity: 1, unitPrice: 500.0, totalPrice: 500.0 },
      ],
    },
    {
      invoiceNumber: 'INV-2024-003',
      customerName: 'TechStart Solutions',
      customerEmail: 'finance@techstart.io',
      customerPhone: '+1-555-0203',
      customerAddress: '555 Innovation Blvd, Startup Valley, SV 45678',
      issueDate: new Date('2024-02-20'),
      dueDate: new Date('2024-03-20'),
      subtotal: 1200.0,
      taxRate: 0,
      taxAmount: 0,
      discountAmount: 0,
      totalAmount: 1200.0,
      amountPaid: 0,
      amountDue: 1200.0,
      status: DocumentStatus.DRAFT,
      notes: 'Draft invoice pending final approval',
      items: [
        { description: 'Website Development - Phase 1', quantity: 1, unitPrice: 800.0, totalPrice: 800.0 },
        { description: 'UI/UX Design', quantity: 1, unitPrice: 400.0, totalPrice: 400.0 },
      ],
    },
    {
      invoiceNumber: 'INV-2024-004',
      customerName: 'Metro Healthcare Group',
      customerEmail: 'procurement@metrohealth.org',
      customerPhone: '+1-555-0204',
      customerAddress: '777 Medical Center Dr, Health City, HC 56789',
      issueDate: new Date('2024-01-01'),
      dueDate: new Date('2024-01-31'),
      subtotal: 8000.0,
      taxRate: 5.0,
      taxAmount: 400.0,
      discountAmount: 500.0,
      totalAmount: 7900.0,
      amountPaid: 0,
      amountDue: 7900.0,
      status: DocumentStatus.OVERDUE,
      notes: 'Urgent: Payment overdue by 30+ days',
      items: [
        { description: 'EMR System Implementation', quantity: 1, unitPrice: 6000.0, totalPrice: 6000.0 },
        { description: 'Staff Training (20 hours)', quantity: 20, unitPrice: 75.0, totalPrice: 1500.0 },
        { description: 'Data Migration Services', quantity: 1, unitPrice: 500.0, totalPrice: 500.0 },
      ],
    },
  ];

  for (const inv of sampleInvoices) {
    await prisma.invoice.create({
      data: {
        companyId: company.id,
        branchId: branch1.id,
        invoiceNumber: inv.invoiceNumber,
        customerName: inv.customerName,
        customerEmail: inv.customerEmail,
        customerPhone: inv.customerPhone,
        customerAddress: inv.customerAddress,
        issueDate: inv.issueDate,
        dueDate: inv.dueDate,
        subtotal: inv.subtotal,
        taxRate: inv.taxRate,
        taxAmount: inv.taxAmount,
        discountAmount: inv.discountAmount,
        totalAmount: inv.totalAmount,
        amountPaid: inv.amountPaid,
        amountDue: inv.amountDue,
        status: inv.status,
        notes: inv.notes,
        createdById: adminUser.id,
        items: {
          create: inv.items.map((item, idx) => ({
            description: item.description,
            quantity: item.quantity,
            unitPrice: item.unitPrice,
            totalPrice: item.totalPrice,
            sortOrder: idx,
          })),
        },
      },
    });
  }
  console.log(`✅ Created ${sampleInvoices.length} sample invoices`);

  // Create Sample Payments
  await prisma.payment.create({
    data: {
      companyId: company.id,
      branchId: branch1.id,
      invoiceId: (await prisma.invoice.findFirst({ where: { invoiceNumber: 'INV-2024-001' } }))!.id,
      amount: 2750.0,
      method: PaymentMethod.BANK_TRANSFER,
      status: PaymentStatus.COMPLETED,
      transactionId: 'TXN-2024-001-BT',
      referenceNumber: 'REF-001',
      paidAt: new Date('2024-01-20'),
      notes: 'Full payment via wire transfer',
      createdById: adminUser.id,
    },
  });

  await prisma.payment.create({
    data: {
      companyId: company.id,
      branchId: branch1.id,
      invoiceId: (await prisma.invoice.findFirst({ where: { invoiceNumber: 'INV-2024-002' } }))!.id,
      amount: 2000.0,
      method: PaymentMethod.CARD,
      status: PaymentStatus.COMPLETED,
      transactionId: 'TXN-2024-002-CC',
      referenceNumber: 'REF-002',
      cardLastFour: '4242',
      cardType: 'Visa',
      paidAt: new Date('2024-02-15'),
      notes: 'Partial payment - credit card',
      createdById: cashierUser.id,
    },
  });
  console.log(`✅ Created 2 sample payments`);

  // Create Sample Audit Logs
  await prisma.auditLog.createMany({
    data: [
      {
        companyId: company.id,
        branchId: branch1.id,
        userId: adminUser.id,
        action: 'SYSTEM_INITIALIZED',
        entityType: 'system',
        newValue: JSON.stringify({ version: '1.0.0', seeded: true }),
      },
      {
        companyId: company.id,
        branchId: branch1.id,
        userId: adminUser.id,
        action: 'INVOICE_CREATED',
        entityType: 'invoice',
        entityId: (await prisma.invoice.findFirst({ where: { invoiceNumber: 'INV-2024-001' } }))!.id,
      },
    ],
  });
  console.log(`✅ Created sample audit logs`);

  console.log('✨ Database seeding completed successfully!');
}

main()
  .catch((e) => {
    console.error('❌ Seed failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
