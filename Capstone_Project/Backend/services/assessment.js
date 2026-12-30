const { spawnSync } = require('child_process');
const { db, fail, role, serve, call } = require('../shared/lib');
const store = db('assessment', { attempts: [] });
// DEMO ONLY: vm is not a security sandbox. Use Judge0 or locked-down containers in production.
function runTests(code, tests) {
  if (process.env.ALLOW_CODE !== '1') return null;
  const runner = `const vm=require('vm');const[c,t]=JSON.parse(require('fs').readFileSync(0));let n=0;
    for(const x of t){try{const r=vm.runInNewContext(c+';JSON.stringify(solve(...'+JSON.stringify(x.args)+'))',{},{timeout:1000});
    if(r===JSON.stringify(x.out))n++}catch{}}process.stdout.write(String(n))`;
  const r = spawnSync(process.execPath, ['--max-old-space-size=64', '-e', runner], { input: JSON.stringify([code, tests]), timeout: 5000, env: {} });
  return Number(r.stdout) || 0;
}
function grade(q, a) {
  if (a === undefined || a === '') return 0;
  if (q.type === 'mcq') return a === q.answer ? q.marks : -(q.negative || 0);
  const passed = runTests(String(a), q.tests);
  return passed === null ? null : q.marks * passed / q.tests.length;
}
async function finish(at) {
  if (at.status === 'done') return { done: true };
  const exam = await call('exam', 'GET', '/internal/exams/' + at.examId);
  const items = exam.questions.map(q => ({ topic: q.topic, max: q.marks, score: grade(q, at.answers[q.id]) }));
  await call('result', 'POST', '/internal/results', { examId: exam.id, title: exam.title, student: at.student, items });
  at.status = 'done'; store.save();
  return { done: true };
}
const mine = (user, id) => store.data.attempts.find(a => a.id === id && a.student.id === user?.id) || fail(404, 'Attempt not found');
serve('assessment', {
  'POST /attempts/start/:examId': async ({ user, params }) => {
    role(user, 'student');
    const exam = await call('exam', 'GET', '/internal/exams/' + params.examId), now = Date.now();
    let at = store.data.attempts.find(a => a.examId === exam.id && a.student.id === user.id);
    if (at?.status === 'done') fail(409, 'You have already submitted this exam');
    if (!at) {
      if (now < exam.start || now >= exam.end) fail(403, 'This exam is not open right now');
      at = { id: 'a' + (store.data.attempts.length + 1), examId: exam.id, student: user, answers: {}, status: 'active',
        endsAt: Math.min(now + exam.duration * 60000, exam.end) };
      store.data.attempts.push(at); store.save();
    }
    return { id: at.id, remaining: at.endsAt - now, answers: at.answers,
      questions: exam.questions.map(({ id, type, text, options, marks }) => ({ id, type, text, options, marks })) };
  },
  'POST /attempts/:id/answer': ({ user, params, body }) => {
    const at = mine(user, params.id);
    if (at.status === 'done' || Date.now() > at.endsAt) fail(403, 'Time is over');
    at.answers[body.questionId] = body.answer; store.save();
    return { saved: true };
  },
  'POST /attempts/:id/submit': ({ user, params }) => finish(mine(user, params.id))
});
// Auto-submit expired attempts, even if the student closed the browser
setInterval(() => store.data.attempts.filter(a => a.status === 'active' && Date.now() > a.endsAt)
  .forEach(a => finish(a).catch(e => console.error(e.message))), 5000);
