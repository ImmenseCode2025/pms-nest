import { IsOptional, Matches } from 'class-validator';

// Query string: ?site_id=5&from=2026-12-01&to=2026-12-18 (all optional)
export class OperatorLeaderboardDto {
  // Left out = every site, each with its own ranking
  @IsOptional()
  @Matches(/^\d+$/, { message: 'site_id must be a number' })
  site_id?: string;

  // score_date range (YYYY-MM-DD). Left out = from the start / up to today
  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'from must be YYYY-MM-DD' })
  from?: string;

  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'to must be YYYY-MM-DD' })
  to?: string;
}
