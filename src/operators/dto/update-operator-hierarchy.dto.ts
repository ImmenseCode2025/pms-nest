import { IsNotEmpty, IsOptional } from 'class-validator';

export class UpdateOperatorHierarchyDto {
  @IsNotEmpty()
  operator_id: number;

  // Saved on operator_hierarchies and on the operator itself (operators.site_id)
  @IsNotEmpty()
  site_id: number;

  @IsNotEmpty()
  supervisor_id?: number | null;

  @IsNotEmpty()
  om_lead_id?: number | null;

  @IsOptional()
  project_manager_id?: number | null;
}
