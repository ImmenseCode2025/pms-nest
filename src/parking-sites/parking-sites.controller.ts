import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Post,
  Put,
  Query,
  Req,
  Res,
} from '@nestjs/common';
import { Request, Response } from 'express';
import { AuthId } from 'src/core/decorators/auth-id.decorator';
import { Public } from 'src/core/guard/public.decorator';
import { ResponseHelper } from 'src/core/helper/response.helper';
import { GetHandheldInfoDto } from './dto/get-handheld-info.dto';
import { RegisterParkingSiteDto } from './dto/register-parking-site.dto';
import { SearchParkingSitesDto } from './dto/search-parking-sites.dto';
import { UpdateParkingPriceDto } from './dto/update-parking-price.dto';
import { ParkingSitesService } from './parking-sites.service';

@Controller('api/parking-sites')
export class ParkingSitesController {
  constructor(private readonly parkingSitesService: ParkingSitesService) {}

  @Public()
  @Get('/dropdown')
  async dropdown(@Req() req: Request, @Res() res: Response) {
    try {
      const data = await this.parkingSitesService.dropdown();
      return ResponseHelper.success({
        res,
        data,
        message: 'Parking sites dropdown fetched successfully',
      });
    } catch (error) {
      return ResponseHelper.error({ res, req, error });
    }
  }

  @Public()
  @Post('/dropdown')
  async dropdownPost(@Req() req: Request, @Res() res: Response) {
    try {
      const data = await this.parkingSitesService.dropdown();
      return ResponseHelper.success({
        res,
        data,
        message: 'Parking sites dropdown fetched successfully',
      });
    } catch (error) {
      return ResponseHelper.error({ res, req, error });
    }
  }

  // Public: all parking sites + pricing per vehicle type.
  @Public()
  @Get('/public-info')
  async publicInfo(@Req() req: Request, @Res() res: Response) {
    try {
      const data = await this.parkingSitesService.publicInfo();
      return ResponseHelper.success({
        res,
        data,
        message: 'Parking info fetched successfully',
      });
    } catch (error) {
      return ResponseHelper.error({ res, req, error });
    }
  }

  @Post('/paginated')
  async paginated(
    @Body() dto: SearchParkingSitesDto,
    @Req() req: Request,
    @Res() res: Response,
    @Query() query,
  ) {
    try {
      const data = await this.parkingSitesService.paginated({
        dto,
        req,
        query,
      });
      return ResponseHelper.success({
        res,
        data,
        message: 'Fetched Successfully',
      });
    } catch (error) {
      return ResponseHelper.error({ res, req, error });
    }
  }

  @Get('/site-dropdown')
  async siteDropdown(@Req() req: Request, @Res() res: Response) {
    try {
      const data = await this.parkingSitesService.siteDropdown();
      return ResponseHelper.success({
        res,
        data,
        message: 'Parking sites dropdown fetched successfully',
      });
    } catch (error) {
      return ResponseHelper.error({ res, req, error });
    }
  }

  @Post('/register')
  async register(
    @Body() dto: RegisterParkingSiteDto,
    @Req() req: Request,
    @Res() res: Response,
    @AuthId() authId: number,
  ) {
    try {
      const data = await this.parkingSitesService.register(dto, authId);
      return ResponseHelper.success({
        res,
        data,
        message: 'Parking Site Registered Successfully!',
      });
    } catch (error) {
      return ResponseHelper.error({ res, req, error });
    }
  }

  @Get('/detail/:id')
  async detail(
    @Param('id', ParseIntPipe) id: number,
    @Req() req: Request,
    @Res() res: Response,
  ) {
    try {
      const data = await this.parkingSitesService.detail(id);
      return ResponseHelper.success({
        res,
        data,
        message: 'Parking site detail fetched successfully',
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
      const data = await this.parkingSitesService.delete(id);
      return ResponseHelper.success({
        res,
        data,
        message: 'Parking site deleted successfully',
      });
    } catch (error) {
      return ResponseHelper.error({ res, req, error });
    }
  }

  @Public()
  @Post('get-info')
  async getInfo(
    @Body() dto: GetHandheldInfoDto,
    @Req() req: Request,
    @Res() res: Response,
  ) {
    try {
      const data = await this.parkingSitesService.getHandheldInfo(dto);
      return ResponseHelper.success({
        res,
        data,
        message: 'Parking site info fetched successfully',
      });
    } catch (error) {
      return ResponseHelper.error({ res, req, error });
    }
  }

  // Set the prices of ALL vehicle types for a site (each row upserted).
  // Body: { siteId, prices: [{ vehicleType, amount }] } — every vehicle type required
  @Put('/update-price')
  async updatePrice(
    @Body() dto: UpdateParkingPriceDto,
    @Req() req: Request,
    @Res() res: Response,
    @AuthId() authId: number,
  ) {
    try {
      const data = await this.parkingSitesService.updatePrice(dto, authId);
      return ResponseHelper.success({ res, data, message: data.message });
    } catch (error) {
      return ResponseHelper.error({ res, req, error });
    }
  }
}
