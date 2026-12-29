import { Module } from '@nestjs/common';
import { DailyFilesModule } from 'src/daily-files/daily-files.module';
import { AppQueueModule } from '../app-queue/app-queue.module';
import { TasksService } from './tasks.service';

@Module({
  imports: [AppQueueModule, DailyFilesModule],
  providers: [TasksService],
  exports: [TasksService],
})
export class TasksModule {}
