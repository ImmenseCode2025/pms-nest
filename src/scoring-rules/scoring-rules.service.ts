import { Injectable } from '@nestjs/common';
import { AppException } from 'src/core/exception/app-exception';
import { ScoringRules } from 'src/core/orm/entities/scoring-rules.entity';
import { CreateScoringRuleDto } from './dto/create-scoring-rule.dto';
import { ScoringRulesPaginatedDto } from './dto/scoring-rules-paginated.dto';
import { UpdateScoringRuleDto } from './dto/update-scoring-rule.dto';

@Injectable()
export class ScoringRulesService {
  async create(data: { dto: CreateScoringRuleDto }) {
    const { dto } = data;
    const action_code = await this.generateActionCode(dto.label);
    return await ScoringRules.query().insertAndFetch({ ...dto, action_code } as any);
  }

  async paginated(data: any = {}) {
    const dto: ScoringRulesPaginatedDto = data.dto || {};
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

    return await ScoringRules.pagination(query, data);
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
