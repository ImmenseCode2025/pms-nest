import { IsOptional, Matches } from 'class-validator';

// Query string: ?site_id=5 (optional)
export class OperatorLeaderboardDto {
  // Left out = every site, each with its own ranking
  @IsOptional()
  @Matches(/^\d+$/, { message: 'site_id must be a number' })
  site_id?: string;
}
