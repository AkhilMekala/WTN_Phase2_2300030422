const http = require('http'), fs = require('fs'), path = require('path');
const KEY = process.env.INTERNAL_KEY;
const PORTS = { auth: 4001, question: 4002, exam: 4003, assessment: 4004, result: 4005, notification: 4006 };
// One JSON file per service, so each service owns its data
function db(name, initial) {
  const dir = path.join(__dirname, '..', 'data'), file = path.join(dir, name + '.json');
  fs.mkdirSync(dir, { recursive: true });
  const data = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file)) : initial;
  return { data, save: () => fs.writeFileSync(file, JSON.stringify(data)) };
}
const fail = (status, message) => { throw Object.assign(new Error(message), { status }); };
const role = (user, r) => user?.role === r || fail(403, 'Not allowed for your role');
const send = (res, code, body) => { res.writeHead(code, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(body)); };
async function readBody(req) {
  let s = '';
  for await (const c of req) { s += c; if (s.length > 100000) fail(413, 'Request too large'); }
  try { return s ? JSON.parse(s) : {}; } catch { fail(400, 'Invalid JSON'); }
}
async function call(service, method, url, body, user) {
  const r = await fetch(`http://127.0.0.1:${PORTS[service]}${url}`, { method, body: body && JSON.stringify(body),
    headers: { 'x-key': KEY, 'x-user': encodeURIComponent(JSON.stringify(user || null)) } });
  const j = await r.json();
  if (!r.ok) fail(r.status, j.error);
  return j;
}
function serve(name, routes) {
  http.createServer(async (req, res) => {
    try {
      if (req.headers['x-key'] !== KEY) fail(403, 'Use the gateway');
      const parts = req.url.split('?')[0].split('/');
      for (const [key, handler] of Object.entries(routes)) {
        const [method, pattern] = key.split(' '), p = pattern.split('/'), params = {};
        if (method !== req.method || p.length !== parts.length) continue;
        if (!p.every((s, i) => s[0] === ':' ? (params[s.slice(1)] = parts[i]) : s === parts[i])) continue;
        const user = JSON.parse(decodeURIComponent(req.headers['x-user'] || 'null'));
        return send(res, 200, await handler({ params, user, body: await readBody(req) }));
      }
      fail(404, 'Not found');
    } catch (e) { send(res, e.status || 500, { error: e.message }); }
  }).listen(PORTS[name], '127.0.0.1');
}
module.exports = { db, fail, role, send, readBody, call, serve, PORTS, KEY };
