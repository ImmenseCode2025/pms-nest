import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { existsSync, mkdirSync, readdirSync, unlinkSync } from 'fs';
import moment from 'moment';
import mysqldump from 'mysqldump';
import { join } from 'path';
import { TokenCsvService } from 'src/daily-files/token-csv.service';

const BACKUP_DIR = join(process.cwd(), 'db-backup');
const BACKUP_PREFIX = 'pms-backup-';
const BACKUP_EXT = '.sql';
const BACKUPS_TO_KEEP = 2;

const PKT_OFFSET_MINUTES = 300;

@Injectable()
export class TasksService {
  private readonly logger = new Logger(TasksService.name);

  constructor(private readonly tokenCsvService: TokenCsvService) {}

  // Every night at 12:00 AM (Pakistan time)
  @Cron('0 0 * * *', { name: 'db-backup', timeZone: 'Asia/Karachi' })
  async dbBackup() {
    if (!existsSync(BACKUP_DIR)) {
      mkdirSync(BACKUP_DIR, { recursive: true });
    }

    const fileName = `${BACKUP_PREFIX}${moment().format('YYYY-MM-DD')}${BACKUP_EXT}`;
    const filePath = join(BACKUP_DIR, fileName);

    try {
      await mysqldump({
        connection: {
          host: process.env.DATABASE_HOST,
          port: Number(process.env.DATABASE_PORT || 3306),
          user: process.env.DATABASE_USER,
          password: process.env.DATABASE_PASSWORD,
          database: process.env.DATABASE_NAME,
        },
        dumpToFile: filePath,
      });

      this.logger.log(`DB backup created: ${filePath}`);
      this.removeOldBackups();
    } catch (error) {
      if (existsSync(filePath)) unlinkSync(filePath);
      this.logger.error(`DB backup failed: ${error.message}`);
    }
  }

  // Every night at 1:00 AM (Pakistan time): previous day's parking tokens -> CSV -> R2 -> daily_files
  @Cron('0 1 * * *', { name: 'saveTokenInCsv', timeZone: 'Asia/Karachi' })
  async saveTokenInCsv() {
    const day = moment().utcOffset(PKT_OFFSET_MINUTES).subtract(1, 'day').format('YYYY-MM-DD');

    try {
      const file = await this.tokenCsvService.generate(day);
      this.logger.log(`saveTokenInCsv: ${file.total_tokens} token(s) for ${day} saved: ${file.file_url}`);
    } catch (error) {
      this.logger.error(`saveTokenInCsv failed for ${day}: ${error.message}`);
    }
  }

  // Keep only the newest BACKUPS_TO_KEEP files; date in the name sorts correctly
  private removeOldBackups() {
    const backups = readdirSync(BACKUP_DIR)
      .filter((f) => f.startsWith(BACKUP_PREFIX) && f.endsWith(BACKUP_EXT))
      .sort()
      .reverse();

    for (const file of backups.slice(BACKUPS_TO_KEEP)) {
      unlinkSync(join(BACKUP_DIR, file));
      this.logger.log(`Old DB backup removed: ${file}`);
    }
  }
}
