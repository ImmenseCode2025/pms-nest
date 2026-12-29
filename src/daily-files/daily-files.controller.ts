import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  Req,
  Res,
} from '@nestjs/common';
import { Request, Response } from 'express';
import { ResponseHelper } from 'src/core/helper/response.helper';
import { CreateDailyFileDto } from './dto/create-daily-file.dto';
import { DailyFilesPaginatedDto } from './dto/daily-files-paginated.dto';
import { GenerateTokenCsvDto } from './dto/generate-token-csv.dto';
import { UpdateDailyFileDto } from './dto/update-daily-file.dto';
import { DailyFilesService } from './daily-files.service';
import { TokenCsvService } from './token-csv.service';

@Controller('api/daily-files')
export class DailyFilesController {
  constructor(
    private readonly dailyFilesService: DailyFilesService,
    private readonly tokenCsvService: TokenCsvService,
  ) {}

  // Same function as the nightly saveTokenInCsv cron. Same date again = file is overwritten
  @Post('/generate-token-csv')
  async generateTokenCsv(
    @Body() dto: GenerateTokenCsvDto,
    @Req() req: Request,
    @Res() res: Response,
  ) {
    try {
      const data = await this.tokenCsvService.generate(dto.date);
      return ResponseHelper.success({
        res,
        data,
        message: 'Parking tokens CSV generated successfully',
      });
    } catch (error) {
      return ResponseHelper.error({ res, req, error });
    }
  }

  @Post('/create')
  async create(
    @Body() dto: CreateDailyFileDto,
    @Req() req: Request,
    @Res() res: Response,
  ) {
    try {
      const data = await this.dailyFilesService.create({ dto });
      return ResponseHelper.success({
        res,
        data,
        message: 'Daily file created successfully',
      });
    } catch (error) {
      return ResponseHelper.error({ res, req, error });
    }
  }

  @Post('/paginated')
  async paginated(
    @Body() dto: DailyFilesPaginatedDto,
    @Query() query: any,
    @Req() req: Request,
    @Res() res: Response,
  ) {
    try {
      const data = await this.dailyFilesService.paginated({ dto, query, req });
      return ResponseHelper.success({
        res,
        data,
        message: 'Daily files retrieved successfully',
      });
    } catch (error) {
      return ResponseHelper.error({ res, req, error });
    }
  }

  @Get('/detail/:id')
  async findOne(
    @Param('id', ParseIntPipe) id: number,
    @Req() req: Request,
    @Res() res: Response,
  ) {
    try {
      const data = await this.dailyFilesService.findOne(id);
      return ResponseHelper.success({
        res,
        data,
        message: 'Daily file fetched successfully',
      });
    } catch (error) {
      return ResponseHelper.error({ res, req, error });
    }
  }

  @Patch('/update/:id')
  async update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateDailyFileDto,
    @Req() req: Request,
    @Res() res: Response,
  ) {
    try {
      const data = await this.dailyFilesService.update(id, dto);
      return ResponseHelper.success({
        res,
        data,
        message: 'Daily file updated successfully',
      });
    } catch (error) {
      return ResponseHelper.error({ res, req, error });
    }
  }

  @Delete('/delete/:id')
  async delete(
    @Param('id', ParseIntPipe) id: number,
    @Req() req: Request,
    @Res() res: Response,
  ) {
    try {
      const data = await this.dailyFilesService.delete(id);
      return ResponseHelper.success({
        res,
        data,
        message: 'Daily file deleted successfully',
      });
    } catch (error) {
      return ResponseHelper.error({ res, req, error });
    }
  }
}
