import { IsNotEmpty, IsOptional } from 'class-validator';

export class CheckOutHandheldParkingTokenDto {
  @IsNotEmpty()
  tokenNumber: string;

  @IsNotEmpty()
  checkOutDateTime: string;

  @IsNotEmpty()
  checkOutOperatorId: string;

  @IsOptional()
  paymentMethod?: string;

  @IsOptional()
  amount?: string;

  @IsOptional()
  pos_id?: string;

  @IsOptional()
  foc_operator_id?: string;
}
