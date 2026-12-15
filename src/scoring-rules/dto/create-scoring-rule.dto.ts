import { IsNotEmpty, IsOptional } from 'class-validator';

// action_code system khud label se banata hai (create par) — client nahi bhejta
export class CreateScoringRuleDto {
  @IsNotEmpty()
  label: string;

  @IsNotEmpty()
  points: number;

  @IsOptional()
  is_active?: boolean;

  @IsOptional()
  description?: string;
}
