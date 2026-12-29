import { Module } from '@nestjs/common';
import { FilesUploadModule } from 'src/files-upload/files-upload.module';
import { DailyFilesController } from './daily-files.controller';
import { DailyFilesService } from './daily-files.service';
import { TokenCsvService } from './token-csv.service';

@Module({
  imports: [FilesUploadModule],
  controllers: [DailyFilesController],
  providers: [DailyFilesService, TokenCsvService],
  exports: [DailyFilesService, TokenCsvService],
})
export class DailyFilesModule {}
