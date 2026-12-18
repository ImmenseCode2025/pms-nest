import { IsOptional, Matches } from 'class-validator';

export class RunDailyScoresDto {
  // Day to score (YYYY-MM-DD). Left out = yesterday, same as the nightly cron
  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'date must be YYYY-MM-DD' })
  date?: string;
}
