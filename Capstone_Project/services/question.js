const { db, fail, role, serve } = require('../shared/lib');
// Sample bank: 59 MCQs + 1 programming question = the 60-question case study
const seed = Array.from({ length: 59 }, (_, i) => {
  const a = i + 3, b = (i % 9) + 2, add = i % 2, right = add ? a + b : a * b;
  return { id: 'q' + (i + 1), type: 'mcq', topic: add ? 'Addition' : 'Multiplication', marks: 1, negative: 0,
    text: `What is ${a} ${add ? '+' : '×'} ${b}?`, options: [0, 1, 2, 3].map(k => String(right + k - (i % 4))), answer: i % 4 };
});
seed.push({ id: 'q60', type: 'code', topic: 'Programming', marks: 5, text: 'Write a JavaScript function solve(a, b) that returns their sum.',
  tests: [{ args: [1, 2], out: 3 }, { args: [-4, 4], out: 0 }, { args: [10, 15], out: 25 }] });
const store = db('question', { questions: seed });
serve('question', {
  'GET /questions': ({ user }) => (role(user, 'faculty'), store.data.questions),
  'POST /questions': ({ user, body: q }) => {
    role(user, 'faculty');
    const okMcq = q.type === 'mcq' && Array.isArray(q.options) && q.options.length > 1 && q.options[q.answer] !== undefined;
    const okCode = q.type === 'code' && Array.isArray(q.tests) && q.tests.length;
    if (!q.text || !(q.marks > 0) || !(okMcq || okCode)) fail(400, 'Incomplete question');
    const saved = { topic: 'General', negative: 0, ...q, id: 'q' + (store.data.questions.length + 1) };
    store.data.questions.push(saved); store.save();
    return saved;
  },
  'POST /internal/questions': ({ body }) => body.ids.map(id => store.data.questions.find(q => q.id === id) || fail(400, 'Unknown question ' + id))
});
