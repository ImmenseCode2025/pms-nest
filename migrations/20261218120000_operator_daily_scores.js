/**
 * One row per operator per site per day, written by the nightly operator score job.
 * Re-running a day replaces that day's rows, so points are never counted twice.
 * operator_current_scores.current_score = SUM(points) of all days.
 *
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
exports.up = async function (knex) {
  await knex.schema.createTable('operator_daily_scores', function (table) {
    table.increments('id').primary();
    table.integer('operator_id').notNullable();
    table.integer('site_id').notNullable().defaultTo(0).index(); // parking_token.site
    table.date('score_date').notNullable().index();
    table.integer('points').notNullable().defaultTo(0);
    table.json('breakdown').nullable();
    table.timestamps(true, true);
    table.unique(['operator_id', 'site_id', 'score_date']);
  });
};

/**
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
exports.down = async function (knex) {
  await knex.schema.dropTableIfExists('operator_daily_scores');
};
