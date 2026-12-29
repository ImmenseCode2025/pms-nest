import { Module } from '@nestjs/common';
import { FilesUploadModule } from 'src/files-upload/files-upload.module';
import { AppQueueModule } from '../app-queue/app-queue.module';
import { TasksService } from './tasks.service';

@Module({
  imports: [AppQueueModule, FilesUploadModule],
  providers: [TasksService],
  exports: [TasksService],
})
export class TasksModule {}
