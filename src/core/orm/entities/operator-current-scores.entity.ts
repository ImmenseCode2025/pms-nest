import { Mapping } from 'src/core/orm/sql.model';

export class OperatorCurrentScores extends Mapping {
  static table = 'operator_current_scores';

  id: number;
  operator_id: number;
  current_score: number | null;
  created_at: string;
  updated_at: string;
}
