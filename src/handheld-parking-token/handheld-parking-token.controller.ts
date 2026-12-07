import {
  Body,
  Controller,
  Post,
  Req,
  Res,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { Request, Response } from 'express';
import {
  OperatorAuth,
  OperatorAuthId,
} from 'src/core/decorators/jwt-auth.decorator';
import { Public } from 'src/core/guard/public.decorator';
import { ResponseHelper } from 'src/core/helper/response.helper';
import { InterceptorHelper } from 'src/core/interceptors/files-interceptor';
import { CheckOutHandheldParkingTokenDto } from './dto/check-out-handheld-parking-token.dto';
import { CreateHandheldParkingTokenDto } from './dto/create-handheld-parking-token.dto';
import { ShiftSummaryHandheldParkingTokenDto } from './dto/shift-summary-handheld-parking-token.dto';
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

  @Public()
  @UseInterceptors(
    InterceptorHelper.globalFileInterceptorForCsv({ fieldName: 'file' }),
  )
  @Post('/check-in-batch')
  async checkInBatch(
    @UploadedFile() file: any,
    @Req() req: Request,
    @Res() res: Response,
  ) {
    try {
      const data = await this.handheldParkingTokenService.checkInBatch(file);
      return ResponseHelper.success({
        res,
        data,
        message: data.message,
      });
    } catch (error) {
      return ResponseHelper.error({ res, req, error });
    }
  }

  @Public()
  @UseInterceptors(
    InterceptorHelper.globalFileInterceptorForCsv({ fieldName: 'file' }),
  )
  @Post('/check-out-batch')
  async checkOutBatch(
    @UploadedFile() file: any,
    @Req() req: Request,
    @Res() res: Response,
  ) {
    try {
      const data = await this.handheldParkingTokenService.checkOutBatch(file);
      return ResponseHelper.success({
        res,
        data,
        message: data.message,
      });
    } catch (error) {
      return ResponseHelper.error({ res, req, error });
    }
  }

  @OperatorAuth()
  @Post('/shift-summary')
  async shiftSummary(
    @Body() dto: ShiftSummaryHandheldParkingTokenDto,
    @Req() req: Request,
    @Res() res: Response,
    @OperatorAuthId() operatorId: number,
  ) {
    try {
      const data = await this.handheldParkingTokenService.getShiftSummary(
        dto,
        operatorId,
      );
      return ResponseHelper.success({
        res,
        data,
        message: data.message,
      });
    } catch (error) {
      return ResponseHelper.error({ res, req, error });
    }
  }
}
