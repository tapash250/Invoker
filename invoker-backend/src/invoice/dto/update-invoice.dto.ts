import { PartialType } from '@nestjs/swagger';
import { CreateInvoiceDto } from './create-invoice.dto';
import { IsEnum, IsOptional, IsString } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { DocumentStatus } from '@prisma/client';

export class UpdateInvoiceDto extends PartialType(CreateInvoiceDto) {
  @ApiPropertyOptional({ description: 'Invoice status', enum: DocumentStatus })
  @IsOptional()
  @IsEnum(DocumentStatus)
  status?: DocumentStatus;

  @ApiPropertyOptional({ description: 'Local ID for offline-first sync' })
  @IsOptional()
  @IsString()
  localId?: string;

  @ApiPropertyOptional({ description: 'Sync status', example: 'synced' })
  @IsOptional()
  @IsString()
  syncStatus?: string;
}
