import express from 'express'; import cors from 'cors'; import pg from 'pg';
import bcrypt from 'bcryptjs'; import jwt from 'jsonwebtoken'; import crypto from 'crypto';
import rateLimit from 'express-rate-limit';
const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
const SECRET = process.env.JWT_SECRET, V = '/api/v1', MAX_ATTEMPTS = 2, PASS_PCT = 70;
const app = express(); app.use(cors({origin: process.env.WEB_ORIGIN || 'http://localhost:6100'})); app.use(express.json());
app.use((req, res, next) => { req.id = crypto.randomUUID(); res.setHeader('x-request-id', req.id);
  console.log(JSON.stringify({ rid: req.id, method: req.method, path: req.url })); next(); });
const wrap = f => (q, s, n) => f(q, s, n).catch(n);
const auth = roles => (q, s, n) => { try {
  q.user = jwt.verify((q.headers.authorization || '').slice(7), SECRET);
  if (roles && !roles.includes(q.user.role)) return s.status(403).json({ error: 'forbidden' }); n();
} catch { s.status(401).json({ error: 'unauthorized' }); } };
const sign = u => jwt.sign({ id: u.id, role: u.role, email: u.email }, SECRET, { expiresIn: '2h' });
const rows = async (sql, p = []) => (await pool.query(sql, p)).rows;
const enrolled = async (uid, cid) => (await rows('SELECT 1 FROM enrollments WHERE user_id=$1 AND course_id=$2', [uid, cid])).length > 0;
const owns = async (u, cid) => (await rows('SELECT 1 FROM courses WHERE id=$1 AND (instructor_id=$2 OR $3)', [cid, u.id, u.role === 'admin'])).length > 0;
const lessonsFor = async (uid, cid) => {   // SERVER decides what is locked
  const ls = await rows('SELECT id,position,title,content FROM lessons WHERE course_id=$1 ORDER BY position', [cid]);
  const done = new Set((await rows('SELECT lesson_id FROM progress WHERE user_id=$1', [uid])).map(r => r.lesson_id));
  return ls.map((l, i) => { const unlocked = i === 0 || done.has(ls[i - 1].id);
    return { id: l.id, position: l.position, title: l.title, done: done.has(l.id), locked: !unlocked, content: unlocked ? l.content : null }; });
};
app.get('/health', wrap(async (_q, s) => { await pool.query('SELECT 1'); s.json({ ok: true }); }));

// ---- Auth ----
const limiter = rateLimit({ windowMs: 60000, limit: 30 });
app.post(`${V}/auth/register`, limiter, wrap(async (q, s) => {
  const { email, password, role } = q.body;
  if (!/^\S+@\S+\.\S+$/.test(email || '') || (password || '').length < 8) return s.status(400).json({ error: 'Valid email and 8+ char password required' });
  const demo = process.env.DEMO_ROLE_SIGNUP === 'true';
  const r = demo && email === process.env.ADMIN_EMAIL ? 'admin' : demo && role === 'instructor' ? 'instructor' : 'learner';
  try { const u = (await rows('INSERT INTO users(email,password_hash,role) VALUES($1,$2,$3) RETURNING id,email,role', [email, await bcrypt.hash(password, 10), r]))[0];
    s.status(201).json({ token: sign(u), user: u });
  } catch (e) { if (e.code === '23505') return s.status(409).json({ error: 'Email already registered' }); throw e; }
}));
app.post(`${V}/auth/login`, limiter, wrap(async (q, s) => {
  const u = (await rows('SELECT * FROM users WHERE email=$1', [q.body.email]))[0];
  if (!u || !(await bcrypt.compare(q.body.password || '', u.password_hash))) return s.status(401).json({ error: 'Wrong email or password' });
  s.json({ token: sign(u), user: { id: u.id, email: u.email, role: u.role } });
}));

// ---- Catalog + authoring (course ownership enforced) ----
app.get(`${V}/courses`, wrap(async (_q, s) => s.json(await rows(
  'SELECT c.id,c.title,c.description,c.emoji,(SELECT count(*)::int FROM lessons l WHERE l.course_id=c.id) AS lessons FROM courses c ORDER BY id'))));
app.post(`${V}/instructor/courses`, auth(['instructor', 'admin']), wrap(async (q, s) => {
  const { title, description, emoji } = q.body; if (!title || !description) return s.status(400).json({ error: 'title and description required' });
  s.status(201).json((await rows('INSERT INTO courses(instructor_id,title,description,emoji) VALUES($1,$2,$3,$4) RETURNING *', [q.user.id, title, description, emoji || '📘']))[0]);
}));
app.get(`${V}/instructor/courses`, auth(['instructor', 'admin']), wrap(async (q, s) =>
  s.json(await rows('SELECT * FROM courses WHERE instructor_id=$1 OR $2 ORDER BY id', [q.user.id,q.user.role === 'admin']))));
app.post(`${V}/instructor/courses/:id/lessons`, auth(['instructor', 'admin']), wrap(async (q, s) => {
  if (!(await owns(q.user, q.params.id))) return s.status(403).json({ error: 'Not your course' });
  if (!q.body.title || !q.body.content) return s.status(400).json({ error: 'title and content required' });
  s.status(201).json((await rows('INSERT INTO lessons(course_id,position,title,content) VALUES($1,(SELECT coalesce(max(position),0)+1 FROM lessons WHERE course_id=$1),$2,$3) RETURNING id,position,title',
    [q.params.id, q.body.title, q.body.content]))[0]);
}));
app.post(`${V}/instructor/courses/:id/questions`, auth(['instructor', 'admin']), wrap(async (q, s) => {
  if (!(await owns(q.user, q.params.id))) return s.status(403).json({ error: 'Not your course' });
  const { text, options, correctIndex } = q.body;
  if (!text || !Array.isArray(options) || options.length < 2 || !Number.isInteger(correctIndex) || correctIndex < 0 || correctIndex >= options.length) return s.status(400).json({ error: 'text, 2+ options and valid correctIndex required' });
  s.status(201).json((await rows('INSERT INTO questions(course_id,text,options,correct_index) VALUES($1,$2,$3,$4) RETURNING id', [q.params.id, text, JSON.stringify(options), correctIndex]))[0]);
}));

// ---- Enrollment, lessons, progress ----
app.post(`${V}/courses/:id/enroll`, auth(), wrap(async (q, s) => {
  if (!(await rows('SELECT 1 FROM courses WHERE id=$1', [q.params.id])).length) return s.status(404).json({ error: 'Course not found' });
  await pool.query('INSERT INTO enrollments(user_id,course_id) VALUES($1,$2) ON CONFLICT DO NOTHING', [q.user.id, q.params.id]); s.status(201).json({ enrolled: true });
}));
app.get(`${V}/my/courses`, auth(), wrap(async (q, s) => s.json(await rows(
  `SELECT c.id,c.title,c.emoji,(SELECT count(*)::int FROM lessons l WHERE l.course_id=c.id) AS total,
   (SELECT count(*)::int FROM progress p JOIN lessons l ON l.id=p.lesson_id WHERE p.user_id=$1 AND l.course_id=c.id) AS done,
   EXISTS(SELECT 1 FROM certificates x WHERE x.user_id=$1 AND x.course_id=c.id) AS certified
   FROM enrollments e JOIN courses c ON c.id=e.course_id WHERE e.user_id=$1 ORDER BY c.id`, [q.user.id]))));
app.get(`${V}/courses/:id/lessons`, auth(), wrap(async (q, s) => {
  if (!(await enrolled(q.user.id, q.params.id))) return s.status(403).json({ error: 'Enroll first' });
  s.json(await lessonsFor(q.user.id, q.params.id));
}));
app.post(`${V}/lessons/:id/complete`, auth(), wrap(async (q, s) => {
  const l = (await rows('SELECT id,course_id FROM lessons WHERE id=$1', [q.params.id]))[0];
  if (!l) return s.status(404).json({ error: 'Lesson not found' });
  if (!(await enrolled(q.user.id, l.course_id))) return s.status(403).json({ error: 'Enroll first' });
  const target = (await lessonsFor(q.user.id, l.course_id)).find(x => x.id === l.id);
  if (target.locked) return s.status(403).json({ error: 'lesson_locked' });
  await pool.query('INSERT INTO progress(user_id,lesson_id) VALUES($1,$2) ON CONFLICT DO NOTHING', [q.user.id, l.id]); s.json({ done: true });
}));

// ---- Quiz: answers never leave the server; attempts capped under a row lock ----
app.get(`${V}/courses/:id/quiz`, auth(), wrap(async (q, s) => {
  if (!(await enrolled(q.user.id, q.params.id))) return s.status(403).json({ error: 'Enroll first' });
  const qs = await rows('SELECT id,text,options FROM questions WHERE course_id=$1 ORDER BY id', [q.params.id]);
  const used = (await rows('SELECT count(*)::int n FROM attempts WHERE user_id=$1 AND course_id=$2', [q.user.id, q.params.id]))[0].n;
  s.json({ questions: qs, attemptsLeft: Math.max(0, MAX_ATTEMPTS - used), passPct: PASS_PCT });
}));
app.post(`${V}/courses/:id/quiz/attempts`, auth(), wrap(async (q, s) => {
  const cid = +q.params.id, ans = q.body.answers;
  if (!ans || typeof ans !== 'object') return s.status(400).json({ error: 'answers required' });
  const c = await pool.connect();
  try {
    await c.query('BEGIN');
    const e = await c.query('SELECT 1 FROM enrollments WHERE user_id=$1 AND course_id=$2 FOR UPDATE', [q.user.id, cid]);   // serialises parallel attempts
    if (!e.rowCount) { await c.query('ROLLBACK'); return s.status(403).json({ error: 'Enroll first' }); }
    const ls = await lessonsFor(q.user.id, cid);
    if (ls.some(l => !l.done)) { await c.query('ROLLBACK'); return s.status(403).json({ error: 'lessons_incomplete' }); }
    const used = (await c.query('SELECT count(*)::int n FROM attempts WHERE user_id=$1 AND course_id=$2', [q.user.id, cid])).rows[0].n;
    if (used >= MAX_ATTEMPTS) { await c.query('ROLLBACK'); return s.status(403).json({ error: 'attempt_limit' }); }
    const qs = (await c.query('SELECT id,correct_index FROM questions WHERE course_id=$1', [cid])).rows;
    if (!qs.length) { await c.query('ROLLBACK'); return s.status(409).json({ error: 'No quiz for this course' }); }
    const score = Math.round(100 * qs.filter(x => ans[x.id] === x.correct_index).length / qs.length), passed = score >= PASS_PCT;
    await c.query('INSERT INTO attempts(user_id,course_id,score_pct,passed) VALUES($1,$2,$3,$4)', [q.user.id, cid, score, passed]);
    await c.query('COMMIT'); s.status(201).json({ score, passed, attemptsLeft: MAX_ATTEMPTS - used - 1 });
  } catch (e) { await c.query('ROLLBACK'); throw e; } finally { c.release(); }
}));

// ---- Assignments + grading (only the course owner can grade) ----
app.post(`${V}/courses/:id/submissions`, auth(), wrap(async (q, s) => {
  if (!(await enrolled(q.user.id, q.params.id))) return s.status(403).json({ error: 'Enroll first' });
  if (typeof q.body.body !== 'string' || !q.body.body.trim() || q.body.body.length > 5000) return s.status(400).json({ error: 'body required (max 5000 chars)' });
  const r = await pool.query('INSERT INTO submissions(user_id,course_id,body) VALUES($1,$2,$3) ON CONFLICT DO NOTHING RETURNING id', [q.user.id, q.params.id, q.body.body]);
  r.rowCount ? s.status(201).json(r.rows[0]) : s.status(409).json({ error: 'Already submitted' });
}));
app.get(`${V}/instructor/courses/:id/submissions`, auth(['instructor', 'admin']), wrap(async (q, s) => {
  if (!(await owns(q.user, q.params.id))) return s.status(403).json({ error: 'Not your course' });
  s.json(await rows('SELECT id,user_id,body,grade,feedback FROM submissions WHERE course_id=$1', [q.params.id]));
}));
app.patch(`${V}/submissions/:id/grade`, auth(['instructor', 'admin']), wrap(async (q, s) => {
  const sub = (await rows('SELECT course_id FROM submissions WHERE id=$1', [q.params.id]))[0];
  if (!sub || !(await owns(q.user, sub.course_id))) return s.status(403).json({ error: 'Not allowed' });
  const g = q.body.grade; if (!Number.isInteger(g) || g < 0 || g > 100) return s.status(400).json({ error: 'grade must be 0-100' });
  s.json((await rows('UPDATE submissions SET grade=$1,feedback=$2 WHERE id=$3 RETURNING *', [g, q.body.feedback || null, q.params.id]))[0]);
}));

app.get(`${V}/courses/:id/submission`, auth(), wrap(async (q,s) => {
  if (!(await enrolled(q.user.id,q.params.id))) return s.status(403).json({error:'Enroll first'});
  s.json((await rows('SELECT id,body,grade,feedback FROM submissions WHERE user_id=$1 AND course_id=$2',[q.user.id,q.params.id]))[0] || null);
}));
app.get(`${V}/admin/overview`, auth(['admin']), wrap(async (_q,s) => {
  s.json((await rows(`SELECT (SELECT count(*)::int FROM users) users,(SELECT count(*)::int FROM courses) courses,(SELECT count(*)::int FROM enrollments) enrollments,(SELECT count(*)::int FROM certificates) certificates,(SELECT count(*)::int FROM submissions WHERE grade IS NULL) pending_grades`))[0]);
}));
app.get(`${V}/my/notifications`, auth(), wrap(async (q,s) => {
  s.json(await rows(`SELECT c.title, 'Assignment graded' AS message, s.grade FROM submissions s JOIN courses c ON c.id=s.course_id WHERE s.user_id=$1 AND s.grade IS NOT NULL ORDER BY s.id DESC`,[q.user.id]));
}));
app.get(`${V}/my/certificates`, auth(), wrap(async (q,s) => {
  s.json(await rows('SELECT c.title,x.code,x.issued_at FROM certificates x JOIN courses c ON c.id=x.course_id WHERE x.user_id=$1 ORDER BY x.issued_at DESC',[q.user.id]));
}));
// ---- Certificates: issued only if the server can prove eligibility ----
app.post(`${V}/courses/:id/certificate`, auth(), wrap(async (q, s) => {
  const cid = +q.params.id;
  if (!(await enrolled(q.user.id, cid))) return s.status(403).json({ error: 'Enroll first' });
  if ((await lessonsFor(q.user.id, cid)).some(l => !l.done)) return s.status(403).json({ error: 'lessons_incomplete' });
  if (!(await rows('SELECT 1 FROM attempts WHERE user_id=$1 AND course_id=$2 AND passed', [q.user.id, cid])).length) return s.status(403).json({ error: 'quiz_not_passed' });
  await pool.query('INSERT INTO certificates(user_id,course_id) VALUES($1,$2) ON CONFLICT DO NOTHING', [q.user.id, cid]);
  s.status(201).json((await rows('SELECT code,issued_at FROM certificates WHERE user_id=$1 AND course_id=$2', [q.user.id, cid]))[0]);
}));
app.get(`${V}/certificates/verify/:code`, wrap(async (q, s) => {
  if (!/^[0-9a-f-]{36}$/.test(q.params.code)) return s.status(400).json({ error: 'bad code' });
  const r = (await rows('SELECT u.email,c.title,x.issued_at FROM certificates x JOIN users u ON u.id=x.user_id JOIN courses c ON c.id=x.course_id WHERE x.code=$1', [q.params.code]))[0];
  r ? s.json({ valid: true, ...r }) : s.status(404).json({ valid: false });
}));

// ---- Analytics via FastAPI (timeout + fallback) ----
app.get(`${V}/instructor/courses/:id/analytics`, auth(['instructor', 'admin']), wrap(async (q, s) => {
  if (!(await owns(q.user, q.params.id))) return s.status(403).json({ error: 'Not your course' });
  const total = (await rows('SELECT count(*)::int n FROM lessons WHERE course_id=$1', [q.params.id]))[0].n;
  const learners = await rows(`SELECT u.email,
    (SELECT count(*)::int FROM progress p JOIN lessons l ON l.id=p.lesson_id WHERE p.user_id=e.user_id AND l.course_id=e.course_id) AS completed,
    (SELECT max(score_pct) FROM attempts a WHERE a.user_id=e.user_id AND a.course_id=e.course_id) AS best_score,
    floor(extract(epoch FROM now()-e.enrolled_at)/86400)::int AS days_enrolled
    FROM enrollments e JOIN users u ON u.id=e.user_id WHERE e.course_id=$1`, [q.params.id]);
  try {
    const r = await fetch(`${process.env.AI_URL}/analytics`, { method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ total_lessons: total, learners }), signal: AbortSignal.timeout(2000) });
    s.json(await r.json());
  } catch { s.json({ degraded: true, learners: learners.length, note: 'Analytics service unavailable' }); }
}));

app.use((err, req, res, _n) => { console.error(JSON.stringify({ rid: req.id, err: err.message })); res.status(500).json({ error: 'Internal error', requestId: req.id }); });
const server = app.listen(process.env.PORT || 6101, () => console.log('API up'));
process.on('SIGTERM', () => server.close(() => pool.end()));
