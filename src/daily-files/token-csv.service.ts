import { Injectable } from '@nestjs/common';
import * as ExcelJS from 'exceljs';
import moment from 'moment';
import { AppException } from 'src/core/exception/app-exception';
import { DailyFiles } from 'src/core/orm/entities/daily-files.entity';
import { ParkingToken } from 'src/core/orm/entities/parking-token.entity';
import { FilesUploadService } from 'src/files-upload/files-upload.service';

const TOKEN_CSV_FILE_TYPE = 'saveTokenInCsv'; // daily_files.file_type

@Injectable()
export class TokenCsvService {
  constructor(private readonly filesUploadService: FilesUploadService) {}

  /**
   * One day's parking tokens (all sites) -> CSV -> R2 -> daily_files.
   * Used by the nightly saveTokenInCsv cron and by the generate API.
   * Same date again: the R2 file is overwritten, so its link and daily_files row stay the same.
   */
  async generate(date: string) {
    const nextDay = moment(date).add(1, 'day').format('YYYY-MM-DD');

    // checkInDateTime is stored in Pakistan time
    const tokens: any[] = await ParkingToken.query()
      .where('checkInDateTime', '>=', `${date} 00:00:00`)
      .where('checkInDateTime', '<', `${nextDay} 00:00:00`)
      .orderBy('checkInDateTime');

    if (!tokens.length) {
      AppException.notFound({ message: `No parking tokens found for ${date}, file not created.` });
    }

    const file = {
      originalname: `parking-tokens-${date}.csv`,
      buffer: await this.tokensToCsv(tokens),
      mimetype: 'text/csv',
    };

    const existing: any = await DailyFiles.query()
      .where({ file_type: TOKEN_CSV_FILE_TYPE, file_date: date, site_id: null })
      .first();

    let dailyFile: any;
    if (existing) {
      await this.filesUploadService.overwriteFile(existing.file_url, file);
      dailyFile = await DailyFiles.query().patchAndFetchById(existing.id, {
        file_name: file.originalname,
        updated_at: DailyFiles.fn.now(),
      } as any);
    } else {
      const [fileUrl] = await this.filesUploadService.uploadFile([file], { destination: 'daily-files' });
      dailyFile = await DailyFiles.query().insertAndFetch({
        file_type: TOKEN_CSV_FILE_TYPE,
        file_date: date,
        site_id: null, // all sites in one file
        file_name: file.originalname,
        file_url: fileUrl,
      });
    }

    return { ...dailyFile, total_tokens: tokens.length, overwritten: Boolean(existing) };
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
}
