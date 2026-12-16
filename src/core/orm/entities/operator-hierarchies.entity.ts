import { Mapping } from 'src/core/orm/sql.model';
import { Users } from './users.entity';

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

  static get relationMappings() {
    return {
      supervisor: {
        relation: Mapping.BelongsToOneRelation,
        modelClass: Users,
        join: {
          from: 'operator_hierarchies.supervisor_id',
          to: 'user.id',
        },
      },
      omLead: {
        relation: Mapping.BelongsToOneRelation,
        modelClass: Users,
        join: {
          from: 'operator_hierarchies.om_lead_id',
          to: 'user.id',
        },
      },
      projectManager: {
        relation: Mapping.BelongsToOneRelation,
        modelClass: Users,
        join: {
          from: 'operator_hierarchies.project_manager_id',
          to: 'user.id',
        },
      },
    };
  }
}
