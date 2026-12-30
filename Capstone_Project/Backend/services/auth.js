const crypto = require('crypto');
const { db, fail, serve } = require('../shared/lib');
const store = db('auth', { users: [] });
const hash = (pw, salt) => crypto.scryptSync(pw, salt, 32).toString('hex');
const session = u => {
  const user = { id: u.id, name: u.name, role: u.role };
  const p = Buffer.from(JSON.stringify({ ...user, exp: Date.now() + 8 * 36e5 })).toString('base64url');
  return { token: p + '.' + crypto.createHmac('sha256', process.env.INTERNAL_KEY).update(p).digest('base64url'), user };
};
serve('auth', {
  'POST /auth/register': ({ body: { name, email, password, inviteCode } }) => {
    if (!name || !email || String(password || '').length < 6) fail(400, 'Name, email and a 6+ character password are required');
    if (store.data.users.some(u => u.email === email)) fail(409, 'Email already registered');
    if (inviteCode && inviteCode !== process.env.FACULTY_CODE) fail(403, 'Wrong faculty code');
    const salt = crypto.randomBytes(16).toString('hex');
    const u = { id: crypto.randomUUID(), name, email, salt, hash: hash(String(password), salt), role: inviteCode ? 'faculty' : 'student' };
    store.data.users.push(u); store.save();
    return session(u);
  },
  'POST /auth/login': ({ body }) => {
    const u = store.data.users.find(x => x.email === body.email);
    if (!u || hash(String(body.password || ''), u.salt) !== u.hash) fail(401, 'Wrong email or password');
    return session(u);
  }
});
