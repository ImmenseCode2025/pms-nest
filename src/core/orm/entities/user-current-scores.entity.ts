import { Mapping } from 'src/core/orm/sql.model';

export class UserCurrentScores extends Mapping {
  static table = 'user_current_scores';

  id: number;
  user_id: number;
  role: string | null;
  current_score: number | null;
  created_at: string;
  updated_at: string;
}
