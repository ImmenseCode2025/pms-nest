import { Mapping } from 'src/core/orm/sql.model';

export class ScoringRules extends Mapping {
  static table = 'scoring_rules';

  id: number;
  action_code: string | null;
  label: string | null;
  points: number | null;
  is_active: boolean | null;
  description: string | null;
  created_at: string;
  updated_at: string;
}
