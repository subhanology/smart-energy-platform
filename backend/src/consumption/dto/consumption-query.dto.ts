import { IsDateString, IsIn, IsOptional, IsDatabaseUuid } from 'class-validator';
import { IsDatabaseUuid } from '../../common/validation/decorators';

export class ConsumptionQueryDto {
  @IsOptional() @IsDateString({}, { message: 'Enter a valid start date.' }) from?: string;
  @IsOptional() @IsDateString({}, { message: 'Enter a valid end date.' }) to?: string;
  @IsOptional() @IsDatabaseUuid({ message: 'Choose a valid building.' }) buildingId?: string;
  @IsOptional() @IsDatabaseUuid({ message: 'Choose a valid department.' }) departmentId?: string;
  @IsOptional() @IsDatabaseUuid({ message: 'Choose a valid meter.' }) meterId?: string;
  @IsOptional() @IsIn(['hour', 'day', 'week', 'month']) granularity?: 'hour' | 'day' | 'week' | 'month';
}
