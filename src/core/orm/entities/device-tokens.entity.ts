import { Mapping } from '../sql.model';
import { Users } from './users.entity';

export class DeviceTokens extends Mapping {
  static get tableName() {
    return 'device_tokens';
  }

  id?: number;
  user_id?: number;
  device_id?: string;
  token?: string;
  created_at?: Date | string;
  updated_at?: Date | string;

  user?: Users;

  static get relationMappings() {
    return {
      user: {
        relation: Mapping.BelongsToOneRelation,
        modelClass: Users,
        modify(query) {
          query.select('id', 'username', 'email');
        },
        join: {
          from: 'device_tokens.user_id',
          to: 'user.id',
        },
      },
    };
  }
}

export { DeviceTokens as DeviceToken };
