import { Injectable } from '@nestjs/common';
import * as ExcelJS from 'exceljs';
import moment from 'moment';
import { AppException } from 'src/core/exception/app-exception';
import { TokenTypeEnum } from 'src/core/helper/enum/global.enum';
import { GlobalHelper } from 'src/core/helper/global-helper';
import { LodashHelper } from 'src/core/helper/lodash-helper';
import { Operator, ParkingToken } from 'src/core/orm/entities';
import { ParkingPrice } from 'src/core/orm/entities/parking-price.entity';
import { Readable } from 'stream';
import { CheckOutHandheldParkingTokenDto } from './dto/check-out-handheld-parking-token.dto';
import { CreateHandheldParkingTokenDto } from './dto/create-handheld-parking-token.dto';
import { ShiftSummaryHandheldParkingTokenDto } from './dto/shift-summary-handheld-parking-token.dto';
import { UpdateHandheldTokenFocOperatorDto } from './dto/update-token-foc-operator.dto';
import { UpdateHandheldTokenPosDto } from './dto/update-token-pos.dto';

const HANDHELD = 'handheld';

@Injectable()
export class HandheldParkingTokenService {
  // ───────────── CSV helpers ─────────────

  private getCellValue(cell: ExcelJS.Cell): any {
    const val = cell.value;
    if (val === null || val === undefined) return '';
    if (typeof val === 'object') {
      if (val instanceof Date) return val;
      if ('result' in val) return (val as any).result ?? '';
      if ('text' in val) return (val as any).text ?? '';
      if ('richText' in val && Array.isArray((val as any).richText)) {
        return (val as any).richText.map((t: any) => t.text).join('');
      }
    }
    return val;
  }

  private cleanString(val: any): string {
    if (val === null || val === undefined) return '';
    return String(val).trim();
  }

  private parseDateTime(val: any): string | null {
    if (!val) return null;
    if (val instanceof Date) {
      return moment(val).format('YYYY-MM-DD HH:mm:ss');
    }
    if (typeof val === 'number') {
      const date = new Date(Math.round((val - 25569) * 86400 * 1000));
      return moment(date).format('YYYY-MM-DD HH:mm:ss');
    }
    const str = String(val).trim();
    if (!str) return null;
    const m = moment(
      str,
      [
        'YYYY-MM-DD HH:mm:ss.SSS',
        'YYYY-MM-DD HH:mm:ss',
        'YYYY-MM-DDTHH:mm:ss.SSSZ',
        'YYYY-MM-DDTHH:mm:ss',
        'DD-MM-YYYY HH:mm:ss',
        'DD/MM/YYYY HH:mm:ss',
        'YYYY/MM/DD HH:mm:ss',
        moment.ISO_8601,
      ],
      true,
    );
    return m.isValid() ? m.format('YYYY-MM-DD HH:mm:ss') : null;
  }

  private resolveVehicleType(type: any): number | null {
    if (!type && type !== 0) return null;
    const s = String(type).trim().toLowerCase();
    if (s === 'car' || s === '1') return 1;
    if (s === 'bus' || s === '3') return 3;
    if (s === 'bike' || s === '4') return 4;
    if (s === 'van' || s === '5') return 5;
    return null;
  }

  private resolvePaymentMethod(method: any): {
    isValid: boolean;
    id: number | null;
  } {
    const s = this.cleanString(method).toLowerCase();
    if (!s) return { isValid: false, id: null };
    if (s === 'skip' || s === 'unpaid') return { isValid: true, id: null };
    if (s === 'cash' || s === '16') return { isValid: true, id: 16 };
    if (s === 'pos' || s === '15') return { isValid: true, id: 15 };
    if (s === 'foc' || s === 'free car' || s === '14') {
      return { isValid: true, id: 14 };
    }
    if (s === 'online' || s === '18') return { isValid: true, id: 18 };
    if (['scratch card', 'scratchcard', 'scratch_card', '6'].includes(s)) {
      return { isValid: true, id: 6 };
    }
    return { isValid: false, id: null };
  }

  private toNumberOrNull(val: string): number | null {
    return val && !isNaN(Number(val)) ? Number(val) : null;
  }

  /** CSV file parse karke worksheet + header→column map deta hai */
  private async readCsv(file: any, requiredColumns: string[]) {
    if (!file || !file.buffer) {
      AppException.badRequest({ message: 'Invalid or missing CSV file' });
    }

    const workbook = new ExcelJS.Workbook();
    try {
      await workbook.csv.read(Readable.from(file.buffer));
    } catch {
      AppException.badRequest({
        message: 'Invalid CSV file. Unable to parse file.',
      });
    }

    const worksheet = workbook.worksheets[0];
    if (!worksheet || worksheet.rowCount <= 1) {
      AppException.badRequest({ message: 'CSV file is empty' });
    }

    const col: Record<string, number> = {};
    worksheet.getRow(1).eachCell((cell, colNumber) => {
      col[this.cleanString(cell.value)] = colNumber;
    });

    const missingColumns = requiredColumns.filter((c) => !col[c]);
    if (missingColumns.length > 0) {
      AppException.badRequest({
        message: `Missing columns: [${missingColumns.join(', ')}]`,
      });
    }

    const get = (row: ExcelJS.Row, name: string) =>
      col[name] ? this.getCellValue(row.getCell(col[name])) : '';

    return { worksheet, get };
  }

  /** DB mein already maujood tokens (tokenNumber → row) */
  private async findExistingTokens(tokenNumbers: string[]) {
    const existingMap = new Map<string, any>();
    for (let i = 0; i < tokenNumbers.length; i += 1000) {
      const found = await ParkingToken.query()
        .whereIn('tokenNumber', tokenNumbers.slice(i, i + 1000))
        .select(
          'id',
          'tokenNumber',
          'isExited',
          'checkInDateTime',
          'paymentMethod',
          'amount',
        );
      found.forEach((f) =>
        existingMap.set(this.cleanString(f.tokenNumber).toLowerCase(), f),
      );
    }
    return existingMap;
  }
  async create(dto: CreateHandheldParkingTokenDto) {
    const now = moment().format('YYYY-MM-DD HH:mm:ss');
    const inserted = await ParkingToken.query().insertAndFetch({
      tokenNumber: dto.tokenNumber,
      checkInDateTime: dto.checkInDateTime,
      site: dto.site,
      status: 'active',
      hardware: dto.hardware,
      vehicleType: dto.vehicleType,
      paymentMethod: dto.paymentMethod,
      tokenType: TokenTypeEnum.Handheld,
      carNo: dto.carNo,
      isExited: false,
      updatedAt: now,
      generatedDateTime: now,
      amount: dto.amount,
      checkInOperatorId: dto.checkInOperatorId,
      // Paid at entry -> the check-in operator took the payment
      payment_operator_id: this.toNumberOrNull(this.cleanString(dto.paymentMethod))
        ? this.toNumberOrNull(this.cleanString(dto.checkInOperatorId)) || 0
        : 0,
    });
    return inserted;
  }
  async checkOut(dto: CheckOutHandheldParkingTokenDto) {
    const token = await ParkingToken.query()
      .whereRaw('LOWER(TRIM(tokenNumber)) = LOWER(TRIM(?))', [dto.tokenNumber])
      .first();

    if (token?.isExited) {
      AppException.badRequest({ message: 'Token already checked out' });
    }

    const now = moment().format('YYYY-MM-DD HH:mm:ss');
    const payload: Partial<ParkingToken> = {
      isExited: true,
      checkOutDateTime: dto.checkOutDateTime,
      checkOutOperatorId: Number(dto.checkOutOperatorId),
      updatedAt: now,
    };
    if (dto.paymentMethod) payload.paymentMethod = Number(dto.paymentMethod);
    // Unpaid at entry (or token unknown) and paid now -> the check-out operator took the payment
    if (Number(dto.paymentMethod) && !token?.paymentMethod) {
      payload.payment_operator_id = Number(dto.checkOutOperatorId);
    }
    if (dto.amount) payload.amount = Number(dto.amount);
    if (dto?.pos_id) payload.pos_id = Number(dto.pos_id);
    if (dto?.foc_operator_id) {
      payload.foc_operator_id = Number(dto.foc_operator_id);
    }

    if (token) {
      return await ParkingToken.query().patchAndFetchById(token.id, payload);
    }

    return await ParkingToken.query().insertAndFetch({
      ...payload,
      tokenNumber: dto.tokenNumber.trim(),
      status: 'active',
      tokenType: TokenTypeEnum.Handheld,
      generatedDateTime: now,
    });
  }

  // ───────────── Batch: Check-in ─────────────

  async checkInBatch(file: any) {
    const { worksheet, get } = await this.readCsv(file, [
      'tokenNumber',
      'carNo',
      'hardware',
      'site',
      'vehicleType',
      'paymentMethod',
      'checkInDateTime',
      'checkInOperatorId',
    ]);

    const errors: Array<{ row: number; tokenNumber?: string; error: string }> =
      [];
    const rows: any[] = [];

    for (let r = 2; r <= worksheet.rowCount; r++) {
      const row = worksheet.getRow(r);
      const tokenNumber = this.cleanString(get(row, 'tokenNumber'));
      const carNo = this.cleanString(get(row, 'carNo'));
      const rawHardware = this.cleanString(get(row, 'hardware'));
      const rawSite = this.cleanString(get(row, 'site'));
      const rawVehicleType = this.cleanString(get(row, 'vehicleType'));
      const rawPaymentMethod = this.cleanString(get(row, 'paymentMethod'));
      const rawCheckInDateTime = get(row, 'checkInDateTime');
      const rawCheckInOperatorId = this.cleanString(
        get(row, 'checkInOperatorId'),
      );
      const rawAmount = this.cleanString(get(row, 'amount'));

      // Khali row skip
      if (!tokenNumber && !carNo) continue;

      const fail = (error: string) =>
        errors.push({ row: r, tokenNumber, error });

      if (!tokenNumber || !carNo) {
        fail('tokenNumber and carNo are required');
        continue;
      }

      const hardware = this.toNumberOrNull(rawHardware);
      if (hardware === null) {
        fail(`Invalid or missing hardware: ${rawHardware}`);
        continue;
      }

      const site = this.toNumberOrNull(rawSite);
      if (site === null) {
        fail(`Invalid or missing site: ${rawSite}`);
        continue;
      }

      const vehicleType = this.resolveVehicleType(rawVehicleType);
      if (vehicleType === null) {
        fail(`Invalid Vehicle Type: ${rawVehicleType}`);
        continue;
      }

      const payment = this.resolvePaymentMethod(rawPaymentMethod);
      if (!payment.isValid) {
        fail(`Invalid Payment Method: ${rawPaymentMethod}`);
        continue;
      }

      const checkInDateTime = this.parseDateTime(rawCheckInDateTime);
      if (!checkInDateTime) {
        fail(`Invalid Check-in Date Time: ${rawCheckInDateTime}`);
        continue;
      }

      const checkInOperatorId = this.toNumberOrNull(rawCheckInOperatorId);
      if (checkInOperatorId === null) {
        fail(`Invalid or missing checkInOperatorId: ${rawCheckInOperatorId}`);
        continue;
      }

      if (rawAmount && isNaN(Number(rawAmount))) {
        fail(`Invalid amount: ${rawAmount}`);
        continue;
      }

      rows.push({
        rowNumber: r,
        tokenNumber,
        carNo,
        hardware,
        site,
        vehicleType,
        paymentMethod: payment.id,
        checkInDateTime,
        checkInOperatorId,
        amount: rawAmount ? Number(rawAmount) : null,
      });
    }

    const existingMap = await this.findExistingTokens(
      rows.map((r) => r.tokenNumber),
    );

    const now = moment().format('YYYY-MM-DD HH:mm:ss');
    const toInsert: any[] = [];
    const toUpdate: Array<{ id: number; patch: any }> = [];
    const seen = new Set<string>();

    for (const row of rows) {
      const key = row.tokenNumber.toLowerCase();
      if (seen.has(key)) {
        errors.push({
          row: row.rowNumber,
          tokenNumber: row.tokenNumber,
          error: 'Duplicate tokenNumber in file',
        });
        continue;
      }
      seen.add(key);

      const existing = existingMap.get(key);
      if (existing) {
        // Agar token pehle se ho to update karo (checkout fields preserve rakho)
        toUpdate.push({
          id: existing.id,
          patch: {
            carNo: row.carNo,
            hardware: row.hardware,
            site: row.site,
            vehicleType: row.vehicleType,
            checkInDateTime: row.checkInDateTime,
            checkInOperatorId: row.checkInOperatorId,
            ...(!existing.isExited || existing.paymentMethod == null
              ? {
                  paymentMethod: row.paymentMethod,
                  // Paid at entry -> the check-in operator took the payment
                  payment_operator_id:
                    row.paymentMethod != null ? row.checkInOperatorId : 0,
                }
              : {}),
            ...(!existing.isExited || existing.amount == null
              ? { amount: row.amount }
              : {}),
            updatedAt: now,
          },
        });
        continue;
      }

      toInsert.push({
        tokenNumber: row.tokenNumber,
        carNo: row.carNo,
        hardware: row.hardware,
        site: row.site,
        vehicleType: row.vehicleType,
        paymentMethod: row.paymentMethod,
        checkInDateTime: row.checkInDateTime,
        checkInOperatorId: row.checkInOperatorId,
        payment_operator_id:
          row.paymentMethod != null ? row.checkInOperatorId : 0,
        amount: row.amount,
        status: 'active',
        tokenType: TokenTypeEnum.Handheld,
        isExited: 0,
        generatedDateTime: now,
        updatedAt: now,
      });
    }

    if (toInsert.length > 0 || toUpdate.length > 0) {
      const knex = ParkingToken.knex();
      await knex.transaction(async (trx) => {
        if (toInsert.length > 0) {
          await trx.batchInsert(ParkingToken.tableName, toInsert, 500);
        }
        for (const u of toUpdate) {
          await trx(ParkingToken.tableName).where('id', u.id).update(u.patch);
        }
      });
    }

    return {
      inserted: toInsert.length,
      updated: toUpdate.length,
      skipped: 0,
      errored: errors.length,
      message: `${toInsert.length} Record(s) inserted, ${toUpdate.length} Record(s) updated and ${errors.length} Record(s) errored`,
      errors: errors.slice(0, 100),
    };
  }

  // ───────────── Batch: Check-out ─────────────

  async checkOutBatch(file: any) {
    const { worksheet, get } = await this.readCsv(file, [
      'tokenNumber',
      'checkOutDateTime',
      'checkOutOperatorId',
    ]);

    const errors: Array<{ row: number; tokenNumber?: string; error: string }> =
      [];
    const rows: any[] = [];

    for (let r = 2; r <= worksheet.rowCount; r++) {
      const row = worksheet.getRow(r);
      const tokenNumber = this.cleanString(get(row, 'tokenNumber'));
      const rawCheckOutDateTime = get(row, 'checkOutDateTime');
      const rawCheckOutOperatorId = this.cleanString(
        get(row, 'checkOutOperatorId'),
      );
      const rawPaymentMethod = this.cleanString(get(row, 'paymentMethod'));
      const rawAmount = this.cleanString(get(row, 'amount'));
      const rawPosId = this.cleanString(get(row, 'pos_id'));
      const rawFocOperatorId = this.cleanString(get(row, 'foc_operator_id'));

      if (!tokenNumber) continue;

      const fail = (error: string) =>
        errors.push({ row: r, tokenNumber, error });

      const checkOutDateTime = this.parseDateTime(rawCheckOutDateTime);
      if (!checkOutDateTime) {
        fail(`Invalid Check-out Date Time: ${rawCheckOutDateTime}`);
        continue;
      }

      const checkOutOperatorId = this.toNumberOrNull(rawCheckOutOperatorId);
      if (checkOutOperatorId === null) {
        fail(`Invalid or missing checkOutOperatorId: ${rawCheckOutOperatorId}`);
        continue;
      }

      let paymentMethod: number | null | undefined = undefined;
      if (rawPaymentMethod) {
        const payment = this.resolvePaymentMethod(rawPaymentMethod);
        if (!payment.isValid) {
          fail(`Invalid Payment Method: ${rawPaymentMethod}`);
          continue;
        }
        paymentMethod = payment.id;
      }

      if (rawAmount && isNaN(Number(rawAmount))) {
        fail(`Invalid amount: ${rawAmount}`);
        continue;
      }

      if (rawPosId && isNaN(Number(rawPosId))) {
        fail(`Invalid pos_id: ${rawPosId}`);
        continue;
      }

      if (rawFocOperatorId && isNaN(Number(rawFocOperatorId))) {
        fail(`Invalid foc_operator_id: ${rawFocOperatorId}`);
        continue;
      }

      rows.push({
        rowNumber: r,
        tokenNumber,
        checkOutDateTime,
        checkOutOperatorId,
        paymentMethod,
        amount: rawAmount ? Number(rawAmount) : undefined,
        pos_id: rawPosId ? Number(rawPosId) : undefined,
        foc_operator_id: rawFocOperatorId
          ? Number(rawFocOperatorId)
          : undefined,
      });
    }

    const existingMap = await this.findExistingTokens(
      rows.map((r) => r.tokenNumber),
    );

    const now = moment().format('YYYY-MM-DD HH:mm:ss');
    const toInsert: any[] = [];
    const toUpdate: Array<{ id: number; patch: any }> = [];
    const seen = new Set<string>();

    for (const row of rows) {
      const key = row.tokenNumber.toLowerCase();
      const fail = (error: string) =>
        errors.push({
          row: row.rowNumber,
          tokenNumber: row.tokenNumber,
          error,
        });

      if (seen.has(key)) {
        fail('Duplicate tokenNumber in file');
        continue;
      }
      seen.add(key);

      const patch = {
        isExited: 1,
        checkOutDateTime: row.checkOutDateTime,
        checkOutOperatorId: row.checkOutOperatorId,
        ...(row.paymentMethod !== undefined
          ? { paymentMethod: row.paymentMethod }
          : {}),
        ...(row.amount !== undefined ? { amount: row.amount } : {}),
        ...(row.pos_id !== undefined ? { pos_id: row.pos_id } : {}),
        ...(row.foc_operator_id !== undefined
          ? { foc_operator_id: row.foc_operator_id }
          : {}),
        updatedAt: now,
      };

      const existing = existingMap.get(key);

      // Unpaid at entry (or token unknown) and paid now -> the check-out operator took the payment
      if (row.paymentMethod && !existing?.paymentMethod) {
        (patch as any).payment_operator_id = row.checkOutOperatorId;
      }

      if (!existing) {
        toInsert.push({
          ...patch,
          tokenNumber: row.tokenNumber,
          status: 'active',
          tokenType: TokenTypeEnum.Handheld,
          generatedDateTime: now,
        });
        continue;
      }

      toUpdate.push({
        id: existing.id,
        patch,
      });
    }

    if (toInsert.length > 0 || toUpdate.length > 0) {
      const knex = ParkingToken.knex();
      await knex.transaction(async (trx) => {
        if (toInsert.length > 0) {
          await trx.batchInsert(ParkingToken.tableName, toInsert, 500);
        }
        for (const u of toUpdate) {
          await trx(ParkingToken.tableName).where('id', u.id).update(u.patch);
        }
      });
    }

    const processed = toUpdate.length + toInsert.length;
    return {
      inserted: toInsert.length,
      updated: toUpdate.length,
      errored: errors.length,
      message: `${processed} Record(s) checked out (${toInsert.length} inserted, ${toUpdate.length} updated) and ${errors.length} Record(s) errored`,
      errors: errors.slice(0, 100),
    };
  }

  // ───────────── Shift Summary (sirf handheld tokens) ─────────────

  async getShiftSummary(
    dto: ShiftSummaryHandheldParkingTokenDto,
    operatorId?: number,
  ) {
    const hardWareData: any = await GlobalHelper.getHardwareByIpOrApi(
      dto.handheldId,
    );
    const shiftDate = GlobalHelper.getDateByDay(dto.date);

    // DB mein hi group + count: paymentMethod × vehicleType
    const grouped: any[] = await ParkingToken.query()
      .select('paymentMethod', 'vehicleType')
      .count('id as total')
      .where({
        tokenType: TokenTypeEnum.Handheld,
        hardware: hardWareData.id,
        site: dto.siteId,
        checkInOperatorId: operatorId,
      })
      .whereRaw('DATE(checkInDateTime) = ?', [shiftDate])
      .groupBy('paymentMethod', 'vehicleType');

    if (!grouped || grouped.length === 0) {
      AppException.badRequest({ message: 'No Summary Data Found!' });
    }

    // FOC (14), Cash (16), POS (15/1), Online (18)
    const categoryOf = (paymentMethod: any) => {
      const p = Number(paymentMethod);
      if (p === 14) return 'foc';
      if (p === 16) return 'cash';
      if (p === 15 || p === 1) return 'pos';
      if (p === 18) return 'online';
      return 'other';
    };

    // counts[category][vehicleType] = total
    const counts: Record<string, Record<number, number>> = {};
    for (const g of grouped) {
      const cat = categoryOf(g.paymentMethod);
      counts[cat] = counts[cat] || {};
      counts[cat][Number(g.vehicleType)] =
        (counts[cat][Number(g.vehicleType)] || 0) + Number(g.total);
    }

    const count = (cat: string, vehicleType?: number) => {
      const byVehicle = counts[cat] || {};
      if (vehicleType !== undefined) return byVehicle[vehicleType] || 0;
      return Object.values(byVehicle).reduce((a, b) => a + b, 0);
    };

    const CAR = 1;
    const BUS = 3;
    const BIKE = 4;
    const VAN = 5;

    const focTickets = count('foc');
    const cashTickets = count('cash');
    const posTickets = count('pos');
    const onlineTickets = count('online');
    const totalTickets = focTickets + cashTickets + posTickets + onlineTickets;

    // Rates parking_price se (FOC revenue mein shamil nahi)
    const prices = await ParkingPrice.query().where('siteId', dto.siteId);
    const priceMap = LodashHelper.keyBy(prices, (p: any) =>
      Number(p.vehicleType),
    );
    const carRate = Number(priceMap[CAR]?.amount) || 0;
    const busRate = Number(priceMap[BUS]?.amount) || 0;
    const bikeRate = Number(priceMap[BIKE]?.amount) || 0;
    const vanRate = Number(priceMap[VAN]?.amount) || 0;

    const revenue = (cat: string) =>
      count(cat, CAR) * carRate +
      count(cat, VAN) * vanRate +
      count(cat, BUS) * busRate +
      count(cat, BIKE) * bikeRate;

    const cashRevenue = revenue('cash');
    const posRevenue = revenue('pos');
    const onlineRevenue = revenue('online');
    const totalRevenue = cashRevenue + posRevenue + onlineRevenue;

    const operator = await Operator.query().findById(operatorId);

    return {
      message: 'Summary Retrieved Successfully!',
      receipt_title: 'Shift-End Summary Receipt',
      shift_date: shiftDate,
      generation_datetime: GlobalHelper.getDateTime(),
      operator: operator?.username ?? '-',

      rates: {
        car_rate: `${carRate} PKR`,
        van_rate: `${vanRate} PKR`,
        bus_rate: `${busRate} PKR`,
        bike_rate: `${bikeRate} PKR`,
      },

      summary: {
        foc_tickets: focTickets,
        foc_car_tickets: count('foc', CAR),
        foc_van_tickets: count('foc', VAN),
        foc_bus_tickets: count('foc', BUS),
        foc_bike_tickets: count('foc', BIKE),
        cash_tickets: cashTickets,
        cash_car_tickets: count('cash', CAR),
        cash_van_tickets: count('cash', VAN),
        cash_bus_tickets: count('cash', BUS),
        cash_bike_tickets: count('cash', BIKE),
        cash_revenue: `${cashRevenue} PKR`,
        pos_tickets: posTickets,
        pos_car_tickets: count('pos', CAR),
        pos_van_tickets: count('pos', VAN),
        pos_bus_tickets: count('pos', BUS),
        pos_bike_tickets: count('pos', BIKE),
        pos_revenue: `${posRevenue} PKR`,
        online_tickets: onlineTickets,
        online_car_tickets: count('online', CAR),
        online_van_tickets: count('online', VAN),
        online_bus_tickets: count('online', BUS),
        online_bike_tickets: count('online', BIKE),
        online_revenue: `${onlineRevenue} PKR`,
        total_tickets: totalTickets,
        total_revenue: `${totalRevenue} PKR`,
      },
      response: 'success',
    };
  }

  // ───────────── POS / FOC operator / Get token ─────────────

  /** Token number sy latest handheld token — na mile to 404 */
  private async findLatestOrFail(tokenNumber: string): Promise<ParkingToken> {
    const token = await ParkingToken.query()
      .where({
        tokenType: TokenTypeEnum.Handheld,
        tokenNumber: (tokenNumber || '').trim(),
      })
      .orderBy('id', 'desc')
      .first();

    if (!token) {
      AppException.notFound({
        message: `Ticket with token number ${tokenNumber} not found`,
      });
    }
    return token;
  }

  async updatePos(dto: UpdateHandheldTokenPosDto) {
    const token = await this.findLatestOrFail(dto.tokenNumber);
    const updated = await ParkingToken.query().patchAndFetchById(token.id, {
      pos_id: dto.posId,
      updatedAt: moment().format('YYYY-MM-DD HH:mm:ss'),
    });
    return {
      tokenNumber: updated.tokenNumber,
      posId: updated.pos_id,
    };
  }

  async updateFocOperator(dto: UpdateHandheldTokenFocOperatorDto) {
    const token = await this.findLatestOrFail(dto.tokenNumber);
    const updated = await ParkingToken.query().patchAndFetchById(token.id, {
      foc_operator_id: dto.focOperatorId,
      updatedAt: moment().format('YYYY-MM-DD HH:mm:ss'),
    });
    return {
      tokenNumber: updated.tokenNumber,
      focOperatorId: updated.foc_operator_id,
    };
  }

  /** Pora ticket — site, vehicle type, payment method saath, aur andar kitni der raha (minutes) */
  async findByNumber(tokenNumber: string) {
    const token: any = await this.findLatestOrFail(tokenNumber);
    await token.$fetchGraph('[parking_site, vehicle_type, tokenPaymentMethod]');
    return token;
  }
}
