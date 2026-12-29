import { IsDateString, Matches } from 'class-validator';

export class GenerateTokenCsvDto {
  // Day whose parking tokens go in the file
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'date must be YYYY-MM-DD' })
  @IsDateString({ strict: true })
  date: string;
}
