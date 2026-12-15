import { IsIn, IsOptional, IsString } from 'class-validator';
import { MANAGED_ROLES } from '../user-roles';

export class UsersPaginatedDto {
  // Matches username, email, contact or CNIC
  @IsOptional()
  @IsString()
  search?: string;

  // Filter by role; omit (or send empty) for all
  @IsOptional()
  @IsIn([...MANAGED_ROLES, ''])
  access?: string;
}
