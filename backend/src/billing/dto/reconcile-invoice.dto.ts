import { IsIn, IsOptional, IsString, MaxLength } from 'class-validator';
import { EmptyToUndefined, Trim } from '../../common/validation/decorators';
export class ReconcileInvoiceDto {
  @IsOptional() @IsIn(['REVIEWED']) status?: 'REVIEWED';
  @IsOptional() @EmptyToUndefined() @Trim() @IsString() @MaxLength(2000) notes?: string;
}
