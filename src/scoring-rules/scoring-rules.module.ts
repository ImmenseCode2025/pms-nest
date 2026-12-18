import { Module } from '@nestjs/common';
import { ScoringRulesController } from './scoring-rules.controller';
import { OperatorScoresService } from './operator-scores.service';
import { ScoringRulesService } from './scoring-rules.service';

@Module({
  controllers: [ScoringRulesController],
  providers: [ScoringRulesService, OperatorScoresService],
  exports: [ScoringRulesService, OperatorScoresService],
})
export class ScoringRulesModule {}
