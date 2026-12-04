import { IsIn } from 'class-validator';

export class ReviewReadingDto {
  @IsIn(['APPROVE', 'REJECT'], { message: 'Choose approve or reject.' })
  decision!: 'APPROVE' | 'REJECT';
}
