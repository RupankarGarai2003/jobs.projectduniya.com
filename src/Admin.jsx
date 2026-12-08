import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { onAuthStateChanged, signInWithEmailAndPassword, signOut } from "firebase/auth";
import { addDoc, collection, deleteDoc, doc, getDoc, onSnapshot, orderBy, query, serverTimestamp } from "firebase/firestore";
import { LogOut, Plus, Trash2 } from "lucide-react";
import { auth, db } from "./firebase";
import { Shell, categories } from "./shared";

export default function Admin() {
  const [user, setUser] = useState(null);  const [authMode, setAuthMode] = useState("login");
  const [authReady, setAuthReady] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [jobs, setJobs] = useState([]);
  const [form, setForm] = useState({ title:"", company:"", category:"Software", location:"", type:"Full-time", salary:"", eligibility:"", deadline:"", applyUrl:"", description:"" });

  useEffect(()=>onAuthStateChanged(auth, async current=>{
    setUser(current); setAuthReady(true);
    if (current) {
      try { const snap=await getDoc(doc(db,"admins",current.uid)); setIsAdmin(snap.exists()); }
      catch { setIsAdmin(false); }
    } else setIsAdmin(false);
  }),[]);
  useEffect(()=>{
    if (!user || !isAdmin) return;
    return onSnapshot(query(collection(db,"jobs"),orderBy("createdAt","desc")),snap=>setJobs(snap.docs.map(d=>({id:d.id,...d.data()}))),err=>setError(err.message));
  },[user,isAdmin]);

  const change = e => setForm({...form,[e.target.name]:e.target.value});
  async function login(e) {
    e.preventDefault(); setError(""); setBusy(true);
    try {
      if (authMode === "signup") {
        const credential = await null;
        setNotice(`Account created. Your UID is ${credential.user.uid}. Add this UID as a document ID in Firestore > admins to grant admin access.`);
      } else {
        await signInWithEmailAndPassword(auth,email,password);
      }
    } catch (err) {
      setError(err.code === "auth/email-already-in-use" ? "This email already has an account. Please sign in." :
        err.code === "auth/weak-password" ? "Use a password with at least 6 characters." :
        err.code === "auth/invalid-credential" ? "Email or password is incorrect." : err.message);
    } finally { setBusy(false); }
  }
  async function publish(e) {
    e.preventDefault(); setError(""); setNotice("");
    if (!/^https?:\/\//i.test(form.applyUrl)) { setError("Apply link must start with https:// or http://"); return; }
    setBusy(true);
    try {
      await addDoc(collection(db,"jobs"),{...form,status:"published",createdAt:serverTimestamp(),updatedAt:serverTimestamp()});
      setNotice("Job published successfully. It is now visible on the public job portal.");
      setForm({title:"",company:"",category:"Software",location:"",type:"Full-time",salary:"",eligibility:"",deadline:"",applyUrl:"",description:""});
    } catch(err) { setError(err.code==="permission-denied"?"Permission denied. Check that your UID exists in the Firestore admins collection and the security rules are published.":err.message); }
    finally { setBusy(false); }
  }
  async function removeJob(id) {
    if (!confirm("Delete this job listing?")) return;
    try { await deleteDoc(doc(db,"jobs",id)); }
    catch(err) { setError(err.message); }
  }

  if (!authReady) return <Shell><main className="container"><p>Loading admin…</p></main></Shell>;
  if (!user) return <Shell><main className="admin-container"><div className="admin-card"><div className="eyebrow">PROJECTDUNIYA JOBS</div><h1>{authMode === "login" ? "Welcome back." : "Create your account."}</h1><p>{authMode === "login" ? "Sign in to publish and manage job listings." : "Create an account to request dashboard access."}</p><form onSubmit={login} className="form"><label>Email<input type="email" value={email} onChange={e=>setEmail(e.target.value)} required/></label><label>Password<input type="password" value={password} onChange={e=>setPassword(e.target.value)} required/></label>{error&&<div className="alert error">{error}</div>}{notice&&<div className="alert success">{notice}</div>}<button className="primary-btn full" disabled={busy}>{busy?"Please wait…":authMode==="login"?"Sign in":"Create account"}</button></form><p className="auth-note">Admin access is granted only by adding your UID to the Firestore admins collection. Job seekers: use the Sign in page instead.</p><Link className="back centered" to="/">Back to public site</Link></div></main></Shell>;
  if (!isAdmin) return <Shell><main className="admin-container"><div className="admin-card"><h1>Admin approval required</h1><p>Your account is created, but it is not yet authorized to manage jobs.</p><p className="uid-display"><b>Your Firebase UID</b><code>{user.uid}</code><button className="secondary-btn" onClick={()=>navigator.clipboard?.writeText(user.uid)}>Copy UID</button></p><p>Add a Firestore document in the <code>admins</code> collection using this exact UID as its document ID. Add field <code>role</code> = <code>admin</code>.</p><button className="secondary-btn full" onClick={()=>signOut(auth)}>Sign out</button></div></main></Shell>;

  return <Shell><main className="admin-container wide"><div className="dashboard-head"><div><div className="eyebrow">ADMIN DASHBOARD</div><h1>Manage job listings</h1><p>Publish a job and it appears on the website immediately.</p></div><button className="secondary-btn" onClick={()=>signOut(auth)}><LogOut size={16}/> Sign out</button></div>
    {error&&<div className="alert error">{error}</div>}{notice&&<div className="alert success">{notice}</div>}
    <section className="admin-card"><h2><Plus size={20}/> Publish a new job</h2><form onSubmit={publish} className="form form-grid">
      <label>Job title *<input name="title" value={form.title} onChange={change} required placeholder="e.g. Graduate Engineer Trainee"/></label>
      <label>Company name *<input name="company" value={form.company} onChange={change} required placeholder="Company name"/></label>
      <label>Category<select name="category" value={form.category} onChange={change}>{categories.slice(1).map(c=><option key={c}>{c}</option>)}</select></label>
      <label>Job type<select name="type" value={form.type} onChange={change}>{["Full-time","Part-time","Internship","Remote","Contract"].map(c=><option key={c}>{c}</option>)}</select></label>
      <label>Location<input name="location" value={form.location} onChange={change} placeholder="Remote / Kolkata / India"/></label>
      <label>Salary / stipend<input name="salary" value={form.salary} onChange={change} placeholder="e.g. ₹4–6 LPA / ₹15,000 per month"/></label>
      <label>Eligibility / experience<input name="eligibility" value={form.eligibility} onChange={change} placeholder="e.g. 2025/2026 graduates, 0–1 years"/></label>
      <label>Application deadline<input name="deadline" value={form.deadline} onChange={change} placeholder="e.g. 20 Dec 2026"/></label>
      <label className="span-two">Apply URL *<input type="url" name="applyUrl" value={form.applyUrl} onChange={change} required placeholder="https://company.com/careers/job-id"/></label>
      <label className="span-two">Job description *<textarea name="description" value={form.description} onChange={change} required rows="6" placeholder="Responsibilities, requirements, benefits and how to apply…"/></label>
      <div className="span-two form-footer"><span className="hint">Publishing makes this listing public immediately.</span><button className="primary-btn" disabled={busy}>{busy?"Publishing…":"Publish job"}</button></div>
    </form></section>
    <section className="admin-card"><div className="section-row"><h2>Published jobs ({jobs.length})</h2></div>{jobs.length===0?<p className="muted">No jobs published yet.</p>:<div className="manage-list">{jobs.map(j=><div className="manage-row" key={j.id}><div><b>{j.title}</b><span>{j.company} · {j.location}</span></div><button className="icon-btn danger" title="Delete job" onClick={()=>removeJob(j.id)}><Trash2 size={17}/></button></div>)}</div>}</section>
  </main></Shell>;
}

