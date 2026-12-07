import { Type } from 'class-transformer';
import { IsInt, IsNotEmpty, IsString, Min } from 'class-validator';

export class UpdateHandheldTokenFocOperatorDto {
  @IsNotEmpty()
  @IsString()
  tokenNumber: string;

  @IsNotEmpty()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  focOperatorId: number;
}
