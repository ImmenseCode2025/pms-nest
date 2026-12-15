/**
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
exports.up = async function (knex) {
  await knex.schema.createTable('scoring_rules', function (table) {
    table.increments('id');
    table.string('action_code', 64).nullable().unique();
    table.string('label', 255).nullable();
    table.integer('points').nullable().defaultTo(0);
    table.boolean('is_active').nullable().defaultTo(true);
    table.text('description').nullable();
    table.timestamps(true, true);
  });
};

/**
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
exports.down = async function (knex) {
  await knex.schema.dropTableIfExists('scoring_rules');
};
