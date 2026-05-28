import {
  IsString,
  IsOptional,
  IsEmail,
  IsNumberString,
  IsDateString,
  IsArray,
  ValidateNested,
  IsNotEmpty,
  MinLength,
  MaxLength,
  IsDecimal,
  IsEnum,
  ArrayMinSize,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { DocumentStatus } from '@prisma/client';

export class InvoiceItemDto {
  @ApiProperty({ description: 'Item description' })
  @IsString()
  @IsNotEmpty()
  @MinLength(1)
  @MaxLength(500)
  description: string;

  @ApiProperty({ description: 'Quantity', example: '2.50' })
  @IsDecimal({ decimal_digits: '0,2' })
  @IsNotEmpty()
  quantity: string;

  @ApiProperty({ description: 'Unit price', example: '100.00' })
  @IsDecimal({ decimal_digits: '0,2' })
  @IsNotEmpty()
  unitPrice: string;

  @ApiProperty({ description: 'Total price (quantity * unitPrice)', example: '250.00' })
  @IsDecimal({ decimal_digits: '0,2' })
  @IsNotEmpty()
  totalPrice: string;

  @ApiPropertyOptional({ description: 'Sort order for display' })
  @IsOptional()
  sortOrder?: number;
}

export class CreateInvoiceDto {
  @ApiProperty({ description: 'Unique invoice number' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  invoiceNumber: string;

  @ApiProperty({ description: 'Customer full name' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  customerName: string;

  @ApiPropertyOptional({ description: 'Customer email address' })
  @IsOptional()
  @IsEmail()
  @MaxLength(255)
  customerEmail?: string;

  @ApiPropertyOptional({ description: 'Customer phone number' })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  customerPhone?: string;

  @ApiPropertyOptional({ description: 'Customer billing address' })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  customerAddress?: string;

  @ApiProperty({ description: 'Invoice issue date', example: '2024-01-15' })
  @IsDateString()
  @IsNotEmpty()
  issueDate: string;

  @ApiProperty({ description: 'Invoice due date', example: '2024-02-15' })
  @IsDateString()
  @IsNotEmpty()
  dueDate: string;

  @ApiPropertyOptional({ description: 'Tax rate percentage', example: '10.00' })
  @IsOptional()
  @IsDecimal({ decimal_digits: '0,2' })
  taxRate?: string;

  @ApiPropertyOptional({ description: 'Discount amount', example: '50.00' })
  @IsOptional()
  @IsDecimal({ decimal_digits: '0,2' })
  discountAmount?: string;

  @ApiPropertyOptional({ description: 'Invoice notes' })
  @IsOptional()
  @IsString()
  notes?: string;

  @ApiPropertyOptional({ description: 'Payment terms text' })
  @IsOptional()
  @IsString()
  terms?: string;

  @ApiPropertyOptional({ description: 'Footer text for invoice' })
  @IsOptional()
  @IsString()
  footerText?: string;

  @ApiPropertyOptional({ description: 'Logo URL' })
  @IsOptional()
  @IsString()
  logoUrl?: string;

  @ApiPropertyOptional({ description: 'Branch ID if scoped to a branch' })
  @IsOptional()
  @IsString()
  branchId?: string;

  @ApiProperty({ description: 'Invoice line items', type: [InvoiceItemDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => InvoiceItemDto)
  items: InvoiceItemDto[];
}
