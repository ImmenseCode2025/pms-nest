import { Mapping } from 'src/core/orm/sql.model';

export class OperatorDailyScores extends Mapping {
  static table = 'operator_daily_scores';

  id: number;
  operator_id: number;
  site_id: number;
  score_date: string;
  points: number;
  breakdown: Record<string, { count: number; points: number }> | null;
  created_at: string;
  updated_at: string;
}
