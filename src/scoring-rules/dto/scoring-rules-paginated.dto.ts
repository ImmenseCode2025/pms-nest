import { IsOptional } from 'class-validator';

export class ScoringRulesPaginatedDto {
  // action_code / label / description mein search
  @IsOptional()
  search?: string;

  @IsOptional()
  is_active?: boolean;
}
