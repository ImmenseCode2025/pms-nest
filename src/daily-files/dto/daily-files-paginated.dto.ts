import { IsOptional, Matches } from 'class-validator';

export class DailyFilesPaginatedDto {
  // Searches file_name and file_type
  @IsOptional()
  search?: string;

  @IsOptional()
  file_type?: string;

  @IsOptional()
  site_id?: number;

  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'date_from must be YYYY-MM-DD' })
  date_from?: string;

  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'date_to must be YYYY-MM-DD' })
  date_to?: string;
}
