const { db, fail, role, serve, call } = require('../shared/lib');
const store = db('exam', { exams: [] });
const summary = ({ questions, ...e }) => ({ ...e, count: questions.length });
serve('exam', {
  'POST /exams': async ({ user, body: b }) => {
    role(user, 'faculty');
    const start = Date.parse(b.start), end = Date.parse(b.end);
    if (!b.title || !(b.duration > 0) || !(end > start) || !b.questionIds?.length) fail(400, 'Check title, duration, time window and questions');
    // Copy the questions so later edits do not change this exam
    const questions = await call('question', 'POST', '/internal/questions', { ids: [...new Set(b.questionIds)] });
    const exam = { id: 'e' + (store.data.exams.length + 1), title: b.title, duration: b.duration, start, end, questions };
    store.data.exams.push(exam); store.save();
    await call('notification', 'POST', '/internal/notify', { to: 'students', message: `New exam: ${exam.title}` });
    return summary(exam);
  },
  'GET /exams': () => store.data.exams.map(summary),
  'GET /internal/exams/:id': ({ params }) => store.data.exams.find(e => e.id === params.id) || fail(404, 'Exam not found')
});
