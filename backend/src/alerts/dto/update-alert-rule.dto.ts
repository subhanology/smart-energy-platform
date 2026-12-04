import { PartialType } from '@nestjs/mapped-types';
import { CreateAlertRuleDto } from './create-alert-rule.dto';
import { IsBoolean, IsOptional } from 'class-validator';
export class UpdateAlertRuleDto extends PartialType(CreateAlertRuleDto) {
  @IsOptional() @IsBoolean() enabled?: boolean;
}