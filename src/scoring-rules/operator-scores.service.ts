import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import moment from 'moment';
import { AppException } from 'src/core/exception/app-exception';
import { OperatorDailyScores } from 'src/core/orm/entities/operator-daily-scores.entity';
import { ParkingSite } from 'src/core/orm/entities/parking-site.entity';
import { ParkingToken } from 'src/core/orm/entities/parking-token.entity';
import { ScoringRules } from 'src/core/orm/entities/scoring-rules.entity';

// scoring_rules.action_code -> parking_token.paymentMethod ids it covers
// (payment_method: POS 15 / 1, Cash 16, FOC 14)
const ACTION_PAYMENT_METHODS: Record<string, number[]> = {
  POS_PAYMENT: [15, 1],
  CASH: [16],
  FOC_CARD: [14],
};

const PKT_OFFSET_MINUTES = 300;
const DATE_FORMAT = 'YYYY-MM-DD';

// Operator who took the payment; tokens from before payment_operator_id existed fall back to check-in
// (0 = not set, site servers default the column to 0)
const SCORED_OPERATOR = 'COALESCE(NULLIF(payment_operator_id, 0), NULLIF(checkInOperatorId, 0))';

@Injectable()
export class OperatorScoresService {
  private readonly logger = new Logger(OperatorScoresService.name);

  // Every night at 12:00 AM (Pakistan time): score the day that just ended
  @Cron('0 0 * * *', { name: 'operator-daily-scores', timeZone: 'Asia/Karachi' })
  async nightlyScores() {
    try {
      const result = await this.runDailyScores();
      this.logger.log(
        `Operator scores for ${result.score_date}: ${result.operators} operator(s), ${result.total_points} point(s)`,
      );
    } catch (error) {
      this.logger.error(`Operator scores failed: ${error.message}`);
    }
  }

  /**
   * Scores one day (default: yesterday, Pakistan time) and refreshes current scores.
   * - Tokens checked out on that day, grouped by operator + site + payment method
   * - points = count × active scoring rule points
   * - That day's operator_daily_scores rows are replaced, so running it again is safe
   * - operator_current_scores: row created if missing, else updated.
   *   current_score = SUM(points) of the CURRENT month (Pakistan time), all sites.
   *   So it starts again from 0 every month: the run at 12:00 AM on the 1st scores the
   *   last day of the old month, and the new month has no rows yet -> everyone is 0.
   */
  async runDailyScores(date?: string) {
    const scoreDate = date || moment().utcOffset(PKT_OFFSET_MINUTES).subtract(1, 'day').format(DATE_FORMAT);
    if (!moment(scoreDate, DATE_FORMAT, true).isValid()) {
      AppException.badRequest({ message: `Invalid date: ${scoreDate} (use YYYY-MM-DD)` });
    }
    const dayStart = `${scoreDate} 00:00:00`;
    const nextDayStart = `${moment(scoreDate, DATE_FORMAT).add(1, 'day').format(DATE_FORMAT)} 00:00:00`;
    const monthStart = moment().utcOffset(PKT_OFFSET_MINUTES).startOf('month').format(DATE_FORMAT);

    // paymentMethod id -> the active rule that scores it
    const rules = await ScoringRules.query()
      .select('action_code', 'points')
      .whereIn('action_code', Object.keys(ACTION_PAYMENT_METHODS))
      .where('is_active', true);

    const ruleByMethod = new Map<number, { action_code: string; points: number }>();
    for (const rule of rules) {
      for (const methodId of ACTION_PAYMENT_METHODS[rule.action_code]) {
        ruleByMethod.set(methodId, { action_code: rule.action_code, points: Number(rule.points) || 0 });
      }
    }

    const grouped: any[] = ruleByMethod.size
      ? await ParkingToken.query()
          .select(
            ParkingToken.raw(`${SCORED_OPERATOR} as operator_id`),
            ParkingToken.raw('COALESCE(site, 0) as site_id'),
            'paymentMethod',
          )
          .count('id as total')
          .where('isExited', 1)
          .whereIn('paymentMethod', [...ruleByMethod.keys()])
          .where('checkOutDateTime', '>=', dayStart)
          .where('checkOutDateTime', '<', nextDayStart)
          .whereRaw(`${SCORED_OPERATOR} IS NOT NULL`)
          .groupBy('operator_id', 'site_id', 'paymentMethod')
      : [];

    // "operator_id:site_id" -> { operator_id, site_id, points, breakdown: { ACTION_CODE: { count, points } } }
    type Entry = {
      operator_id: number;
      site_id: number;
      points: number;
      breakdown: Record<string, { count: number; points: number }>;
    };
    const byOperatorSite = new Map<string, Entry>();
    for (const g of grouped) {
      const rule = ruleByMethod.get(Number(g.paymentMethod));
      const count = Number(g.total);
      const points = count * rule.points;
      const operatorId = Number(g.operator_id);
      const siteId = Number(g.site_id);
      const key = `${operatorId}:${siteId}`;

      const entry = byOperatorSite.get(key) || { operator_id: operatorId, site_id: siteId, points: 0, breakdown: {} };
      const item = entry.breakdown[rule.action_code] || { count: 0, points: 0 };
      item.count += count;
      item.points += points;
      entry.breakdown[rule.action_code] = item;
      entry.points += points;
      byOperatorSite.set(key, entry);
    }
    const entries = [...byOperatorSite.values()];

    const dailyRows = entries.map((entry) => ({
      operator_id: entry.operator_id,
      site_id: entry.site_id,
      score_date: scoreDate,
      points: entry.points,
      breakdown: JSON.stringify(entry.breakdown),
    }));

    await OperatorDailyScores.transaction(async (trx) => {
      await OperatorDailyScores.query(trx).delete().where('score_date', scoreDate);
      if (dailyRows.length) {
        await trx.batchInsert(OperatorDailyScores.tableName, dailyRows, 500);
      }

      // Create or update each operator's row: current_score = this month's total
      await trx.raw(
        `INSERT INTO operator_current_scores (operator_id, current_score)
         SELECT t.operator_id, t.total
         FROM (
           SELECT operator_id, SUM(points) AS total
           FROM operator_daily_scores
           WHERE score_date >= ?
           GROUP BY operator_id
         ) AS t
         ON DUPLICATE KEY UPDATE current_score = t.total, updated_at = NOW()`,
        [monthStart],
      );
      // No points this month (e.g. a new month just started) -> 0
      await trx.raw(
        `UPDATE operator_current_scores
         SET current_score = 0, updated_at = NOW()
         WHERE current_score <> 0
           AND operator_id NOT IN (SELECT operator_id FROM operator_daily_scores WHERE score_date >= ?)`,
        [monthStart],
      );
    });

    // Site names only for the response, so it is clear which site each score belongs to
    const siteIds = [...new Set(entries.map((e) => e.site_id))];
    const sites = siteIds.length ? await ParkingSite.query().select('id', 'name').whereIn('id', siteIds) : [];
    const siteName = new Map(sites.map((s: any) => [Number(s.id), s.name]));

    return {
      score_date: scoreDate,
      rules: rules.map((r) => ({ action_code: r.action_code, points: Number(r.points) || 0 })),
      operators: new Set(entries.map((e) => e.operator_id)).size,
      total_points: dailyRows.reduce((sum, r) => sum + r.points, 0),
      scores: entries
        .map((e) => ({
          operator_id: e.operator_id,
          site_id: e.site_id,
          site_name: siteName.get(e.site_id) ?? null,
          points: e.points,
          breakdown: e.breakdown,
        }))
        .sort((a, b) => b.points - a.points),
    };
  }
}
