const { db, serve, call } = require('../shared/lib');
const store = db('result', { results: [] });
serve('result', {
  'POST /internal/results': async ({ body: r }) => {
    if (store.data.results.some(x => x.examId === r.examId && x.student.id === r.student.id)) return { ok: true };
    r.score = r.items.reduce((s, i) => s + (i.score || 0), 0);
    r.max = r.items.reduce((s, i) => s + i.max, 0);
    r.pending = r.items.some(i => i.score === null);
    store.data.results.push(r); store.save();
    await call('notification', 'POST', '/internal/notify', { to: r.student.id, message: `Result ready: ${r.title}` });
    return { ok: true };
  },
  // Students see their own results and topic accuracy; faculty see all, plus exam statistics
  'GET /results': ({ user }) => {
    const list = store.data.results.filter(r => user?.role === 'faculty' || r.student.id === user?.id);
    const topics = {}, exams = {};
    for (const r of list) {
      (exams[r.title + ' (' + r.examId + ')'] ||= []).push(100 * r.score / r.max);
      for (const i of r.items) if (i.score !== null) {
        const t = (topics[i.topic] ||= { got: 0, max: 0 }); t.got += i.score; t.max += i.max;
      }
    }
    return {
      results: list.map(r => ({ exam: r.title, student: r.student.name, score: +r.score.toFixed(2), max: r.max, pending: r.pending })),
      topics: Object.entries(topics).map(([topic, t]) => ({ topic, accuracy: Math.round(100 * t.got / t.max) })),
      stats: Object.entries(exams).map(([exam, p]) => ({ exam, attempts: p.length, average: Math.round(p.reduce((a, b) => a + b) / p.length),
        highest: Math.round(Math.max(...p)), lowest: Math.round(Math.min(...p)), passRate: Math.round(100 * p.filter(x => x >= 40).length / p.length) }))
    };
  }
});
