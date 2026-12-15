import { IsIn, IsOptional } from 'class-validator';
import { MANAGED_ROLES } from '../user-roles';

export class UsersDropdownDto {
  // Filter by role; omit for every managed role (super-admin is never listed)
  @IsOptional()
  @IsIn(MANAGED_ROLES)
  access?: string;
}
