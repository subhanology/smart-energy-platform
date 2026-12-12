import {
  BadRequestException, Body, Controller, Get, HttpCode, Param, Patch, Post, Query,
  UploadedFile, UseInterceptors,
} from '@nestjs/common';
import { ParseDatabaseUuidPipe } from '../common/validation/database-uuid.pipe';
import { FileInterceptor } from '@nestjs/platform-express';
import { AuthenticatedUser, CurrentUser } from '../common/decorators/current-user.decorator';
import { CorrectReadingDto } from './dto/correct-reading.dto';
import { CreateReadingDto } from './dto/create-reading.dto';
import { ImportOptionsDto } from './dto/import-options.dto';
import { ListReadingsQueryDto } from './dto/list-readings-query.dto';
import { ReviewReadingDto } from './dto/review-reading.dto';
import { MAX_IMPORT_BYTES, UploadedFileLike } from './import-parser';
import { ReadingsService } from './readings.service';
import { AlertsService } from '../alerts/alerts.service';

const upload = () => FileInterceptor('file', { limits: { fileSize: MAX_IMPORT_BYTES, files: 1 } });

function requireFile(file: UploadedFileLike | undefined): UploadedFileLike {
  if (!file) throw new BadRequestException('Choose a CSV or Excel file to upload.');
  return file;
}

/** All authenticated users can manage readings within their own organization. */
@Controller('readings')
export class ReadingsController {
  constructor(private readonly readings: ReadingsService, private readonly alerts: AlertsService) {}

  @Get()
  list(@CurrentUser() u: AuthenticatedUser, @Query() query: ListReadingsQueryDto) {
    return this.readings.list(u.organizationId, query);
  }

  @Get(':id/corrections')
  corrections(@CurrentUser() u: AuthenticatedUser, @Param('id', ParseDatabaseUuidPipe) id: string) {
    return this.readings.corrections(u.organizationId, id);
  }

  @Post()
  async create(@CurrentUser() u: AuthenticatedUser, @Body() dto: CreateReadingDto) {
    const result = await this.readings.create(u.organizationId, u.userId, dto);
    await this.alerts.evaluate(u.organizationId);
    return result;
  }

  @HttpCode(200) @Patch(':id/correct')
  async correct(@CurrentUser() u: AuthenticatedUser, @Param('id', ParseDatabaseUuidPipe) id: string, @Body() dto: CorrectReadingDto) {
    const result = await this.readings.correct(u.organizationId, u.userId, id, dto);
    await this.alerts.evaluate(u.organizationId);
    return result;
  }

  @HttpCode(200) @Patch(':id/review')
  async review(@CurrentUser() u: AuthenticatedUser, @Param('id', ParseDatabaseUuidPipe) id: string, @Body() dto: ReviewReadingDto) {
    const result = await this.readings.review(u.organizationId, id, dto.decision);
    await this.alerts.evaluate(u.organizationId);
    return result;
  }

  @HttpCode(200) @Post('imports/preview') @UseInterceptors(upload())
  preview(@CurrentUser() u: AuthenticatedUser, @UploadedFile() file: UploadedFileLike | undefined, @Body() opts: ImportOptionsDto) {
    return this.readings.previewImport(u.organizationId, requireFile(file), opts.utcOffsetMinutes);
  }

  @HttpCode(200) @Post('imports') @UseInterceptors(upload())
  async import(@CurrentUser() u: AuthenticatedUser, @UploadedFile() file: UploadedFileLike | undefined, @Body() opts: ImportOptionsDto) {
    const result = await this.readings.importFile(u.organizationId, u.userId, requireFile(file), opts.utcOffsetMinutes);
    if (result.imported > 0) await this.alerts.evaluate(u.organizationId);
    return result;
  }
}
