import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, Navigate } from "react-router-dom";
import { onAuthStateChanged } from "firebase/auth";
import {
  collection, doc, getCountFromServer, getDoc, getDocs, limit, onSnapshot,
  orderBy, query, Timestamp, where
} from "firebase/firestore";
import { ArrowLeft, Download, RefreshCw } from "lucide-react";
import { auth, db } from "./firebase";
import "./analytics.css";

const MAX_EVENTS = 5000; // per collection, per load: keeps Firestore read costs bounded
const PERIODS = [["1", "Today"], ["yesterday", "Yesterday"], ["7", "Last 7 days"], ["30", "Last 30 days"], ["90", "Last 90 days"], ["365", "Last 1 year"]];
const PAGE = 10;

const fmt = n => Number(n || 0).toLocaleString("en-IN");
const startOfDay = (daysAgo = 0) => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - daysAgo); return d; };
const range = period => period === "yesterday"
  ? [startOfDay(1), startOfDay(0)]
  : [startOfDay(Number(period) - 1), null];
const between = (name, from, to) => query(collection(db, name),
  where("ts", ">=", Timestamp.fromDate(from)),
  ...(to ? [where("ts", "<", Timestamp.fromDate(to))] : []),
  orderBy("ts", "desc"));
const rows = snap => snap.docs.map(d => { const x = d.data(); return { id: d.id, ...x, at: x.ts?.toDate?.() || new Date() }; });
const count = async (from, to) => (await getCountFromServer(between("jobViews", from, to))).data().count;
const when = d => d.toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", second: "2-digit" });
const tally = (list, key) => Object.entries(list.reduce((m, e) => { const k = key(e); m[k] = (m[k] || 0) + 1; return m; }, {}))
  .sort((a, b) => b[1] - a[1]);
const csvCell = v => {
  let s = String(v ?? "");
  if (/^[=+\-@]/.test(s)) s = `'${s}`; // stops spreadsheet formula injection
  return `"${s.replace(/"/g, '""')}"`;
};

function buckets(views, period) {
  const hourly = period === "1" || period === "yesterday";
  const weekly = period === "365";
  const [from, to] = range(period);
  const out = [];
  const cursor = new Date(from);
  const end = to || new Date();
  while (cursor < end && out.length < 400) {
    const start = new Date(cursor);
    if (hourly) cursor.setHours(cursor.getHours() + 1);
    else cursor.setDate(cursor.getDate() + (weekly ? 7 : 1));
    out.push({
      label: hourly ? `${String(start.getHours()).padStart(2, "0")}:00` : start.toLocaleDateString("en-IN", { day: "numeric", month: "short" }),
      value: views.filter(v => v.at >= start && v.at < cursor).length
    });
  }
  return out;
}

function BarChart({ data }) {
  const max = Math.max(1, ...data.map(d => d.value));
  const step = Math.max(1, Math.ceil(data.length / 12));
  return <div className="an-scroll"><div className="an-chart" style={{ minWidth: Math.min(data.length * 14, 900) }}>
    {data.map((d, i) => <div className="an-col" key={i} title={`${d.label}: ${d.value} views`}>
      <div className="an-bar-area"><i style={{ height: `${(d.value / max) * 100}%` }} /></div>
      <small>{i % step === 0 ? d.label : ""}</small>
    </div>)}
  </div><p className="an-note">Peak: {fmt(Math.max(0, ...data.map(d => d.value)))} views</p></div>;
}

function Breakdown({ title, items }) {
  const total = items.reduce((n, [, v]) => n + v, 0) || 1;
  return <section className="an-card"><h2>{title}</h2>
    {items.length === 0 && <p className="an-note">No data yet.</p>}
    {items.slice(0, 8).map(([name, value]) => <div className="an-split" key={name}>
      <span>{name}</span><b>{fmt(value)} · {Math.round(value / total * 100)}%</b>
      <i style={{ width: `${value / total * 100}%` }} />
    </div>)}
  </section>;
}

export default function Analytics({ Shell, dark, toggleTheme }) {
  const [access, setAccess] = useState("checking");
  const [jobs, setJobs] = useState([]);
  const [recent, setRecent] = useState([]);
  const [period, setPeriod] = useState("7");
  const [category, setCategory] = useState("all");
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState("views");
  const [page, setPage] = useState(1);
  const [now, setNow] = useState(Date.now());
  const [reload, setReload] = useState(0);

  useEffect(() => onAuthStateChanged(auth, async user => {
    if (!user) return setAccess("denied");
    try {
      const snap = await getDoc(doc(db, "admins", user.uid));
      setAccess(snap.data()?.role === "admin" ? "ok" : "denied");
    } catch { setAccess("denied"); }
  }), []);

  useEffect(() => {
    if (access !== "ok") return;
    const fail = e => setError(e.code === "permission-denied" ? "Permission denied. Publish the updated firestore.rules in Firebase Console." : e.message);
    const stopJobs = onSnapshot(collection(db, "jobs"), s => setJobs(s.docs.map(d => ({ id: d.id, ...d.data() }))), fail);
    const stopRecent = onSnapshot(query(collection(db, "jobViews"), orderBy("ts", "desc"), limit(100)), s => setRecent(rows(s)), fail);
    const timer = setInterval(() => setNow(Date.now()), 15000);
    return () => { stopJobs(); stopRecent(); clearInterval(timer); };
  }, [access]);

  const load = useCallback(async (selected, isCurrent) => {
    setLoading(true); setError("");
    try {
      const [from, to] = range(selected);
      const [views, applies, today, yesterday, week, month] = await Promise.all([
        getDocs(query(between("jobViews", from, to), limit(MAX_EVENTS))),
        getDocs(query(between("jobApplies", from, to), limit(MAX_EVENTS))),
        count(startOfDay(0)), count(startOfDay(1), startOfDay(0)), count(startOfDay(6)), count(startOfDay(29))
      ]);
      if (isCurrent()) setData({ period: selected, views: rows(views), applies: rows(applies), today, yesterday, week, month });
    } catch (e) {
      if (isCurrent()) setError(e.code === "permission-denied" ? "Permission denied. Publish the updated firestore.rules in Firebase Console." : e.message);
    } finally { if (isCurrent()) setLoading(false); }
  }, []);

  useEffect(() => {
    if (access !== "ok") return;
    let current = true;
    load(period, () => current);
    return () => { current = false; };
  }, [access, period, reload, load]);

  useEffect(() => setPage(1), [search, sort, period, category]);

  const byId = useMemo(() => new Map(jobs.map(j => [j.id, j])), [jobs]);
  const title = id => byId.get(id)?.title || "Deleted job";

  const view = useMemo(() => {
    const match = id => category === "all" || byId.get(id)?.category === category;
    const views = (data?.views || []).filter(e => match(e.jobId));
    const applies = (data?.applies || []).filter(e => match(e.jobId));
    const viewCount = Object.fromEntries(tally(views, e => e.jobId));
    const applyCount = Object.fromEntries(tally(applies, e => e.jobId));
    const table = jobs.filter(j => match(j.id)).map(j => ({ ...j, v: viewCount[j.id] || 0, a: applyCount[j.id] || 0 }));
    return { views, applies, table };
  }, [data, jobs, byId, category]);

  if (access === "checking") return <Shell dark={dark} toggleTheme={toggleTheme}><div className="loading">Checking administrator access…</div></Shell>;
  if (access === "denied") return <Navigate to="/login-admin" replace />;

  const live = recent.filter(e => now - e.at.getTime() < 5 * 60000).length;
  const allViews = jobs.reduce((n, j) => n + (j.views || 0), 0);
  const allApplies = jobs.reduce((n, j) => n + (j.applyClicks || 0), 0);
  const categoriesList = [...new Set(jobs.map(j => j.category).filter(Boolean))].sort();
  const top = [...view.table].sort((a, b) => b.v - a.v)[0];
  const q = search.trim().toLowerCase();
  const filtered = view.table
    .filter(j => !q || [j.title, j.company, j.id].join(" ").toLowerCase().includes(q))
    .sort((a, b) => sort === "title" ? String(a.title).localeCompare(String(b.title))
      : sort === "newest" ? (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0)
      : sort === "applies" ? b.a - a.a
      : sort === "lowest" ? a.v - b.v : b.v - a.v);
  const pages = Math.max(1, Math.ceil(filtered.length / PAGE));
  const current = Math.min(page, pages);
  const truncated = data && (data.views.length === MAX_EVENTS || data.applies.length === MAX_EVENTS);
  const rate = view.views.length ? `${(view.applies.length / view.views.length * 100).toFixed(1)}%` : "—";

  const exportCsv = () => {
    const head = ["Title", "Company", "Category", "Status", "Views (period)", "Apply clicks (period)", "Views (all time)", "Apply clicks (all time)"];
    const body = filtered.map(j => [j.title, j.company, j.category, j.status, j.v, j.a, j.views || 0, j.applyClicks || 0]);
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob(["\ufeff" + [head, ...body].map(r => r.map(csvCell).join(",")).join("\n")], { type: "text/csv;charset=utf-8" }));
    a.download = `job-analytics-${data?.period}-${new Date().toLocaleDateString("en-CA")}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const cards = [
    ["Published jobs", jobs.filter(j => j.status === "published").length],
    ["Draft jobs", jobs.filter(j => j.status === "draft").length],
    ["Scheduled jobs", jobs.filter(j => j.status === "scheduled").length],
    ["All-time views", allViews], ["All-time apply clicks", allApplies],
    ["Live views (5 min)", live >= 100 ? "100+" : live],
    ["Views today", data?.today], ["Views yesterday", data?.yesterday],
    ["Views, last 7 days", data?.week], ["Views, last 30 days", data?.month]
  ];

  return <Shell dark={dark} toggleTheme={toggleTheme}><main className="dashboard-page an">
    <div className="dashboard-top"><div><div className="eyebrow blue-eyebrow">PROJECTDUNIYA CONTROL ROOM</div><h1>My <em>analytics.</em></h1></div>
      <Link className="secondary-btn" to="/dashboard"><ArrowLeft size={15} /> Manage jobs</Link></div>
    {error && <div className="form-error dashboard-alert">{error}</div>}

    <div className="an-card an-filters">
      <label>Category<select value={category} onChange={e => setCategory(e.target.value)}><option value="all">All categories</option>{categoriesList.map(c => <option key={c}>{c}</option>)}</select></label>
      <label>Period<select value={period} onChange={e => setPeriod(e.target.value)}>{PERIODS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
      <button className="secondary-btn" onClick={() => setReload(n => n + 1)} disabled={loading}><RefreshCw size={15} /> {loading ? "Loading…" : "Refresh"}</button>
      <button className="secondary-btn" onClick={exportCsv} disabled={!data || loading}><Download size={15} /> Export CSV</button>
    </div>
    {truncated && <p className="an-note">Only the newest {fmt(MAX_EVENTS)} events are included in the charts and table. Choose a shorter period for exact figures.</p>}

    <div className="an-grid">{cards.map(([label, value]) => <div className="an-card an-kpi" key={label}><b>{value === undefined ? "…" : typeof value === "number" ? fmt(value) : value}</b><span>{label}</span></div>)}</div>

    <div className="an-grid an-period">
      <div className="an-card an-kpi"><b>{fmt(view.views.length)}</b><span>Views in selection</span></div>
      <div className="an-card an-kpi"><b>{fmt(view.applies.length)}</b><span>Apply clicks in selection</span></div>
      <div className="an-card an-kpi"><b>{rate}</b><span>Apply rate</span></div>
    </div>

    <section className="an-card"><h2>Top performing job</h2>{top?.v ? <p><b>{top.title}</b><br />{top.company} · {fmt(top.v)} views · {fmt(top.a)} apply clicks</p> : <p className="an-note">No views in this selection yet.</p>}</section>

    <section className="an-card"><h2>Traffic trend</h2>{data ? <BarChart data={buckets(view.views, data.period)} /> : <p className="an-note">Loading…</p>}</section>

    <section className="an-card"><h2>All jobs</h2>
      <div className="an-filters">
        <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search title, company or job ID…" />
        <select value={sort} onChange={e => setSort(e.target.value)} aria-label="Sort jobs"><option value="views">Views: highest</option><option value="lowest">Views: lowest</option><option value="applies">Most apply clicks</option><option value="newest">Newest</option><option value="title">Title A–Z</option></select>
      </div>
      <div className="an-scroll"><table><thead><tr><th>Title</th><th>Status</th><th>Views</th><th>Applies</th><th>All-time views</th></tr></thead>
        <tbody>{filtered.slice((current - 1) * PAGE, current * PAGE).map(j => <tr key={j.id}><td>{j.title}<small>{j.company}</small></td><td>{j.status}</td><td>{fmt(j.v)}</td><td>{fmt(j.a)}</td><td>{fmt(j.views)}</td></tr>)}</tbody></table></div>
      <div className="an-pager"><button className="secondary-btn" disabled={current === 1} onClick={() => setPage(current - 1)}>Previous</button><span>{fmt(filtered.length)} jobs · page {current} of {pages}</span><button className="secondary-btn" disabled={current === pages} onClick={() => setPage(current + 1)}>Next</button></div>
    </section>

    <div className="an-three">
      <Breakdown title="Countries" items={tally(view.views, e => e.country || "Unknown")} />
      <Breakdown title="Devices" items={tally(view.views, e => e.device || "Unknown")} />
      <Breakdown title="Referrers" items={tally(view.views, e => e.referrer || "Direct / Unknown")} />
    </div>

    <section className="an-card"><h2>Recent activity and reader insights</h2><p className="an-note">Latest 100 views across all categories, updating live. Times are in your local time zone.</p>
      <div className="an-scroll an-tall"><table><thead><tr><th>Time</th><th>Job</th><th>Time on page</th><th>Country / city</th><th>Device</th><th>Referrer</th></tr></thead>
        <tbody>{recent.map(e => <tr key={e.id}><td>{when(e.at)}</td><td>{title(e.jobId)}</td><td>{e.seconds ? `${e.seconds} sec` : "—"}</td><td>{[e.country, e.city].filter(Boolean).join(" / ") || "—"}</td><td>{e.device}</td><td>{e.referrer || "Direct / Unknown"}</td></tr>)}</tbody></table>
        {recent.length === 0 && <p className="an-note">No views recorded yet.</p>}</div>
    </section>
    <p className="an-note">One view per job, per browser, per day. Signed-in admins and common bots are not counted. No IP addresses are stored.</p>
  </main></Shell>;
}
