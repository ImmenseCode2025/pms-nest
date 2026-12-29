import { IsDateString, IsNotEmpty, IsOptional, IsUrl, Matches, MaxLength } from 'class-validator';

export class CreateDailyFileDto {
  @IsNotEmpty()
  @MaxLength(50)
  file_type: string;

  // The day the file is for
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'file_date must be YYYY-MM-DD' })
  @IsDateString({ strict: true })
  file_date: string;

  // parking_site.id, left out = all sites
  @IsOptional()
  site_id?: number;

  @IsNotEmpty()
  @MaxLength(255)
  file_name: string;

  // Full link: it is sent to people as is
  @IsUrl({ require_protocol: true, require_tld: false })
  file_url: string;
}
