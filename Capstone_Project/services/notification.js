const { db, serve } = require('../shared/lib');
const store = db('notification', { list: [] });
serve('notification', {
  'POST /internal/notify': ({ body }) => { store.data.list.push({ ...body, at: Date.now() }); store.save(); return { ok: true }; },
  'GET /notifications': ({ user }) => store.data.list.filter(n => n.to === user?.id || (n.to === 'students' && user?.role === 'student')).slice(-5).reverse()
});
