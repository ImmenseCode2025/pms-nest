/**
 * Seeds the super-admin user.
 * Run: npm run db:seed  (or: npx knex seed:run --specific=01_super_admin_user.js)
 *
 * The password is encrypted with the same Fernet key AuthService uses, so it
 * cannot be written as a plain SQL insert. Safe to re-run: skips if the email exists.
 */
const fernet = require('fernet');

const FERNET_KEY = 'i3vVJAiA2-e6JIBoTBwvmQNmTXvVhbr60p5jOYVRVws=';

const SUPER_ADMIN = {
  username: 'Super Admin',
  email: 'admin@gmail.com',
  password: 'Name123!',
  contact: '00000000000',
  cnic: '0000000000000',
};

exports.seed = async function (knex) {
  const existing = await knex('user').where('email', SUPER_ADMIN.email).first();
  if (existing) {
    console.log(`Super admin already exists (id: ${existing.id}), skipping.`);
    return;
  }

  const secret = new fernet.Secret(FERNET_KEY);
  const token = new fernet.Token({ secret, time: Date.now() });

  const row = {
    username: SUPER_ADMIN.username,
    email: SUPER_ADMIN.email,
    contact: SUPER_ADMIN.contact,
    cnic: SUPER_ADMIN.cnic,
    password: token.encode(SUPER_ADMIN.password),
    access: 'super-admin',
    user_type: 'Admin',
    status: 'completed',
    creationSource: 'manual',
    isDeleted: 0,
    // Super admin belongs to no site; the column default fails the parking_site FK
    site: null,
  };

  const columns = await knex('user').columnInfo();

  // address is also a FK; send NULL so its default cannot break the insert
  if (columns.address && columns.address.nullable) {
    row.address = null;
  }

  // Report every NOT NULL column without a default that the row leaves out
  const missing = Object.entries(columns)
    .filter(([name, info]) => name !== 'id' && !info.nullable && info.defaultValue === null && !(name in row))
    .map(([name, info]) => `${name} (${info.type})`);
  if (missing.length) {
    throw new Error(`user table requires values for: ${missing.join(', ')}`);
  }

  await knex('user').insert(row);

  console.log(`Super admin created: ${SUPER_ADMIN.email}`);
};
