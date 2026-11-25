import { PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { Injectable } from '@nestjs/common';
import * as ExcelJS from 'exceljs';
import * as fs from 'fs';
import * as handlebars from 'handlebars';
import moment from 'moment';
import * as path from 'path';
import * as puppeteer from 'puppeteer';
import { FERNET_KEY } from 'src/auth/auth.service';
import { AppConfigService } from 'src/core/config/app-config.service';
import { AppException } from 'src/core/exception/app-exception';
import { GlobalHelper } from 'src/core/helper/global-helper';
import { CorporateBillingPlan } from 'src/core/orm/entities/corporate-billing-plan.entity';
import { CorporateCards } from 'src/core/orm/entities/corporate-cards.entity';
import { CorporateInvoice } from 'src/core/orm/entities/corporate-invoice.entity';
import { CorporateResetPassword } from 'src/core/orm/entities/corporate-reset-password.entity';
import { Corporate } from 'src/core/orm/entities/corporate.entity';
import { PortalNotification } from 'src/core/orm/entities/portal-notification.entity';
import { CorporatePaginatedDto } from './dto/corporate-paginated.dto';
import { CreateCorporateDto } from './dto/create-corporate.dto';
import { GenerateInvoiceDto } from './dto/generate-invoice.dto';
import { UpdateCorporateDto } from './dto/update-corporate.dto';
import {
  insertPortalNotification,
  nowWallClock,
} from './corporate-notification.helper';

const fernet = require('fernet');

@Injectable()
export class CorporatesService {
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

  private encryptPassword(password: string): string {
    const secret = new fernet.Secret(FERNET_KEY);
    const token = new fernet.Token({ secret, time: Date.now() });
    return token.encode(password);
  }

  // 1. CREATE
  async create(dto: CreateCorporateDto, req?: any) {
    const existingEmail = await Corporate.query()
      .where('email', dto.email)
      .first();
    if (existingEmail) {
      AppException.badRequest({
        message: 'Corporate with this email already exists',
      });
    }

    const existingReg = await Corporate.query()
      .where('registrationNumber', dto.registrationNumber.trim())
      .first();
    if (existingReg) {
      AppException.badRequest({
        message: 'Corporate with this registration number already exists',
      });
    }

    const item = await Corporate.query().insertAndFetch({
      name: dto.name,
      registrationNumber: dto.registrationNumber.trim(),
      email: dto.email.trim(),
      contactPersonName: dto.contactPersonName,
      contactNumber: dto.contactNumber,
      password: this.encryptPassword(dto.password),
      address: dto.address ?? null,
      location: dto.location ?? null,
      quantity: dto.quantity ?? null,
      unitType: dto.unitType ?? null,
      unitPrice: dto.unitPrice ?? null,
      status: dto.status ?? 'pending',
      creationDateTime: GlobalHelper.getDateTime(),
      updatedAt: GlobalHelper.getDateTime(),
    });

    return item;
  }

  // 2. PAGINATED LISTING
  async paginated(data: any = {}) {
    const dto: CorporatePaginatedDto = data.dto || {};
    const query = this.getCorporatesFilterQuery(dto);
    return await Corporate.pagination(query, data);
  }

  // Shared by paginated + exports so both always return the same rows
  private getCorporatesFilterQuery(dto: CorporatePaginatedDto = {}) {
    const query = Corporate.query();

    if (dto.search_text) {
      const search = `%${dto.search_text}%`;
      query.where((builder) => {
        builder
          .where('name', 'like', search)
          .orWhere('contactPersonName', 'like', search)
          .orWhere('email', 'like', search)
          .orWhere('registrationNumber', 'like', search)
          .orWhere('contactNumber', 'like', search);
      });
    }

    if (dto.name) {
      query.where('name', 'like', `%${dto.name}%`);
    }

    if (dto.status) {
      query.where('status', dto.status);
    }

    if (dto.registrationNumber) {
      query.where('registrationNumber', dto.registrationNumber);
    }

    query.withGraphFetched('[corporateAddresses]');
    query.orderBy('id', 'desc');

    return query;
  }

  // ─── EXPORT (same body as /paginated) ────────────────────────────────────────

  private getExportFilters(dto: CorporatePaginatedDto) {
    const filters: { label: string; value: string }[] = [];
    if (dto.search_text) filters.push({ label: 'Search', value: dto.search_text });
    if (dto.name) filters.push({ label: 'Name', value: dto.name });
    if (dto.status) filters.push({ label: 'Status', value: this.capitalize(dto.status) });
    if (dto.registrationNumber) {
      filters.push({ label: 'Registration No.', value: dto.registrationNumber });
    }
    return filters;
  }

  private mapExportRow(corporate: any, index: number) {
    const status = String(corporate.status || '').toLowerCase();
    const statusClass =
      status === 'approved'
        ? 'badge-approved'
        : status === 'pending'
          ? 'badge-pending'
          : 'badge-rejected';
    return {
      row_number: index + 1,
      name: corporate.name || '-',
      registration_number: corporate.registrationNumber || '-',
      contact_person: corporate.contactPersonName || '-',
      email: corporate.email || '-',
      contact_number: corporate.contactNumber || '-',
      status: this.capitalize(status) || '-',
      status_class: statusClass,
      submitted_at:
        GlobalHelper.formatDate(corporate.createdAt || corporate.creationDateTime) || '-',
    };
  }

  async exportExcel(dto: CorporatePaginatedDto = {}): Promise<string> {
    const corporatesRaw: any[] = await this.getCorporatesFilterQuery(dto);
    const corporates = corporatesRaw.map((c, i) => this.mapExportRow(c, i));
    const filters = this.getExportFilters(dto);

    const workbook = new ExcelJS.Workbook();
    const worksheet = workbook.addWorksheet('Corporates');

    const headers = [
      { key: 'row_number', name: '#', width: 6, align: 'center' },
      { key: 'name', name: 'Company Name', width: 30, align: 'left' },
      { key: 'registration_number', name: 'Registration No.', width: 18, align: 'center' },
      { key: 'contact_person', name: 'Contact Person', width: 24, align: 'left' },
      { key: 'email', name: 'Email Address', width: 30, align: 'left' },
      { key: 'contact_number', name: 'Contact Number', width: 18, align: 'center' },
      { key: 'status', name: 'Status', width: 13, align: 'center' },
      { key: 'submitted_at', name: 'Submission Date', width: 18, align: 'center' },
    ];

    const lastColLetter = String.fromCharCode(65 + headers.length - 1);

    const metaRow = worksheet.addRow([
      `Generated At: ${GlobalHelper.getDateTime()}`,
      `Total Records: ${corporates.length}`,
    ]);
    metaRow.font = { italic: true, size: 9, color: { argb: '555555' } };

    const titleRow = worksheet.addRow(['Corporates Report']);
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

    corporates.forEach((corporate, index) => {
      const r = worksheet.addRow(headers.map((h) => corporate[h.key] ?? '-'));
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
      `report/corporates-${Date.now()}.xlsx`,
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    );
  }

  async exportPdf(dto: CorporatePaginatedDto = {}): Promise<string> {
    const corporatesRaw: any[] = await this.getCorporatesFilterQuery(dto);
    const corporates = corporatesRaw.map((c, i) => this.mapExportRow(c, i));
    const filters = this.getExportFilters(dto);
    const countByStatus = (status: string) =>
      corporatesRaw.filter((c) => String(c.status || '').toLowerCase() === status).length;

    const html = await this.renderHtmlTemplate('corporates/corporates-report.html', {
      generated_at: GlobalHelper.getDateTime(),
      total_records: corporates.length,
      approved_records: countByStatus('approved'),
      pending_records: countByStatus('pending'),
      rejected_records: countByStatus('rejected'),
      has_filters: filters.length > 0,
      filters,
      corporates,
    });

    const pdfBuffer = await this.htmlToPdfBuffer(html, true);
    return this.uploadReport(pdfBuffer, `report/corporates-${Date.now()}.pdf`, 'application/pdf');
  }

  private capitalize(value?: string) {
    if (!value) return '';
    return value.charAt(0).toUpperCase() + value.slice(1);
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

  // 3. READ BY ID
  async findOne(id: number) {
    const corporate = await Corporate.query()
      .findById(id)
      .withGraphFetched('[corporateAddresses, billingPlans]');
    if (!corporate) {
      AppException.notFound({ message: `Corporate #${id} not found` });
    }
    return corporate;
  }

  // 4. UPDATE
  async update(dto: UpdateCorporateDto, authId?: number) {
    await this.findOne(dto.id);

    const existingEmail = await Corporate.query()
      .where('email', dto.email.trim())
      .whereNot('id', dto.id)
      .first();
    if (existingEmail) {
      AppException.badRequest({
        message: 'Another corporate with this email already exists',
      });
    }

    const existingReg = await Corporate.query()
      .where('registrationNumber', dto.registrationNumber.trim())
      .whereNot('id', dto.id)
      .first();
    if (existingReg) {
      AppException.badRequest({
        message:
          'Another corporate with this registration number already exists',
      });
    }

    const patchPayload: Record<string, any> = {
      name: dto.name,
      registrationNumber: dto.registrationNumber.trim(),
      email: dto.email.trim(),
      contactPersonName: dto.contactPersonName,
      contactNumber: dto.contactNumber,
      address: dto.address ?? null,
      location: dto.location ?? null,
      quantity: dto.quantity ?? null,
      unitType: dto.unitType ?? null,
      unitPrice: dto.unitPrice ?? null,
      status: dto.status ?? 'pending',
      updatedAt: GlobalHelper.getDateTime(),
    };

    if (dto.password) {
      patchPayload.password = this.encryptPassword(dto.password);
    }

    const updated = await Corporate.query().patchAndFetchById(
      dto.id,
      patchPayload,
    );
    return updated;
  }

  async generateInvoice(dto: GenerateInvoiceDto, req) {
    const corporate: any = await Corporate.query().findById(dto.corporateId);
    if (!corporate) {
      AppException.notFound({
        message: `Corporate #${dto.corporateId} not found`,
      });
    }

    if (moment(dto.billingPeriodStart).isAfter(moment(dto.billingPeriodEnd))) {
      AppException.badRequest({
        message: 'billingPeriodStart cannot be after billingPeriodEnd',
      });
    }

    const existingInvoice = await CorporateInvoice.query()
      .where('corporateId', dto.corporateId)
      .where('billingPeriodStart', '<=', dto.billingPeriodEnd)
      .where('billingPeriodEnd', '>=', dto.billingPeriodStart)
      .first();

    if (existingInvoice) {
      AppException.badRequest({
        message: `Invoice already exists for this period (${existingInvoice.billingPeriodStart} to ${existingInvoice.billingPeriodEnd}) with invoice #${existingInvoice.invoiceNumber}`,
      });
    }

    const corporateId = dto.corporateId;
    const monthTag = moment(dto.billingPeriodStart).format('YYYYMM');

    // Pricing & quantities
    const quantity = Number(corporate.quantity ?? 0);
    const unitPrice = Number(corporate.unitPrice ?? 0);
    const unitType = corporate.unitType || 'vehicle';
    const subtotal = Number((quantity * unitPrice).toFixed(2));
    const discountPercentage = 0;
    const discountAmount = 0;
    const salesTaxPercentage = 5;
    const salesTaxAmount = Number(
      ((subtotal * salesTaxPercentage) / 100).toFixed(2),
    );
    const whTaxPercentage = 15;
    const whTaxAmount = Number(((subtotal * whTaxPercentage) / 100).toFixed(2));
    const totalAmount = Number(
      (subtotal + salesTaxAmount + whTaxAmount).toFixed(2),
    );

    // Dates using moment.js
    const invoiceDate = moment().format('YYYY-MM-DD');
    const dueDate = moment(dto.billingPeriodEnd)
      .add(30, 'days')
      .format('YYYY-MM-DD');

    // Registered vehicle snapshot
    const cards: any[] = await CorporateCards.query()
      .where('corporate', corporateId)
      .whereNotNull('vehicleNumber');
    const vehicleSnapshot = cards.map((c) => c.vehicleNumber).filter(Boolean);

    const invoiceMonth = moment(dto.billingPeriodStart).format('YYYY-MM');

    const newInvoice = await CorporateInvoice.query().insertAndFetch({
      invoiceNumber: `INV-${monthTag}-${corporateId}`,
      corporateId,
      billingPeriodStart: dto.billingPeriodStart,
      billingPeriodEnd: dto.billingPeriodEnd,
      invoiceDate,
      dueDate,
      invoiceMonth,
      unitType,
      unitPrice,
      quantity,
      billableVehicleCount: quantity,
      subtotal,
      discountPercentage,
      discountAmount,
      salesTaxPercentage,
      salesTaxAmount,
      whTaxPercentage,
      whTaxAmount,
      totalAmount,
      paidAmount: 0,
      arrears: 0,
      status: 'pending',
      vehicleSnapshot,
      billingBreakdown: {
        unitType,
        quantity,
        unitPrice,
        subtotal,
        discountPercentage,
        discountAmount,
        salesTaxPercentage,
        salesTaxAmount,
        whTaxPercentage,
        whTaxAmount,
        totalAmount,
      },
      notes: dto.notes || null,
      createdAt: GlobalHelper.getDateTime('YYYY-MM-DD HH:mm:ss'),
      updatedAt: GlobalHelper.getDateTime('YYYY-MM-DD HH:mm:ss'),
    });

    try {
      const pdf = await this.generateInvoicePdf(newInvoice.id);
      newInvoice.pdfPath = pdf.url;
    } catch (e) {
      console.error('Auto-generate invoice PDF error on create:', e);
    }

    return newInvoice;
  }

  async getInvoices(invoiceId: number) {
    const result: any = await CorporateInvoice.query().findById(invoiceId);
    if (result && !result.pdfPath) {
      try {
        const generated = await this.generateInvoicePdf(invoiceId);
        result.pdfPath = generated.url;
      } catch (e) {
        console.error('Auto-generate invoice PDF error on get:', e);
      }
    }
    return result ?? null;
  }

  async generateInvoicePdf(
    invoiceId: number,
  ): Promise<{ url: string; invoiceNumber: string; id: number }> {
    const invoice: any = await CorporateInvoice.query().findById(invoiceId);
    if (!invoice) {
      AppException.notFound({
        message: `Corporate invoice #${invoiceId} not found`,
      });
    }

    const corporate: any = await Corporate.query().findById(
      invoice.corporateId,
    );

    const logoPath = path.join(
      process.cwd(),
      'html-templates',
      'assets',
      'ajcl-logo.png',
    );
    let logoBase64 = '';
    if (fs.existsSync(logoPath)) {
      logoBase64 = `data:image/png;base64,${fs.readFileSync(logoPath).toString('base64')}`;
    }

    const invoiceNumber = invoice.invoiceNumber || `INV-${invoice.id}`;
    const invoiceDate = invoice.invoiceDate
      ? moment(invoice.invoiceDate).format('DD MMM YYYY')
      : moment().format('DD MMM YYYY');
    const dueDate = invoice.dueDate
      ? moment(invoice.dueDate).format('DD MMM YYYY')
      : 'Immediate';
    const invoiceMonth = invoice.billingPeriodStart
      ? moment(invoice.billingPeriodStart).format('MMMM YYYY')
      : moment().format('MMMM YYYY');
    const billingPeriod =
      invoice.billingPeriodStart && invoice.billingPeriodEnd
        ? `${moment(invoice.billingPeriodStart).format('DD MMM')} – ${moment(invoice.billingPeriodEnd).format('DD MMM YYYY')}`
        : moment().format('MMMM YYYY');
    const status = String(invoice.status || 'pending').toLowerCase();
    const isPaid = status === 'paid';
    const isOverdue = status === 'overdue' || status === 'declined';
    const statusLabel = status.charAt(0).toUpperCase() + status.slice(1);

    const corporateName = corporate?.name || 'Customer Company Name';
    const contactPerson = corporate?.contactPersonName || 'Account Manager';
    const billingAddress =
      corporate?.location || corporate?.address || 'Main Commercial Area';
    const cityCountry = 'Karachi, Pakistan';
    const contactInfo =
      [corporate?.email, corporate?.contactNumber]
        .filter(Boolean)
        .join(' · ') || 'billing@company.com';
    const taxId = corporate?.registrationNumber || '—';
    const corporateId = corporate?.id || invoice.corporateId;

    const rawUnit = String(
      invoice.unitType || corporate?.unitType || 'slots',
    ).toLowerCase();
    const isSlot = rawUnit.includes('slot');
    const quantityHeader = isSlot ? 'Number of Slots' : 'Number of Vehicles';
    const priceHeader = isSlot ? 'Slot Price' : 'Vehicle Price';
    const unitType = isSlot ? 'Slots' : 'Vehicles';
    const unitTypeLower = isSlot ? 'slots' : 'vehicles';
    const quantity = Number(
      invoice.quantity || invoice.billableVehicleCount || 1,
    );
    const billingPlan = corporate?.billingPlan || '—';
    const notes = invoice.notes || `${invoiceMonth} monthly billing invoice`;

    const unitPrice = Number(invoice.unitPrice || 0);
    const subtotal = Number(invoice.subtotal || quantity * unitPrice);
    const discountPercentage = Number(invoice.discountPercentage || 0);
    const discountAmount = Number(invoice.discountAmount || 0);
    const salesTaxPercentage = Number(invoice.salesTaxPercentage || 0);
    const salesTaxAmount = Number(invoice.salesTaxAmount || 0);
    const whTaxPercentage = Number(invoice.whTaxPercentage || 0);
    const whTaxAmount = Number(invoice.whTaxAmount || 0);
    const totalAmount = Number(
      invoice.totalAmount ||
        (subtotal - discountAmount + salesTaxAmount + whTaxAmount).toFixed(2),
    );
    const paidAmount = Number(invoice.paidAmount || 0);
    const arrears = Number(invoice.arrears || 0);
    const balanceDue = Number((totalAmount - paidAmount).toFixed(2));

    const formatCurrency = (val: number) =>
      val.toLocaleString('en-US', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      });

    const hasDiscount = discountAmount > 0 || discountPercentage > 0;

    const templateData = {
      logoBase64,
      invoiceNumber,
      invoiceDate,
      dueDate,
      invoiceMonth,
      billingPeriod,
      status,
      isPaid,
      isOverdue,
      statusLabel,
      corporateName,
      contactPerson,
      billingAddress,
      cityCountry,
      contactInfo,
      taxId,
      corporateId,
      unitType,
      unitTypeLower,
      quantityHeader,
      priceHeader,
      quantity,
      billingPlan,
      notes,
      unitPriceFormatted: formatCurrency(unitPrice),
      subtotalFormatted: formatCurrency(subtotal),
      hasDiscount,
      discountPercentage,
      discountAmountFormatted: formatCurrency(discountAmount),
      salesTaxPercentage,
      salesTaxAmountFormatted: formatCurrency(salesTaxAmount),
      whTaxPercentage,
      whTaxAmountFormatted: formatCurrency(whTaxAmount),
      totalAmountFormatted: formatCurrency(totalAmount),
      paidAmountFormatted: formatCurrency(paidAmount),
      arrearsFormatted: formatCurrency(arrears),
      balanceDueFormatted: formatCurrency(balanceDue),
    };

    const html = await this.renderHtmlTemplate(
      'corporates/corporate-invoice.html',
      templateData,
    );

    const pdfBuffer = await this.htmlToPdfBuffer(html, false);
    const fileKey = `report/corporate-invoices/invoice-${invoiceNumber}-${Date.now()}.pdf`;

    await this.s3Client.send(
      new PutObjectCommand({
        Bucket: this.bucketName,
        Key: fileKey,
        Body: pdfBuffer,
        ContentType: 'application/pdf',
      }),
    );

    const publicUrl = this.appConfigService.getR2Url(fileKey);

    await CorporateInvoice.query()
      .findById(invoiceId)
      .patch({ pdfPath: publicUrl });

    return {
      url: publicUrl,
      invoiceNumber,
      id: invoice.id,
    };
  }

  private async htmlToPdfBuffer(
    html: string,
    landscape: boolean = false,
  ): Promise<Buffer> {
    const launchOptions: any = {
      headless: true,
      args: [
        '--no-sandbox',
        '--disable-setuid-sandbox',
        '--disable-dev-shm-usage',
      ],
    };
    if (
      process.env.CHROME_DRIVER_PATH &&
      fs.existsSync(process.env.CHROME_DRIVER_PATH)
    ) {
      launchOptions.executablePath = process.env.CHROME_DRIVER_PATH;
    }

    const browser = await puppeteer.launch(launchOptions);

    try {
      const page = await browser.newPage();
      await page.setContent(html, {
        waitUntil: 'domcontentloaded',
        timeout: 60000,
      });

      // Safely wait for custom fonts without network idle hangs
      try {
        await page.evaluateHandle('document.fonts.ready');
      } catch (err) {
        // Fallback silently if offline
      }

      const pdfBuffer = await page.pdf({
        format: 'A4',
        landscape,
        printBackground: true,
        preferCSSPageSize: true,
        margin: { top: '0px', bottom: '0px', left: '0px', right: '0px' },
      });

      return Buffer.from(pdfBuffer);
    } finally {
      await browser.close();
    }
  }

  private async renderHtmlTemplate(
    templatePath: string,
    data: any,
  ): Promise<string> {
    const fullPath = path.join(process.cwd(), 'html-templates', templatePath);
    if (!fs.existsSync(fullPath)) {
      throw new Error(`Template file not found: ${fullPath}`);
    }
    const htmlTemplate = fs.readFileSync(fullPath, 'utf8');
    const compiledTemplate = handlebars.compile(htmlTemplate);
    return compiledTemplate(data);
  }

  async delete(id: number) {
    // 1. Check if Corporate exists
    const corporate: any = await Corporate.query().findById(id);
    if (!corporate) {
      AppException.notFound({ message: `Corporate #${id} not found` });
    }

    // 2. Validate status is 'pending' or 'rejected'
    const currentStatus = (
      corporate.status ||
      corporate.statusCorporate ||
      ''
    ).toLowerCase();

    if (!['pending', 'rejected'].includes(currentStatus)) {
      AppException.badRequest({
        message: `Only corporates with 'pending' or 'rejected' status can be deleted. Current status is '${corporate.status || corporate.statusCorporate}'.`,
      });
    }

    // 3. Delete corporate and its related child records inside an atomic transaction
    await Corporate.transaction(async (trx) => {
      // Delete password reset OTPs
      await CorporateResetPassword.query()
        .transacting(trx)
        .where('corporate', id)
        .delete();

      // Delete portal notifications
      await PortalNotification.query()
        .transacting(trx)
        .where('corporateId', id)
        .delete();

      // Delete corporate cards
      await CorporateCards.query()
        .transacting(trx)
        .where('corporate', id)
        .delete();

      // Delete billing plans
      await CorporateBillingPlan.query()
        .transacting(trx)
        .where('corporateId', id)
        .delete();

      // Delete corporate invoices
      await CorporateInvoice.query()
        .transacting(trx)
        .where('corporateId', id)
        .delete();

      // Delete the Corporate record itself
      await Corporate.query().transacting(trx).deleteById(id);
    });

    return { id, deleted: true };
  }

  // ─── Legacy-compatible endpoints (ported from cda-parking-chat-backend) ───

  /** Maps a raw `corporates` row to the legacy Sequelize JSON shape (no password). */
  private toLegacyCorporate(row: any) {
    if (!row) return row;
    const {
      password,
      status,
      address,
      creationDateTime,
      ...rest
    } = row;
    return {
      ...rest,
      addressId: address ?? null,
      statusCorporate: status,
      createdAt: creationDateTime,
    };
  }

  // GET api/corporates/:id  (legacy GET corporates/:id)
  async getLegacyById(id: number) {
    const corporate: any = await Corporate.query()
      .findById(id)
      .withGraphFetched('[corporateAddresses, billingPlans(orderByCreatedDesc)]')
      .modifiers({
        orderByCreatedDesc: (builder) => builder.orderBy('createdAt', 'desc'),
      });
    if (!corporate) {
      AppException.notFound({ message: 'Corporate not found' });
    }
    return this.toLegacyCorporate(corporate);
  }

  // PUT api/corporates/:id/approve  (legacy approveCorporate)
  async approveCorporate(id: number, pricePlan: any, authId?: number) {
    const corporate: any = await Corporate.query().findById(id);
    if (!corporate) {
      AppException.notFound({ message: 'Corporate not found' });
    }

    await Corporate.query()
      .findById(id)
      .patch({ status: 'approved', updatedAt: nowWallClock() } as any);

    await insertPortalNotification(Corporate.knex(), {
      title: 'Registration Approved',
      message:
        'Your corporate account has been approved. You can now log in and submit card requests.',
      portalType: 'corporate',
      corporateId: id,
      data: { type: 'corporateApproved', corporateId: id },
      createdBy: authId ?? 16,
    });

    // Default billing plan (legacy corporateFinanceService.createBillingPlan):
    // deactivate active plans, insert a new active one. Failures are logged only.
    try {
      const price = Number(pricePlan);
      const now = nowWallClock();
      await Corporate.transaction(async (trx) => {
        await CorporateBillingPlan.query(trx)
          .where('corporateId', id)
          .where('isActive', true)
          .patch({ isActive: false, updatedAt: now } as any);
        await CorporateBillingPlan.query(trx).insert({
          corporateId: id,
          pricePerVehicle: Number.isFinite(price) ? price : 0,
          effectiveFrom: moment().format('YYYY-MM-DD'),
          isActive: true,
          notes: 'Default plan',
          createdAt: now,
          updatedAt: now,
        } as any);
      });
    } catch (planErr) {
      console.error(
        '[approveCorporate] Could not create default billing plan:',
        planErr?.message,
      );
    }

    const updated = await Corporate.query().findById(id);
    return this.toLegacyCorporate(updated);
  }

  // PUT api/corporates/:id/reject  (legacy rejectCorporate)
  async rejectCorporate(id: number, authId?: number) {
    const corporate: any = await Corporate.query().findById(id);
    if (!corporate) {
      AppException.notFound({ message: 'Corporate not found' });
    }

    await Corporate.query()
      .findById(id)
      .patch({ status: 'rejected', updatedAt: nowWallClock() } as any);

    await insertPortalNotification(Corporate.knex(), {
      title: 'Registration Rejected',
      message:
        'Your corporate account registration has been rejected. Please contact support for more information.',
      portalType: 'corporate',
      corporateId: id,
      data: { type: 'corporateRejected', corporateId: id },
      createdBy: authId ?? 16,
    });

    const updated = await Corporate.query().findById(id);
    return this.toLegacyCorporate(updated);
  }
}
