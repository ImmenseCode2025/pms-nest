import { IsIn, IsNotEmpty } from 'class-validator';
import { ASSIGNABLE_ROLES, AssignableRole } from '../user-roles';

export class UpdateUserAccessDto {
  @IsNotEmpty()
  @IsIn(ASSIGNABLE_ROLES)
  access: AssignableRole;
}
