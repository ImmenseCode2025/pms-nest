import { PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { Injectable } from '@nestjs/common';
import * as ExcelJS from 'exceljs';
import * as fs from 'fs';
import * as handlebars from 'handlebars';
import * as path from 'path';
import * as puppeteer from 'puppeteer';
import { AppConfigService } from 'src/core/config/app-config.service';
import { AppException } from 'src/core/exception/app-exception';
import { GlobalHelper } from 'src/core/helper/global-helper';
import { ScoringRules } from 'src/core/orm/entities/scoring-rules.entity';
import { CreateScoringRuleDto } from './dto/create-scoring-rule.dto';
import { ScoringRulesPaginatedDto } from './dto/scoring-rules-paginated.dto';
import { UpdateScoringRuleDto } from './dto/update-scoring-rule.dto';

@Injectable()
export class ScoringRulesService {
  private readonly s3Client: S3Client;
  private readonly bucketName: string;

  constructor(private readonly appConfigService: AppConfigService) {
    this.bucketName = this.appConfigService.r2BucketName;
    this.s3Client = new S3Client({
      region: 'auto',
      endpoint: this.appConfigService.r2Endpoint,
      credentials: {
        accessKeyId: this.appConfigService.r2AccessKeyId,
        secretAccessKey: this.appConfigService.r2SecretAccessKey,
      },
    });
  }

  async create(data: { dto: CreateScoringRuleDto }) {
    const { dto } = data;
    const action_code = await this.generateActionCode(dto.label);
    return await ScoringRules.query().insertAndFetch({ ...dto, action_code } as any);
  }

  async paginated(data: any = {}) {
    const dto: ScoringRulesPaginatedDto = data.dto || {};
    const query = this.buildFilterQuery(dto);
    return await ScoringRules.pagination(query, data);
  }

  private buildFilterQuery(dto: ScoringRulesPaginatedDto = {}) {
    const query = ScoringRules.query();

    if (dto.search) {
      query.where((builder) => {
        builder
          .where('action_code', 'like', `%${dto.search}%`)
          .orWhere('label', 'like', `%${dto.search}%`)
          .orWhere('description', 'like', `%${dto.search}%`);
      });
    }

    if (dto.is_active !== undefined && dto.is_active !== null) {
      query.where('is_active', dto.is_active);
    }

    query.orderBy('id', 'desc');
    return query;
  }

  private getExportFilters(dto: ScoringRulesPaginatedDto = {}) {
    const filters: { label: string; value: string }[] = [];
    if (dto.search) filters.push({ label: 'Search', value: dto.search });
    if (dto.is_active !== undefined && dto.is_active !== null) {
      filters.push({
        label: 'Status',
        value: dto.is_active ? 'Active' : 'Inactive',
      });
    }
    return filters;
  }

  private mapExportRow(rule: any, index: number) {
    const isActive = Boolean(rule.is_active);
    return {
      row_number: index + 1,
      action_code: rule.action_code || '-',
      label: rule.label || '-',
      points: rule.points ?? 0,
      description: rule.description || '-',
      status: isActive ? 'Active' : 'Inactive',
      status_class: isActive ? 'badge-active' : 'badge-inactive',
      created_at: rule.created_at
        ? GlobalHelper.formatDateTime(rule.created_at, 'MMM DD, YYYY')
        : '-',
    };
  }

  async exportExcel(dto: ScoringRulesPaginatedDto = {}): Promise<string> {
    const raw: any[] = await this.buildFilterQuery(dto);
    const rules = raw.map((r, i) => this.mapExportRow(r, i));
    const filters = this.getExportFilters(dto);

    const workbook = new ExcelJS.Workbook();
    const worksheet = workbook.addWorksheet('Scoring Rules');

    const headers = [
      { key: 'row_number', name: '#', width: 6, align: 'center' },
      { key: 'action_code', name: 'Action Code', width: 26, align: 'left' },
      { key: 'label', name: 'Label', width: 26, align: 'left' },
      { key: 'points', name: 'Points', width: 12, align: 'center' },
      { key: 'description', name: 'Description', width: 38, align: 'left' },
      { key: 'status', name: 'Status', width: 14, align: 'center' },
      { key: 'created_at', name: 'Created Date', width: 18, align: 'center' },
    ];

    const lastColLetter = String.fromCharCode(65 + headers.length - 1);

    const metaRow = worksheet.addRow([
      `Generated At: ${GlobalHelper.getDateTime()}`,
      `Total Records: ${rules.length}`,
    ]);
    metaRow.font = { italic: true, size: 9, color: { argb: '555555' } };

    const titleRow = worksheet.addRow(['Scoring Rules Report']);
    worksheet.mergeCells(`A2:${lastColLetter}2`);
    const titleCell = worksheet.getCell('A2');
    titleCell.font = { bold: true, size: 14, color: { argb: '1447B1' } };
    titleCell.alignment = { vertical: 'middle', horizontal: 'center' };
    titleRow.height = 28;

    if (filters.length > 0) {
      const filterStr = filters.map((f) => `${f.label}: ${f.value}`).join('  |  ');
      worksheet.addRow([`Applied Filters: ${filterStr}`]);
      worksheet.mergeCells(`A3:${lastColLetter}3`);
      const fCell = worksheet.getCell('A3');
      fCell.font = { italic: true, size: 9, color: { argb: '333333' } };
      fCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'F1F5F9' } };
    }

    worksheet.addRow([]);

    const headerRow = worksheet.addRow(headers.map((h) => h.name));
    headerRow.height = 22;
    headerRow.eachCell((cell, colNum) => {
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: '0F172A' } };
      cell.font = { bold: true, color: { argb: 'FFFFFF' }, size: 10 };
      cell.alignment = {
        vertical: 'middle',
        horizontal: (headers[colNum - 1]?.align as any) || 'left',
      };
      cell.border = {
        top: { style: 'thin', color: { argb: 'CBD5E1' } },
        bottom: { style: 'medium', color: { argb: '000000' } },
      };
    });

    rules.forEach((rule, index) => {
      const r = worksheet.addRow(headers.map((h) => rule[h.key] ?? '-'));
      r.height = 19;
      const isEven = index % 2 === 0;
      r.eachCell((cell, colNum) => {
        cell.font = { size: 9, color: { argb: '1E293B' } };
        cell.alignment = {
          vertical: 'middle',
          horizontal: (headers[colNum - 1]?.align as any) || 'left',
        };
        cell.border = { bottom: { style: 'thin', color: { argb: 'E2E8F0' } } };
        if (isEven) {
          cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'F8FAFC' } };
        }
      });
    });

    headers.forEach((h, idx) => {
      worksheet.getColumn(idx + 1).width = h.width;
    });

    const buffer: any = await workbook.xlsx.writeBuffer();
    return this.uploadReport(
      buffer,
      `report/scoring-rules-${Date.now()}.xlsx`,
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    );
  }

  async exportPdf(dto: ScoringRulesPaginatedDto = {}): Promise<string> {
    const raw: any[] = await this.buildFilterQuery(dto);
    const rules = raw.map((r, i) => this.mapExportRow(r, i));
    const filters = this.getExportFilters(dto);

    const html = await this.renderHtmlTemplate('scoring-rules/scoring-rules-report.html', {
      generated_at: GlobalHelper.getDateTime(),
      total_records: rules.length,
      active_records: raw.filter((r) => Boolean(r.is_active)).length,
      inactive_records: raw.filter((r) => !r.is_active).length,
      has_filters: filters.length > 0,
      filters,
      rules,
    });

    const pdfBuffer = await this.htmlToPdfBuffer(html);
    return this.uploadReport(pdfBuffer, `report/scoring-rules-${Date.now()}.pdf`, 'application/pdf');
  }

  private async uploadReport(body: any, fileKey: string, contentType: string) {
    await this.s3Client.send(
      new PutObjectCommand({
        Bucket: this.bucketName,
        Key: fileKey,
        Body: body,
        ContentType: contentType,
      }),
    );
    return this.appConfigService.getR2Url(fileKey);
  }

  private async htmlToPdfBuffer(html: string): Promise<Buffer> {
    const browser = await puppeteer.launch({
      headless: true,
      executablePath: process.env.CHROME_DRIVER_PATH,
      args: ['--no-sandbox', '--disable-setuid-sandbox'],
    });
    try {
      const page = await browser.newPage();
      await page.setContent(html, { waitUntil: 'load' });
      const pdfBuffer = await page.pdf({
        format: 'A4',
        landscape: true,
        printBackground: true,
        margin: { top: '8mm', right: '8mm', bottom: '8mm', left: '8mm' },
      });
      return Buffer.from(pdfBuffer);
    } finally {
      await browser.close();
    }
  }

  private async renderHtmlTemplate(templatePath: string, data: any): Promise<string> {
    const fullPath = path.join(process.cwd(), 'html-templates', templatePath);
    if (!fs.existsSync(fullPath)) {
      throw new Error(`Template file not found: ${fullPath}`);
    }
    const htmlTemplate = fs.readFileSync(fullPath, 'utf8');
    return handlebars.compile(htmlTemplate)(data);
  }

  async findOne(id: number) {
    const item = await ScoringRules.query().findById(id);
    if (!item) {
      AppException.notFound({ message: `Scoring rule with ID ${id} not found.` });
    }
    return item;
  }

  async update(id: number, dto: UpdateScoringRuleDto) {
    await this.findOne(id);
    // action_code update par nahi badalta (label badle tab bhi) — local server isi code se rule dhoondta hai
    return await ScoringRules.query().patchAndFetchById(id, dto as any);
  }

  async delete(id: number) {
    await this.findOne(id);
    await ScoringRules.query().deleteById(id);
    return true;
  }

  // Label se code: "Cash Collection" -> CASH_COLLECTION. Pehle se ho to _2, _3 ...
  private async generateActionCode(label: string): Promise<string> {
    const base =
      String(label || '')
        .trim()
        .toUpperCase()
        .replace(/[^A-Z0-9]+/g, '_')
        .replace(/^_+|_+$/g, '')
        .slice(0, 56) || 'RULE';

    const taken = new Set<string>(
      (
        await ScoringRules.query()
          .where('action_code', base)
          .orWhere('action_code', 'like', `${base}\_%`)
          .select('action_code')
      ).map((r: any) => r.action_code),
    );

    if (!taken.has(base)) return base;
    for (let i = 2; ; i++) {
      const code = `${base}_${i}`;
      if (!taken.has(code)) return code;
    }
  }
}
