import { MeterStatus } from '@prisma/client';
import { IsEnum } from 'class-validator';

export class UpdateMeterStatusDto {
  @IsEnum(MeterStatus, { message: 'Choose a valid status.' })
  status!: MeterStatus;
}
