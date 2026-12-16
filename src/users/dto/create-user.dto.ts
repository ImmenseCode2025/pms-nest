import {
  IsEmail,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  MinLength,
  ValidateIf,
} from 'class-validator';
import { IsMatch } from 'src/core/decorators/match.decorator';
import { ASSIGNABLE_ROLES, AssignableRole } from '../user-roles';

export class CreateUserDto {
  @IsNotEmpty()
  @IsString()
  username: string;

  @IsNotEmpty()
  @IsEmail()
  email: string;

  @IsNotEmpty()
  @IsString()
  contact: string;

  @IsNotEmpty()
  @IsIn(ASSIGNABLE_ROLES)
  access: AssignableRole;

  // Required for supervisor only; ignored (saved as NULL) for every other role
  @ValidateIf((o) => o.access === 'supervisor')
  @IsNotEmpty()
  @IsInt()
  site?: number;

  @IsNotEmpty()
  @IsString()
  @MinLength(6)
  password: string;

  @IsNotEmpty()
  @IsMatch('password', { message: 'Confirm password must match password' })
  confirmPassword: string;

  @IsOptional()
  @IsString()
  profile?: string;

  @IsNotEmpty()
  location?: string;

  @IsNotEmpty()
  latitude?: number;

  @IsNotEmpty()
  longitude?: number;
}
