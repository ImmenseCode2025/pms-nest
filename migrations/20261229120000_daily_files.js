/**
 * Links of the daily files, by file type, date and site.
 *
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
exports.up = async function (knex) {
  await knex.schema.createTable('daily_files', function (table) {
    table.increments('id').primary();
    table.string('file_type', 50).nullable();
    table.date('file_date').nullable(); // the day the file is for, not the day it was created
    table.integer('site_id').nullable(); // parking_site.id (NULL = all sites)
    table.string('file_name', 255).nullable();
    table.text('file_url').nullable();
    table.timestamps(true, true);
    table.index(['file_date', 'file_type', 'site_id'], 'idx_daily_files_date_type_site');
  });
};

/**
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
exports.down = async function (knex) {
  await knex.schema.dropTableIfExists('daily_files');
};
