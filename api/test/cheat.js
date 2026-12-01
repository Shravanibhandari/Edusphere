// npm run test:cheat (API must be up, fresh DB). Tries to cheat the capstone rules; every attempt must be refused.
const B = process.env.API || 'http://localhost:6101/api/v1';
const j = (p, o = {}) => fetch(B + p, { ...o, headers: { 'content-type': 'application/json', ...o.headers }, body: o.body && JSON.stringify(o.body) }).then(async r => ({ s: r.status, b: await r.json() }));
const tok = (await j('/auth/register', { method: 'POST', body: { email: `l${Date.now()}@t.test`, password: 'password123' } })).b.token;
const h = { authorization: 'Bearer ' + tok }, post = (p, body) => j(p, { method: 'POST', headers: h, body });
let fails = 0; const check = (name, got, want) => { const ok = got === want; if (!ok) fails++; console.log(ok ? 'PASS' : 'FAIL', name, got); };
check('lessons before enrolling -> 403', (await j('/courses/1/lessons', { headers: h })).s, 403);
await post('/courses/1/enroll');
const ls = (await j('/courses/1/lessons', { headers: h })).b;
check('locked lesson has no content', ls[2].content, null);
check('skip ahead to lesson 3 -> 403', (await post(`/lessons/${ls[2].id}/complete`)).s, 403);
check('quiz before lessons -> 403', (await post('/courses/1/quiz/attempts', { answers: {} })).s, 403);
check('certificate before finishing -> 403', (await post('/courses/1/certificate')).s, 403);
for (const l of ls) await post(`/lessons/${l.id}/complete`);
check('wrong attempt 1 -> 201', (await post('/courses/1/quiz/attempts', { answers: {} })).s, 201);
check('wrong attempt 2 -> 201', (await post('/courses/1/quiz/attempts', { answers: {} })).s, 201);
check('attempt 3 over limit -> 403', (await post('/courses/1/quiz/attempts', { answers: {} })).s, 403);
check('certificate without passing -> 403', (await post('/courses/1/certificate')).s, 403);
console.log(fails ? `${fails} FAILED` : 'ALL PASS'); process.exit(fails ? 1 : 0);
