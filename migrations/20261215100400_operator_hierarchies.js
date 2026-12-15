/**
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
exports.up = async function (knex) {
  await knex.schema.createTable('operator_hierarchies', function (table) {
    table.increments('id');
    table.integer('operator_id').notNullable().unique();
    table.integer('site_id').nullable().index();
    table.integer('supervisor_id').nullable().index();
    table.integer('om_lead_id').nullable().index();
    table.integer('project_manager_id').nullable().index();
    table.integer('assigned_by').nullable();
    table.timestamps(true, true);
  });
};

/**
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
exports.down = async function (knex) {
  await knex.schema.dropTableIfExists('operator_hierarchies');
};
