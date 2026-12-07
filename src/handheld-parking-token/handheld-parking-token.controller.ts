import {
  Body,
  Controller,
  Get,
  Param,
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
import { UpdateHandheldTokenFocOperatorDto } from './dto/update-token-foc-operator.dto';
import { UpdateHandheldTokenPosDto } from './dto/update-token-pos.dto';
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

  // POST /api/handheld-parking-token/update-pos  body: { tokenNumber, posId }
  @Public()
  @Post('/update-pos')
  async updatePos(
    @Body() dto: UpdateHandheldTokenPosDto,
    @Req() req: Request,
    @Res() res: Response,
  ) {
    try {
      const data = await this.handheldParkingTokenService.updatePos(dto);
      return ResponseHelper.success({
        res,
        data,
        message: 'Ticket POS updated successfully',
      });
    } catch (error) {
      return ResponseHelper.error({ res, req, error });
    }
  }

  // POST /api/handheld-parking-token/update-foc-operator  body: { tokenNumber, focOperatorId }
  @Public()
  @Post('/update-foc-operator')
  async updateFocOperator(
    @Body() dto: UpdateHandheldTokenFocOperatorDto,
    @Req() req: Request,
    @Res() res: Response,
  ) {
    try {
      const data =
        await this.handheldParkingTokenService.updateFocOperator(dto);
      return ResponseHelper.success({
        res,
        data,
        message: 'Ticket FOC operator updated successfully',
      });
    } catch (error) {
      return ResponseHelper.error({ res, req, error });
    }
  }

  // GET /api/handheld-parking-token/get-token/:tokenNumber — pore ticket ki info
  @Public()
  @Get('/get-token/:tokenNumber')
  async findByNumber(
    @Param('tokenNumber') tokenNumber: string,
    @Req() req: Request,
    @Res() res: Response,
  ) {
    try {
      const data =
        await this.handheldParkingTokenService.findByNumber(tokenNumber);
      return ResponseHelper.success({
        res,
        data,
        message: 'Ticket fetched successfully',
      });
    } catch (error) {
      return ResponseHelper.error({ res, req, error });
    }
  }
}
