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
};

exports.seed = async function (knex) {
  const existing = await knex('user').where('email', SUPER_ADMIN.email).first();
  if (existing) {
    console.log(`Super admin already exists (id: ${existing.id}), skipping.`);
    return;
  }

  const secret = new fernet.Secret(FERNET_KEY);
  const token = new fernet.Token({ secret, time: Date.now() });

  await knex('user').insert({
    username: SUPER_ADMIN.username,
    email: SUPER_ADMIN.email,
    password: token.encode(SUPER_ADMIN.password),
    access: 'super-admin',
    user_type: 'Admin',
    status: 'completed',
    creationSource: 'manual',
    isDeleted: 0,
  });

  console.log(`Super admin created: ${SUPER_ADMIN.email}`);
};
