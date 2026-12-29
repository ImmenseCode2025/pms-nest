import { PartialType } from '@nestjs/mapped-types';
import { CreateDailyFileDto } from './create-daily-file.dto';

export class UpdateDailyFileDto extends PartialType(CreateDailyFileDto) {}
