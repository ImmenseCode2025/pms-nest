import { Mapping } from 'src/core/orm/sql.model';

export class OperatorHierarchies extends Mapping {
  static table = 'operator_hierarchies';

  id: number;
  operator_id: number;
  site_id: number | null;
  supervisor_id: number | null;
  om_lead_id: number | null;
  project_manager_id: number | null;
  assigned_by: number | null;
  created_at: string;
  updated_at: string;
}
