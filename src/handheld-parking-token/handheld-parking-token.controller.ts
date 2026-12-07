import { Body, Controller, Post, Req, Res } from '@nestjs/common';
import { Request, Response } from 'express';
import { Public } from 'src/core/guard/public.decorator';
import { ResponseHelper } from 'src/core/helper/response.helper';
import { CheckOutHandheldParkingTokenDto } from './dto/check-out-handheld-parking-token.dto';
import { CreateHandheldParkingTokenDto } from './dto/create-handheld-parking-token.dto';
import { HandheldParkingTokenService } from './handheld-parking-token.service';

@Controller('api/handheld-parking-token')
export class HandheldParkingTokenController {
  constructor(
    private readonly handheldParkingTokenService: HandheldParkingTokenService,
  ) {}

  @Public()
  @Post('/check-in')
  async create(
    @Body() dto: CreateHandheldParkingTokenDto,
    @Req() req: Request,
    @Res() res: Response,
  ) {
    try {
      const data = await this.handheldParkingTokenService.create(dto);
      return ResponseHelper.success({
        res,
        data,
        message: 'Created Successfully',
      });
    } catch (error) {
      return ResponseHelper.error({ res, req, error });
    }
  }

  @Public()
  @Post('/check-out')
  async checkOut(
    @Body() dto: CheckOutHandheldParkingTokenDto,
    @Req() req: Request,
    @Res() res: Response,
  ) {
    try {
      const data = await this.handheldParkingTokenService.checkOut(dto);
      return ResponseHelper.success({
        res,
        data,
        message: 'Checked Out Successfully',
      });
    } catch (error) {
      return ResponseHelper.error({ res, req, error });
    }
  }
}
