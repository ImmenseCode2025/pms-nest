import { Injectable } from '@nestjs/common';
import moment from 'moment';
import { TokenTypeEnum } from 'src/core/helper/enum/global.enum';
import { ParkingToken } from 'src/core/orm/entities';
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
}
