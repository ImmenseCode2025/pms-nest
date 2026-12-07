import { IsNotEmpty, IsOptional } from 'class-validator';

export class CreateHandheldParkingTokenDto {
  // id?: number;
  // tokenNumber?: string;
  // qrCode?: string;
  // checkInDateTime?: Date | string;

  // checkOutDateTime?: Date | string;
  // site?: number;
  // status?: 'active' | 'inactive' | 'expired';

  // hardware?: number;
  // lot?: number;
  // generatedDateTime?: Date | string;
  // customer?: number;
  // vehicleType?: number;
  // paymentMethod?: number;
  // tokenType?: string;
  // carNo?: string;
  // isExited?: boolean | number;
  // updatedAt?: Date | string;
  // // Site server push (realpark local tokens) — sab nullable
  // syncUuid?: string | null;
  // syncVersion?: number | null;
  // localId?: number | null;
  // amount?: number | null;
  // checkInOperatorId?: number | null;
  // checkOutOperatorId?: number | null;

  @IsNotEmpty()
  tokenNumber: string;

  @IsNotEmpty()
  checkInDateTime: string;

  @IsNotEmpty()
  site: string;

  @IsNotEmpty()
  vehicleType: string;

  @IsOptional()
  paymentMethod: string;

  @IsNotEmpty()
  carNo: string;

  @IsNotEmpty()
  checkInOperatorId: string;

  @IsNotEmpty()
  amount: string;
  @IsNotEmpty()
  hardware: string;
}
