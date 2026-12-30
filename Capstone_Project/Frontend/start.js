const { spawn } = require('child_process'), crypto = require('crypto');
const env = { ...process.env, INTERNAL_KEY: crypto.randomBytes(32).toString('hex'), FACULTY_CODE: process.env.FACULTY_CODE || 'FACULTY123' };
const files = ['auth', 'question', 'exam', 'assessment', 'result', 'notification'].map(n => `services/${n}.js`).concat('gateway.js');
const kids = files.map(f => spawn(process.execPath, [f], { cwd: __dirname, env, stdio: 'inherit' }));
process.on('exit', () => kids.forEach(k => k.kill()));
['SIGINT', 'SIGTERM'].forEach(s => process.on(s, () => process.exit()));
kids.forEach(k => k.on('exit', code => code && process.exit(code)));
