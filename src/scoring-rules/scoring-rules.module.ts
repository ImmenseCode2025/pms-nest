import { Module } from '@nestjs/common';
import { ScoringRulesController } from './scoring-rules.controller';
import { ScoringRulesService } from './scoring-rules.service';

@Module({
  controllers: [ScoringRulesController],
  providers: [ScoringRulesService],
  exports: [ScoringRulesService],
})
export class ScoringRulesModule {}
