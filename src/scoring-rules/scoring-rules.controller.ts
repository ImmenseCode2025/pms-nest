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
import { CreateScoringRuleDto } from './dto/create-scoring-rule.dto';
import { RunDailyScoresDto } from './dto/run-daily-scores.dto';
import { ScoringRulesPaginatedDto } from './dto/scoring-rules-paginated.dto';
import { UpdateScoringRuleDto } from './dto/update-scoring-rule.dto';
import { OperatorScoresService } from './operator-scores.service';
import { ScoringRulesService } from './scoring-rules.service';

@Controller('api/scoring-rules')
export class ScoringRulesController {
  constructor(
    private readonly scoringRulesService: ScoringRulesService,
    private readonly operatorScoresService: OperatorScoresService,
  ) {}

  // Runs the same function as the nightly operator-scores cron (for testing).
  // Body: { date?: 'YYYY-MM-DD' } — left out = yesterday
  @Post('/run-daily-scores')
  async runDailyScores(
    @Body() dto: RunDailyScoresDto,
    @Req() req: Request,
    @Res() res: Response,
  ) {
    try {
      const data = await this.operatorScoresService.runDailyScores(dto.date);
      return ResponseHelper.success({
        res,
        data,
        message: 'Operator daily scores calculated successfully',
      });
    } catch (error) {
      return ResponseHelper.error({ res, req, error });
    }
  }

  @Post('/create')
  async create(
    @Body() dto: CreateScoringRuleDto,
    @Req() req: Request,
    @Res() res: Response,
  ) {
    try {
      const data = await this.scoringRulesService.create({ dto });
      return ResponseHelper.success({
        res,
        data,
        message: 'Scoring rule created successfully',
      });
    } catch (error) {
      return ResponseHelper.error({ res, req, error });
    }
  }

  @Post('/paginated')
  async paginated(
    @Body() dto: ScoringRulesPaginatedDto,
    @Query() query: any,
    @Req() req: Request,
    @Res() res: Response,
  ) {
    try {
      const data = await this.scoringRulesService.paginated({ dto, query, req });
      return ResponseHelper.success({
        res,
        data,
        message: 'Scoring rules retrieved successfully',
      });
    } catch (error) {
      return ResponseHelper.error({ res, req, error });
    }
  }

  @Post('/export-pdf')
  async exportPdf(
    @Body() dto: ScoringRulesPaginatedDto,
    @Req() req: Request,
    @Res() res: Response,
  ) {
    try {
      const url = await this.scoringRulesService.exportPdf(dto);
      return ResponseHelper.success({
        res,
        data: { url },
        message: 'Scoring rules PDF generated successfully',
      });
    } catch (error) {
      return ResponseHelper.error({ res, req, error });
    }
  }

  @Post('/export-excel')
  async exportExcel(
    @Body() dto: ScoringRulesPaginatedDto,
    @Req() req: Request,
    @Res() res: Response,
  ) {
    try {
      const url = await this.scoringRulesService.exportExcel(dto);
      return ResponseHelper.success({
        res,
        data: { url },
        message: 'Scoring rules Excel generated successfully',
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
      const data = await this.scoringRulesService.findOne(id);
      return ResponseHelper.success({
        res,
        data,
        message: 'Scoring rule fetched successfully',
      });
    } catch (error) {
      return ResponseHelper.error({ res, req, error });
    }
  }

  @Patch('/update/:id')
  async update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateScoringRuleDto,
    @Req() req: Request,
    @Res() res: Response,
  ) {
    try {
      const data = await this.scoringRulesService.update(id, dto);
      return ResponseHelper.success({
        res,
        data,
        message: 'Scoring rule updated successfully',
      });
    } catch (error) {
      return ResponseHelper.error({ res, req, error });
    }
  }

  @Delete('delete/:id')
  async delete(
    @Param('id', ParseIntPipe) id: number,
    @Req() req: Request,
    @Res() res: Response,
  ) {
    try {
      const data = await this.scoringRulesService.delete(id);
      return ResponseHelper.success({
        res,
        data,
        message: 'Scoring rule deleted successfully',
      });
    } catch (error) {
      return ResponseHelper.error({ res, req, error });
    }
  }
}
