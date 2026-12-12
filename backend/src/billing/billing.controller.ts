import { BadRequestException, Body, Controller, Get, Param, Post, Query, UploadedFile, UseInterceptors, Res } from '@nestjs/common';
import { ParseDatabaseUuidPipe } from '../common/validation/database-uuid.pipe';
import { FileInterceptor } from '@nestjs/platform-express';
import { diskStorage } from 'multer';
import type { Response } from 'express';
import { randomUUID } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import { join, extname } from 'node:path';
import { CurrentUser, AuthenticatedUser } from '../common/decorators/current-user.decorator';
import { CreateInvoiceDto } from './dto/create-invoice.dto';
import { CreatePaymentDto } from './dto/create-payment.dto';
import { ReconcileInvoiceDto } from './dto/reconcile-invoice.dto';
import { BillingService } from './billing.service';

const uploadDir = join(process.cwd(), 'uploads', 'invoices');
mkdirSync(uploadDir, { recursive: true });
const allowed = new Set(['application/pdf', 'image/jpeg', 'image/png']);

@Controller('billing')
export class BillingController {
  constructor(private readonly billing: BillingService) {}

  @Get('summary') summary(@CurrentUser() u: AuthenticatedUser) { return this.billing.summary(u.organizationId); }
  @Get('invoices') list(@CurrentUser() u: AuthenticatedUser, @Query('status') status?: string) { return this.billing.list(u.organizationId, status); }
  @Post('invoices') create(@CurrentUser() u: AuthenticatedUser, @Body() dto: CreateInvoiceDto) { return this.billing.create(u.organizationId, dto); }
  @Get('invoices/:id') get(@CurrentUser() u: AuthenticatedUser, @Param('id', ParseDatabaseUuidPipe) id: string) { return this.billing.get(u.organizationId, id); }
  @Post('invoices/:id/reconcile') reconcile(@CurrentUser() u: AuthenticatedUser, @Param('id', ParseDatabaseUuidPipe) id: string, @Body() dto: ReconcileInvoiceDto) { return this.billing.reconcile(u.organizationId, id, dto); }
  @Post('invoices/:id/payments') payment(@CurrentUser() u: AuthenticatedUser, @Param('id', ParseDatabaseUuidPipe) id: string, @Body() dto: CreatePaymentDto) { return this.billing.addPayment(u.organizationId, id, dto); }

  @Post('invoices/:id/attachment')
  @UseInterceptors(FileInterceptor('file', { storage: diskStorage({ destination: uploadDir, filename: (_req, file, cb) => cb(null, `${randomUUID()}${extname(file.originalname).toLowerCase()}`) }), limits: { fileSize: 10 * 1024 * 1024 }, fileFilter: (_req, file, cb) => allowed.has(file.mimetype) ? cb(null, true) : cb(new BadRequestException('Only PDF, PNG and JPEG invoice files are accepted.'), false) }))
  async attach(@CurrentUser() u: AuthenticatedUser, @Param('id', ParseDatabaseUuidPipe) id: string, @UploadedFile() file?: Express.Multer.File) {
    if (!file) throw new BadRequestException('Choose a PDF, PNG or JPEG file smaller than 10 MB.');
    return this.billing.attach(u.organizationId, id, file);
  }

  @Get('invoices/:id/attachment')
  async download(@CurrentUser() u: AuthenticatedUser, @Param('id', ParseDatabaseUuidPipe) id: string, @Res() res: Response) {
    const file = await this.billing.attachment(u.organizationId, id);
    res.download(join(uploadDir, file.attachmentStorageName!), file.attachmentOriginalName ?? 'invoice-document');
  }
}
