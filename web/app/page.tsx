"use client";
import { useEffect, useState } from "react";
const API = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:6101") + "/api/v1";
const ERR: Record<string, string> = { lesson_locked: "Yeh lesson abhi locked hai. Pehle pichla lesson complete karein.", attempt_limit: "Attempts khatam ho gaye.",
  lessons_incomplete: "Pehle saare lessons complete karein.", quiz_not_passed: "Certificate ke liye quiz pass karna zaroori hai." };

export default function Home() {
  const [search,setSearch]=useState(""); const [work,setWork]=useState(""); const [submission,setSubmission]=useState<any>(null); const [reviews,setReviews]=useState<any[]>([]); const [overview,setOverview]=useState<any>(null); const [notices,setNotices]=useState<any[]>([]); const [awards,setAwards]=useState<any[]>([]); const [grade,setGrade]=useState("80"); const [feedback,setFeedback]=useState("");
  const [tok, setTok] = useState(""); const [user, setUser] = useState<any>(null); const [msg, setMsg] = useState("");
  const [em, setEm] = useState(""); const [pw, setPw] = useState(""); const [role, setRole] = useState("learner");
  const [courses, setCourses] = useState<any[]>([]); const [mine, setMine] = useState<any[]>([]);
  const [cur, setCur] = useState<any>(null); const [lessons, setLessons] = useState<any[]>([]); const [sel, setSel] = useState(0);
  const [quiz, setQuiz] = useState<any>(null); const [ans, setAns] = useState<Record<number, number>>({}); const [res, setRes] = useState<any>(null); const [cert, setCert] = useState<any>(null);
  const [nc, setNc] = useState({ title: "", description: "" }); const [nl, setNl] = useState({ title: "", content: "" });
  const [nq, setNq] = useState({ text: "", options: "", correctIndex: "0" }); const [myCourses, setMyCourses] = useState<any[]>([]); const [target, setTarget] = useState(""); const [an, setAn] = useState<any>(null);

  const api = async (p: string, o: any = {}) => {
    const r = await fetch(API + p, { ...o, headers: { "content-type": "application/json", ...(tok && { authorization: "Bearer " + tok }), ...o.headers }, body: o.body && JSON.stringify(o.body) });
    return { ok: r.ok, d: await r.json() };
  };
  const say = (d: any) => setMsg(ERR[d.error] || d.error);
  const loadAll = async () => { setCourses((await api("/courses")).d || []); if (tok) { setMine((await api("/my/courses")).d || []);
    if (["instructor", "admin"].includes(user?.role)) setMyCourses((await api("/instructor/courses")).d || []); } };
  useEffect(() => { loadAll().catch(() => setMsg("API se connect nahi ho pa raha. Docker chal raha hai?")); }, [tok]);

  const login = async (kind: string) => { const r = await api(`/auth/${kind}`, { method: "POST", body: { email: em, password: pw, role } });
    if (!r.ok) return say(r.d); setUser(r.d.user); setTok(r.d.token); setMsg(`Welcome, ${r.d.user.email}`); };
  const enroll = async (id: number) => { const r = await api(`/courses/${id}/enroll`, { method: "POST" }); r.ok ? (setMsg("Enrolled!"), loadAll()) : say(r.d); };
  const open = async (c: any) => { const r = await api(`/courses/${c.id}/lessons`); if (!r.ok) return say(r.d);
    setCur(c); setSubmission(null); setWork(""); setLessons(r.d); setSel(0); setQuiz(null); setRes(null); setCert(null); };
  const complete = async (id: number) => { const r = await api(`/lessons/${id}/complete`, { method: "POST" }); if (!r.ok) return say(r.d);
    setLessons((await api(`/courses/${cur.id}/lessons`)).d); loadAll(); };
  const startQuiz = async () => { const r = await api(`/courses/${cur.id}/quiz`); r.ok ? (setQuiz(r.d), setAns({}), setRes(null)) : say(r.d); };
  const submitQuiz = async () => { const r = await api(`/courses/${cur.id}/quiz/attempts`, { method: "POST", body: { answers: ans } }); r.ok ? (setRes(r.d), setQuiz(null)) : say(r.d); };
  const claim = async () => { const r = await api(`/courses/${cur.id}/certificate`, { method: "POST" }); r.ok ? (setCert(r.d), loadAll()) : say(r.d); };
  const mk = async (p: string, body: any, ok: string) => { const r = await api(p, { method: "POST", body }); r.ok ? (setMsg(ok), loadAll()) : say(r.d); };
  const L = lessons[sel]; const allDone = lessons.length > 0 && lessons.every(l => l.done);
  const inp = "rounded-lg border border-indigo-200 px-3 py-2";

  return (<main>
    <nav className="topnav"><a href="#">EduSphere <small>LEARNING STUDIO</small></a><div><a href="#catalog">Explore</a> <a href="#learning">My learning</a> <a href="#studio">Studio</a> {user && <button onClick={()=>{setTok("");setUser(null);setMine([]);setCur(null);setMyCourses([]);setReviews([]);setOverview(null);setNotices([]);setAwards([]);setSubmission(null);setAn(null);setTarget("");setMsg("Signed out");}}>Sign out</button>}</div></nav>
    <header className="bg-ink text-white">
      <div className="mx-auto grid max-w-6xl items-center gap-8 px-5 py-12 md:grid-cols-2">
        <div>
          <h1 className="text-5xl font-black leading-tight">Build your future.<br />One lesson at a time.</h1>
          <p className="mt-4 max-w-md text-indigo-200">Explore courses, master new skills and earn verified certificates through structured learning.</p>
          <div className="mt-6 flex items-center gap-3" aria-hidden>{[0, 1, 2].map(i => <span key={i} className="flex items-center gap-3"><span className="grid h-10 w-10 place-items-center rounded-full bg-sun font-bold text-ink">✓</span><span className="h-1 w-8 bg-indigo-400" /></span>)}<span className="grid h-10 w-10 place-items-center rounded-full border-2 border-indigo-400">🔒</span></div>
        </div>
        <div className="rounded-3xl bg-iris p-6">
          {user ? <p className="text-2xl font-bold">{user.email} <span className="text-sm font-normal">({user.role})</span></p> : <div className="grid gap-2 text-ink">
            <input aria-label="Email" placeholder="Email" value={em} onChange={e => setEm(e.target.value)} className={inp} />
            <input aria-label="Password" type="password" placeholder="Password (8+)" value={pw} onChange={e => setPw(e.target.value)} className={inp} />
            <select aria-label="Role" value={role} onChange={e => setRole(e.target.value)} className={inp}><option value="learner">Learner</option><option value="instructor">Instructor</option></select>
            <div className="flex gap-2"><button onClick={() => login("login")} className="flex-1 rounded-lg bg-ink py-2 font-semibold text-white">Log in</button>
              <button onClick={() => login("register")} className="flex-1 rounded-lg bg-sun py-2 font-semibold">Sign up</button></div></div>}
        </div>
      </div>
    </header>
    {msg && <div role="status" className="mx-auto mt-4 max-w-6xl rounded-xl border border-amber-300 bg-amber-50 px-5 py-3 font-semibold">{msg}</div>}

    <section className="mx-auto max-w-6xl px-5 py-8" id="catalog">
      <div className="metrics">{[["Available courses",courses.length],["My enrollments",mine.length],["Lessons completed",mine.reduce((n,m)=>n+m.done,0)],["Certificates",mine.filter(m=>m.certified).length]].map(([label,value])=><div key={label}><small>{label}</small><strong>{value}</strong></div>)}</div>
      <input className={inp+" my-4 w-full"} placeholder="Search courses" aria-label="Search courses" value={search} onChange={e=>setSearch(e.target.value)}/>
      <h2 className="text-2xl font-black">Courses</h2>
      <div className="mt-4 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{courses.filter(c=>`${c.title} ${c.description}`.toLowerCase().includes(search.toLowerCase())).map(c => <article key={c.id} className="rounded-2xl border border-indigo-100 bg-white p-5">
        <div className="text-4xl">{c.emoji}</div><h3 className="mt-2 text-lg font-bold">{c.title}</h3><p className="text-sm text-slate-600">{c.description}</p>
        <p className="mt-1 text-sm font-semibold text-iris">{c.lessons} lessons</p>
        <button onClick={() => enroll(c.id)} disabled={!tok} className="mt-3 rounded-lg bg-iris px-4 py-2 font-semibold text-white disabled:opacity-40">{tok ? "Enroll" : "Login to enroll"}</button></article>)}</div>
    </section>

    {mine.length > 0 && <section id="learning" className="mx-auto max-w-6xl px-5 pb-8"><h2 className="text-2xl font-black">My learning</h2>
      <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{mine.map(m => <button key={m.id} onClick={() => open(m)} className="rounded-2xl border border-indigo-100 bg-white p-5 text-left">
        <p className="font-bold">{m.emoji} {m.title}</p>
        <div className="mt-3 h-2 rounded-full bg-indigo-100" role="progressbar" aria-valuenow={m.done} aria-valuemax={m.total}><div className="h-2 rounded-full bg-sun" style={{ width: `${m.total ? 100 * m.done / m.total : 0}%` }} /></div>
        <p className="mt-1 text-sm">{m.done}/{m.total} done {m.certified && "· 🎓 Certified"}</p></button>)}</div></section>}

    {cur && <section className="mx-auto grid max-w-6xl gap-5 px-5 pb-10 md:grid-cols-3">
      <nav aria-label="Lessons" className="rounded-2xl bg-white p-4">{lessons.map((l, i) => <button key={l.id} onClick={() => setSel(i)} className={`mb-1 flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left ${i === sel ? "bg-indigo-100 font-bold" : ""}`}>
        <span>{l.done ? "✅" : l.locked ? "🔒" : "▶️"}</span>{l.title}</button>)}
        <button onClick={startQuiz} className="mt-3 w-full rounded-lg bg-ink py-2 font-semibold text-white">Take final quiz</button>
        <button onClick={claim} disabled={!allDone} className="mt-2 w-full rounded-lg bg-sun py-2 font-semibold disabled:opacity-40">Get certificate</button></nav>
      <div className="rounded-2xl bg-white p-6 md:col-span-2">
        {cert ? <div className="rounded-xl border-4 border-double border-sun p-6 text-center"><p className="text-4xl">🎓</p><h2 className="text-2xl font-black">Certificate of Completion</h2>
          <p>{cur.title}</p><p className="mt-2 break-all text-xs">Verification code: {cert.code}</p></div>
        : quiz ? <div><h2 className="text-xl font-black">Final quiz <span className="text-sm font-normal">(pass {quiz.passPct}%, attempts left {quiz.attemptsLeft})</span></h2>
          {quiz.questions.map((q: any) => <fieldset key={q.id} className="mt-4"><legend className="font-semibold">{q.text}</legend>
            {q.options.map((o: string, i: number) => <label key={i} className="mr-4 inline-flex gap-1"><input type="radio" name={`q${q.id}`} onChange={() => setAns({ ...ans, [q.id]: i })} />{o}</label>)}</fieldset>)}
          <button onClick={submitQuiz} className="mt-4 rounded-lg bg-iris px-5 py-2 font-semibold text-white">Submit answers</button></div>
        : res ? <div><h2 className="text-xl font-black">{res.passed ? "Pass ho gaye! 🎉" : "Is baar pass nahi hua"}</h2><p>Score {res.score}% · attempts left {res.attemptsLeft}</p></div>
        : L && (L.locked ? <p>🔒 Yeh lesson locked hai. Pichla lesson complete karein.</p> : <div><h2 className="text-2xl font-black">{L.title}</h2><p className="mt-3 max-w-prose leading-relaxed">{L.content}</p>
          {!L.done && <button onClick={() => complete(L.id)} className="mt-5 rounded-lg bg-iris px-5 py-2 font-semibold text-white">Mark complete</button>}</div>)}
      </div></section>}

    {cur && <section className="mx-auto max-w-6xl px-5 pb-8"><div className="rounded-2xl bg-white p-6"><h2 className="text-2xl font-bold">Assignment workspace · {cur.title}</h2><p>Submit a short summary of what you learned.</p><button className="action" onClick={async()=>{const r=await api(`/courses/${cur.id}/submission`);r.ok?setSubmission(r.d):say(r.d)}}>Check submission / feedback</button>{submission ? <div><p>{submission.body}</p><p>Grade: {submission.grade ?? "Awaiting review"}</p><p>{submission.feedback}</p></div>:<><textarea className={inp+" w-full mt-3"} maxLength={5000} aria-label="Assignment answer" value={work} onChange={e=>setWork(e.target.value)}/><button className="action" onClick={async()=>{const r=await api(`/courses/${cur.id}/submissions`,{method:"POST",body:{body:work}});if(!r.ok)return say(r.d);setSubmission({body:work});setMsg("Assignment submitted");}}>Submit assignment</button></>}</div></section>}
    {user && <section className="mx-auto max-w-6xl px-5 pb-8"><div className="rounded-2xl bg-white p-6"><h2 className="text-xl font-bold">Notifications & achievements</h2><button className="action" onClick={async()=>{const n=await api("/my/notifications"),a=await api("/my/certificates");if(n.ok)setNotices(n.d);if(a.ok)setAwards(a.d);}}>Refresh activity</button>{notices.map((n,i)=><p key={i}>{n.title}: {n.message} · {n.grade}/100</p>)}{awards.map(a=><p key={a.code}>🎓 {a.title} · {a.code}</p>)}</div></section>}
    {user?.role === "admin" && <section className="mx-auto max-w-6xl px-5 pb-8"><h2 className="text-xl font-bold">Admin overview</h2><button className="action" onClick={async()=>{const r=await api("/admin/overview");r.ok?setOverview(r.d):say(r.d)}}>Load report</button>{overview && <div className="metrics">{Object.entries(overview).map(([k,v])=><div key={k}><small>{k.replace(/_/g," ")}</small><strong>{String(v)}</strong></div>)}</div>}</section>}
    {user && ["instructor", "admin"].includes(user.role) && <section id="studio" className="mx-auto max-w-6xl px-5 pb-12"><h2 className="text-2xl font-black">Instructor studio</h2>
      <div className="mt-4 grid gap-4 rounded-2xl bg-white p-5 md:grid-cols-2">
        <div className="grid gap-2"><p className="font-bold">New course</p>
          <input aria-label="Title" placeholder="Title" className={inp} value={nc.title} onChange={e => setNc({ ...nc, title: e.target.value })} />
          <input aria-label="Description" placeholder="Description" className={inp} value={nc.description} onChange={e => setNc({ ...nc, description: e.target.value })} />
          <button onClick={() => mk("/instructor/courses", nc, "Course created")} className="rounded-lg bg-iris py-2 font-semibold text-white">Create course</button></div>
        <div className="grid gap-2"><p className="font-bold">Add content to</p>
          <select aria-label="Course" className={inp} value={target} onChange={e => setTarget(e.target.value)}><option value="">Select your course</option>{myCourses.map(c => <option key={c.id} value={c.id}>{c.title}</option>)}</select>
          <input aria-label="Lesson title" placeholder="Lesson title" className={inp} value={nl.title} onChange={e => setNl({ ...nl, title: e.target.value })} />
          <input aria-label="Lesson content" placeholder="Lesson content" className={inp} value={nl.content} onChange={e => setNl({ ...nl, content: e.target.value })} />
          <button disabled={!target} onClick={() => mk(`/instructor/courses/${target}/lessons`, nl, "Lesson added")} className="rounded-lg bg-iris py-2 font-semibold text-white disabled:opacity-40">Add lesson</button>
          <input aria-label="Question" placeholder="Question" className={inp} value={nq.text} onChange={e => setNq({ ...nq, text: e.target.value })} />
          <input aria-label="Options" placeholder="Options: a|b|c|d" className={inp} value={nq.options} onChange={e => setNq({ ...nq, options: e.target.value })} />
          <input aria-label="Correct index" placeholder="Correct option number (0 se shuru)" className={inp} value={nq.correctIndex} onChange={e => setNq({ ...nq, correctIndex: e.target.value })} />
          <button disabled={!target} onClick={() => mk(`/instructor/courses/${target}/questions`, { text: nq.text, options: nq.options.split("|"), correctIndex: +nq.correctIndex }, "Question added")} className="rounded-lg bg-ink py-2 font-semibold text-white disabled:opacity-40">Add quiz question</button>
          <button disabled={!target} onClick={async () => setAn((await api(`/instructor/courses/${target}/analytics`)).d)} className="rounded-lg bg-sun py-2 font-semibold disabled:opacity-40">Show analytics</button>
          <button className="action" disabled={!target} onClick={async()=>{const r=await api(`/instructor/courses/${target}/submissions`);r.ok?setReviews(r.d):say(r.d)}}>Review assignments</button>{reviews.map(r=><div key={r.id} className="rounded-xl border p-3"><p>{r.body}</p><p>Current grade: {r.grade ?? "Pending"}</p><input aria-label="Grade" type="number" min="0" max="100" className={inp} value={grade} onChange={e=>setGrade(e.target.value)}/><input aria-label="Feedback" className={inp} value={feedback} onChange={e=>setFeedback(e.target.value)}/><button className="action" onClick={async()=>{const x=await api(`/submissions/${r.id}/grade`,{method:"PATCH",body:{grade:Number(grade),feedback}});if(x.ok){setReviews(old=>old.map(y=>y.id===r.id?x.d:y));setMsg("Grade saved")}else say(x.d)}}>Save grade</button></div>)}
          {an && <pre className="overflow-x-auto rounded-lg bg-indigo-50 p-3 text-xs">{JSON.stringify(an, null, 2)}</pre>}</div></div></section>}
  </main>);
}
