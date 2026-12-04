import {
  BadRequestException, Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Patch, Post, Query,
  UploadedFile, UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { AuthenticatedUser, CurrentUser } from '../common/decorators/current-user.decorator';
import { CorrectReadingDto } from './dto/correct-reading.dto';
import { CreateReadingDto } from './dto/create-reading.dto';
import { ImportOptionsDto } from './dto/import-options.dto';
import { ListReadingsQueryDto } from './dto/list-readings-query.dto';
import { ReviewReadingDto } from './dto/review-reading.dto';
import { MAX_IMPORT_BYTES, UploadedFileLike } from './import-parser';
import { ReadingsService } from './readings.service';

const upload = () => FileInterceptor('file', { limits: { fileSize: MAX_IMPORT_BYTES, files: 1 } });

function requireFile(file: UploadedFileLike | undefined): UploadedFileLike {
  if (!file) throw new BadRequestException('Choose a CSV or Excel file to upload.');
  return file;
}

/** All authenticated users can manage readings within their own organization. */
@Controller('readings')
export class ReadingsController {
  constructor(private readonly readings: ReadingsService) {}

  @Get()
  list(@CurrentUser() u: AuthenticatedUser, @Query() query: ListReadingsQueryDto) {
    return this.readings.list(u.organizationId, query);
  }

  @Get(':id/corrections')
  corrections(@CurrentUser() u: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.readings.corrections(u.organizationId, id);
  }

  @Post()
  create(@CurrentUser() u: AuthenticatedUser, @Body() dto: CreateReadingDto) {
    return this.readings.create(u.organizationId, u.userId, dto);
  }

  @HttpCode(200) @Patch(':id/correct')
  correct(@CurrentUser() u: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string, @Body() dto: CorrectReadingDto) {
    return this.readings.correct(u.organizationId, u.userId, id, dto);
  }

  @HttpCode(200) @Patch(':id/review')
  review(@CurrentUser() u: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string, @Body() dto: ReviewReadingDto) {
    return this.readings.review(u.organizationId, id, dto.decision);
  }

  @HttpCode(200) @Post('imports/preview') @UseInterceptors(upload())
  preview(@CurrentUser() u: AuthenticatedUser, @UploadedFile() file: UploadedFileLike | undefined, @Body() opts: ImportOptionsDto) {
    return this.readings.previewImport(u.organizationId, requireFile(file), opts.utcOffsetMinutes);
  }

  @HttpCode(200) @Post('imports') @UseInterceptors(upload())
  import(@CurrentUser() u: AuthenticatedUser, @UploadedFile() file: UploadedFileLike | undefined, @Body() opts: ImportOptionsDto) {
    return this.readings.importFile(u.organizationId, u.userId, requireFile(file), opts.utcOffsetMinutes);
  }
}
