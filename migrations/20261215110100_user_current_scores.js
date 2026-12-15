/**
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
exports.up = async function (knex) {
  await knex.schema.createTable('user_current_scores', function (table) {
    table.increments('id').primary();
    table.integer('user_id').notNullable().unique();
    table.string('role', 50).nullable();
    table.integer('current_score').nullable().defaultTo(0);
    table.timestamps(true, true);
  });
};

/**
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
exports.down = async function (knex) {
  await knex.schema.dropTableIfExists('user_current_scores');
};
