import { Mapping } from 'src/core/orm/sql.model';
import { ParkingSite } from './parking-site.entity';

export class DailyFiles extends Mapping {
  static table = 'daily_files';

  id: number;
  file_type: string;
  file_date: string;
  site_id: number | null;
  file_name: string;
  file_url: string;
  created_at: string;
  updated_at: string;

  static get relationMappings() {
    return {
      site: {
        relation: Mapping.BelongsToOneRelation,
        modelClass: ParkingSite,
        join: {
          from: 'daily_files.site_id',
          to: 'parking_site.id',
        },
      },
    };
  }
}
