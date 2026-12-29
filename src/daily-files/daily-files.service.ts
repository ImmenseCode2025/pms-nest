import { Injectable } from '@nestjs/common';
import { AppException } from 'src/core/exception/app-exception';
import { DailyFiles } from 'src/core/orm/entities/daily-files.entity';
import { ParkingSite } from 'src/core/orm/entities/parking-site.entity';
import { CreateDailyFileDto } from './dto/create-daily-file.dto';
import { DailyFilesPaginatedDto } from './dto/daily-files-paginated.dto';
import { UpdateDailyFileDto } from './dto/update-daily-file.dto';

@Injectable()
export class DailyFilesService {
  async create(data: { dto: CreateDailyFileDto }) {
    const { dto } = data;
    const created: any = await DailyFiles.query().insert(this.pickFields(dto));
    return await this.findOne(created.id);
  }

  async paginated(data: any = {}) {
    const dto: DailyFilesPaginatedDto = data.dto || {};
    const query = this.baseQuery();

    if (dto.search) {
      query.where((builder) => {
        builder
          .where('file_name', 'like', `%${dto.search}%`)
          .orWhere('file_type', 'like', `%${dto.search}%`);
      });
    }
    if (dto.file_type) query.where('file_type', dto.file_type);
    if (dto.site_id) query.where('site_id', dto.site_id);
    if (dto.date_from) query.where('file_date', '>=', dto.date_from);
    if (dto.date_to) query.where('file_date', '<=', dto.date_to);

    query.orderBy('file_date', 'desc').orderBy('id', 'desc');
    return await DailyFiles.pagination(query, data);
  }

  async findOne(id: number) {
    const item = await this.baseQuery().findById(id);
    if (!item) {
      AppException.notFound({ message: `Daily file with ID ${id} not found.` });
    }
    return item;
  }

  async update(id: number, dto: UpdateDailyFileDto) {
    await this.findOne(id);
    await this.checkSite(dto.site_id);
    await DailyFiles.query()
      .findById(id)
      .patch({
        ...this.pickFields(dto),
        updated_at: DailyFiles.fn.now(),
      } as any);
    return this.findOne(id);
  }

  async delete(id: number) {
    await this.findOne(id);
    await DailyFiles.query().deleteById(id);
    return true;
  }

  private baseQuery() {
    return DailyFiles.query()
      .withGraphFetched('site(siteFields)')
      .modifiers({ siteFields: DailyFiles.selectFields('id', 'name') });
  }

  // Only table columns reach the DB, not extra body fields (undefined ones are skipped)
  private pickFields(dto: UpdateDailyFileDto) {
    const { file_type, file_date, site_id, file_name, file_url } = dto;
    return { file_type, file_date, site_id, file_name, file_url };
  }

  private async checkSite(siteId?: number | null) {
    if (siteId === undefined || siteId === null) return;
    const site = await ParkingSite.query().findById(siteId).select('id');
    if (!site) {
      AppException.badRequest({
        message: `Parking site with ID ${siteId} not found.`,
      });
    }
  }
}
