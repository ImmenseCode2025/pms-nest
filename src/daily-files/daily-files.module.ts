import { Module } from '@nestjs/common';
import { DailyFilesController } from './daily-files.controller';
import { DailyFilesService } from './daily-files.service';

@Module({
  controllers: [DailyFilesController],
  providers: [DailyFilesService],
  exports: [DailyFilesService],
})
export class DailyFilesModule {}
