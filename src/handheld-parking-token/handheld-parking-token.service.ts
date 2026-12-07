import { Injectable } from '@nestjs/common';
import moment from 'moment';
import { AppException } from 'src/core/exception/app-exception';
import { TokenTypeEnum } from 'src/core/helper/enum/global.enum';
import { ParkingToken } from 'src/core/orm/entities';
import { CheckOutHandheldParkingTokenDto } from './dto/check-out-handheld-parking-token.dto';
import { CreateHandheldParkingTokenDto } from './dto/create-handheld-parking-token.dto';

const HANDHELD = 'handheld';

@Injectable()
export class HandheldParkingTokenService {
  async create(dto: CreateHandheldParkingTokenDto) {
    const now = moment().format('YYYY-MM-DD HH:mm:ss');
    const inserted = await ParkingToken.query().insertAndFetch({
      tokenNumber: dto.tokenNumber,
      checkInDateTime: dto.checkInDateTime,
      site: dto.site,
      status: 'active',
      hardware: dto.hardware,
      vehicleType: dto.vehicleType,
      paymentMethod: dto.paymentMethod,
      tokenType: TokenTypeEnum.Handheld,
      carNo: dto.carNo,
      isExited: false,
      updatedAt: now,
      generatedDateTime: now,
      amount: dto.amount,
      checkInOperatorId: dto.checkInOperatorId,
    });
    return inserted;
  }
  async checkOut(dto: CheckOutHandheldParkingTokenDto) {
    const token = await ParkingToken.query()
      .whereRaw('LOWER(TRIM(tokenNumber)) = LOWER(TRIM(?))', [dto.tokenNumber])
      .first();

    if (!token) {
      AppException.badRequest({ message: 'Token not found' });
    }
    if (token.isExited) {
      AppException.badRequest({ message: 'Token already checked out' });
    }

    const patch: Partial<ParkingToken> = {
      isExited: true,
      checkOutDateTime: dto.checkOutDateTime,
      checkOutOperatorId: Number(dto.checkOutOperatorId),
      updatedAt: moment().format('YYYY-MM-DD HH:mm:ss'),
    };
    if (dto.paymentMethod) patch.paymentMethod = Number(dto.paymentMethod);
    if (dto.amount) patch.amount = Number(dto.amount);

    return await ParkingToken.query().patchAndFetchById(token.id, patch);
  }
}
