const http = require('http'), fs = require('fs'), path = require('path'), crypto = require('crypto');
const { call, send, readBody, fail, KEY } = require('./shared/lib');
const routes = { auth: 'auth', questions: 'question', exams: 'exam', attempts: 'assessment', results: 'result', notifications: 'notification' };
function verify(token = '') {
  const [p, s] = token.split('.');
  const good = crypto.createHmac('sha256', KEY).update(p || '').digest('base64url');
  if (s !== good) return null;
  const u = JSON.parse(Buffer.from(p, 'base64url'));
  return u.exp > Date.now() ? { id: u.id, name: u.name, role: u.role } : null;
}
http.createServer(async (req, res) => {
  try {
    if (req.url === '/') { res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); return res.end(fs.readFileSync(path.join(__dirname, 'public/index.html'))); }
    const [, api, first, ...rest] = req.url.split('?')[0].split('/');
    const service = api === 'api' && Object.hasOwn(routes, first) && routes[first];
    if (!service) fail(404, 'Not found');
    const user = verify(req.headers.authorization?.slice(7));
    if (!user && first !== 'auth') fail(401, 'Please log in');
    const body = req.method === 'POST' ? await readBody(req) : undefined;
    send(res, 200, await call(service, req.method, '/' + [first, ...rest].join('/'), body, user));
  } catch (e) { send(res, e.status || 500, { error: e.message }); }
}).listen(3000, '127.0.0.1', () => console.log('Open http://localhost:3000'));
