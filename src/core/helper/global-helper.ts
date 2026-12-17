import { HttpException, HttpStatus } from '@nestjs/common';
import fs from 'fs';
import moment from 'moment';
import { join } from 'path';
import { AppException } from '../exception/app-exception';
import { Hardware } from '../orm/entities/hardware.entity';
import { Users } from '../orm/entities/users.entity';

var dotenv = require('dotenv');

dotenv.config();

export class GlobalHelper {
  static async changeUserStatus(userId, status) {
    if (userId) {
      await Users.query().updateAndFetchById(userId, { status: status });
      return userId;
    }
    return null;
  }
  static async getFileTypeFromUrl(url) {
    if (!url || typeof url !== 'string') return 'unknown';

    try {
      // Remove query parameters and hash fragments
      const cleanUrl = url.split('?')[0].split('#')[0];

      // Extract file extension
      const parts = cleanUrl.split('.');
      if (parts.length <= 1) return 'unknown';

      const ext = parts.pop().toLowerCase();

      // Define extension categories
      const imageExts = ['jpg', 'jpeg', 'png', 'gif', 'webp', 'svg'];
      const videoExts = ['mp4', 'mov', 'avi', 'mkv', 'webm'];
      const audioExts = [
        'mp3',
        'wav',
        'ogg',
        'm4a',
        'flac',
        'aac',
        'wma',
        'opus',
        'aiff',
        'amr',
      ];
      const pdfExts = ['pdf'];
      const docExts = ['doc', 'docx'];
      const sheetExts = ['xls', 'xlsx'];

      // Detect file type
      if (imageExts.includes(ext)) return 'image';
      if (videoExts.includes(ext)) return 'video';
      if (audioExts.includes(ext)) return 'audio';
      if (pdfExts.includes(ext)) return 'pdf';
      if (docExts.includes(ext)) return 'document';
      if (sheetExts.includes(ext)) return 'spreadsheet';

      return 'unknown';
    } catch (error) {
      console.error('Error detecting file type:', error.message);
      return 'unknown';
    }
  }

  static slugify(value) {
    return value.toLowerCase().replace(/ /g, '-');
  }

  static async getUserById(userId) {
    let findOne: any = await Users.query().findById(userId);
    return findOne ? findOne : null;
  }

  static async generateOtp() {
    return Math.floor(1000 + Math.random() * 9000).toString();
  }

  static uploadFile(req, file, callback, validation: any) {
    var pregmax = new RegExp(`\\.(${validation[file.fieldname]})$`);
    if (!file.originalname.match(pregmax)) {
      return callback(
        new HttpException(
          {
            statusCode: HttpStatus.BAD_REQUEST,
            message: [`only allow ${validation[file.fieldname]}`],
            error: 'Bad Request',
          },
          HttpStatus.BAD_REQUEST,
        ),
        false,
      );
    }
    callback(null, true);
  }

  static async userGet({ userId }) {
    let findOne: any = await Users.query().findById(userId);
    return findOne ? findOne : null;
  }

  static async deleteFile({ filePath }) {
    try {
      const templatePath = join(process.cwd(), 'public', filePath);
      if (templatePath) {
        await fs.unlinkSync(templatePath);
      }
    } catch (error) {
      return false;
    }
    return true;
  }

  // The DB connection uses timezone 'Z', so format in UTC to keep the stored wall-clock time
  static formatDate(value: Date | string | null, format: string = 'YYYY-MM-DD'): string | null {
    return value ? moment.utc(value).format(format) : null;
  }

  static formatTime(value: Date | string | null): string | null {
    return value ? moment.utc(value).format('HH:mm:ss') : null;
  }

  static formatDateTime(
    value?: Date | string | null,
    format: string = 'DD-MM-YYYY hh:mm A',
  ): string {
    if (!value) return '-';
    if (moment.isMoment(value)) {
      return value.format(format);
    }
    // DB connection tz 'Z' hai — utc mein parse karo taake DB wala time hi aaye (server tz se farq na pade)
    const m = moment.utc(value, [
      moment.ISO_8601,
      'YYYY-MM-DD HH:mm:ss',
      'YYYY-MM-DD HH:mm:ss.SSS',
      'YYYY-MM-DDTHH:mm:ss.SSSZ',
      'DD-MM-YYYY hh:mm A',
      'DD-MM-YYYY HH:mm:ss',
      'YYYY-MM-DD',
      'DD-MM-YYYY',
    ]);
    return m.isValid() ? m.format(format) : '-';
  }

  static getDateTime(format: string = 'DD-MM-YYYY hh:mm A'): string {
    return moment().format(format);
  }

    static getDate(date: string = 'YYYY-MM-DD'): string {
    return moment(date).format('YYYY-MM-DD');
  }

  // 'today' -> today's date, 'yesterday' -> yesterday's date
  static getDateByDay(
    day: 'today' | 'yesterday' | string,
    format: string = 'YYYY-MM-DD',
  ): string {
    const date = day === 'yesterday' ? moment().subtract(1, 'day') : moment();
    return date.format(format);
  }

  // Global relation filter helpers
  static selectIdName = (query: any) => query.select('id', 'name');
  static selectFields =
    (...fields: (string | string[])[]) =>
    (query: any) =>
      query.select(fields.flat());

  static async getHardwareByIpOrApi(handheldId: string) {
    let hardWareData: any = await Hardware.query()
      .where('ipOrApi', handheldId)
      .first();
    if (!hardWareData) {
      AppException.badRequest({ message: 'Handheld not found' });
    }
    return hardWareData;
  }

  
}
