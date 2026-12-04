import { IsDateString, IsIn, IsOptional, IsUUID } from 'class-validator';

export class ConsumptionQueryDto {
  @IsOptional() @IsDateString({}, { message: 'Enter a valid start date.' }) from?: string;
  @IsOptional() @IsDateString({}, { message: 'Enter a valid end date.' }) to?: string;
  @IsOptional() @IsUUID('all', { message: 'Choose a valid building.' }) buildingId?: string;
  @IsOptional() @IsUUID('all', { message: 'Choose a valid department.' }) departmentId?: string;
  @IsOptional() @IsUUID('all', { message: 'Choose a valid meter.' }) meterId?: string;
  @IsOptional() @IsIn(['hour', 'day', 'week', 'month']) granularity?: 'hour' | 'day' | 'week' | 'month';
}
