import { IsEnum, IsNotEmpty, IsOptional, IsString } from 'class-validator';
import { VehicleTypeEnum } from 'src/core/helper/enum/global.enum';

export class AddHandheldReceiptDto {
  @IsNotEmpty()
  @IsString()
  ticketNumber: string;

  @IsNotEmpty()
  @IsString()
  vehicleNumber: string;

  @IsNotEmpty()
  @IsString()
  deviceId: string;

  @IsNotEmpty()
  @IsEnum(VehicleTypeEnum, {
    message: `vehicleType must be one of: ${Object.values(VehicleTypeEnum).join(', ')}`,
  })
  vehicleType: VehicleTypeEnum;

  @IsOptional()
  paymentMethod?: any;

  @IsNotEmpty()
  @IsString()
  creationDate: string;

  @IsOptional()
  paymentReference?: string;

  @IsOptional()
  onlinePaymentReference?: string;

  @IsNotEmpty()
  @IsString()
  siteId: string;

  @IsOptional()
  checkInOperatorId: string;
}

export class TicketEaseDto {
  @IsNotEmpty()
  vehicleNumber: string;

  @IsNotEmpty()
  ticketNumber: string;

  @IsNotEmpty()
  creationDate: string;

  @IsNotEmpty()
  checkoutDateTime: string;

  @IsNotEmpty()
  deviceId: string;

  @IsOptional()
  checkOutOperatorId: string;

  @IsNotEmpty()
  vehicleType: string;

  @IsNotEmpty()
  paymentMethod: string;

  @IsOptional()
  paymentReference?: string;

  @IsNotEmpty()
  @IsString()
  siteId: string;
}
