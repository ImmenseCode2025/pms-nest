import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import * as ExcelJS from 'exceljs';
import { existsSync, mkdirSync, readdirSync, unlinkSync } from 'fs';
import moment from 'moment';
import mysqldump from 'mysqldump';
import { join } from 'path';
import { DailyFiles } from 'src/core/orm/entities/daily-files.entity';
import { ParkingToken } from 'src/core/orm/entities/parking-token.entity';
import { FilesUploadService } from 'src/files-upload/files-upload.service';

const BACKUP_DIR = join(process.cwd(), 'db-backup');
const BACKUP_PREFIX = 'pms-backup-';
const BACKUP_EXT = '.sql';
const BACKUPS_TO_KEEP = 2;

const PKT_OFFSET_MINUTES = 300;
const TOKEN_CSV_FILE_TYPE = 'saveTokenInCsv'; // daily_files.file_type

@Injectable()
export class TasksService {
  private readonly logger = new Logger(TasksService.name);

  constructor(private readonly filesUploadService: FilesUploadService) {}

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
    const nextDay = moment(day).add(1, 'day').format('YYYY-MM-DD');

    try {
      // checkInDateTime is stored in Pakistan time
      const tokens: any[] = await ParkingToken.query()
        .where('checkInDateTime', '>=', `${day} 00:00:00`)
        .where('checkInDateTime', '<', `${nextDay} 00:00:00`)
        .orderBy('checkInDateTime');

      if (!tokens.length) {
        this.logger.warn(`saveTokenInCsv: no parking tokens for ${day}, file not created`);
        return;
      }

      const fileName = `parking-tokens-${day}.csv`;
      const [fileUrl] = await this.filesUploadService.uploadFile(
        [{ originalname: fileName, buffer: await this.tokensToCsv(tokens), mimetype: 'text/csv' }],
        { destination: 'daily-files' },
      );

      // Same day again -> the row is updated, not duplicated
      await DailyFiles.upsert({
        whereClause: { file_type: TOKEN_CSV_FILE_TYPE, file_date: day, site_id: null },
        data: {
          file_type: TOKEN_CSV_FILE_TYPE,
          file_date: day,
          site_id: null, // all sites in one file
          file_name: fileName,
          file_url: fileUrl,
        },
      });

      this.logger.log(`saveTokenInCsv: ${tokens.length} token(s) for ${day} saved: ${fileUrl}`);
    } catch (error) {
      this.logger.error(`saveTokenInCsv failed for ${day}: ${error.message}`);
    }
  }

  // All parking_token columns; the DB driver reads dates as UTC, so format them as UTC to keep the stored time
  private async tokensToCsv(tokens: any[]): Promise<Buffer> {
    const columns = Object.keys(tokens[0]);
    const workbook = new ExcelJS.Workbook();
    const worksheet = workbook.addWorksheet('Parking Tokens');

    worksheet.addRow(columns);
    for (const token of tokens) {
      worksheet.addRow(
        columns.map((column) =>
          token[column] instanceof Date
            ? moment.utc(token[column]).format('YYYY-MM-DD HH:mm:ss')
            : token[column],
        ),
      );
    }

    return Buffer.from(await workbook.csv.writeBuffer());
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
