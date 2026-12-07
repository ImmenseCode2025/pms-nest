import { Module } from '@nestjs/common';
import { HandheldParkingTokenController } from './handheld-parking-token.controller';
import { HandheldParkingTokenService } from './handheld-parking-token.service';

@Module({
  controllers: [HandheldParkingTokenController],
  providers: [HandheldParkingTokenService],
  exports: [HandheldParkingTokenService],
})
export class HandheldParkingTokenModule {}
