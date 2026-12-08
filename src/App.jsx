import { useEffect, useMemo, useState } from "react";
import { Link, Navigate, Route, Routes, useLocation, useNavigate, useParams } from "react-router-dom";
import { onAuthStateChanged, signInWithEmailAndPassword, signOut } from "firebase/auth";
import {
  addDoc, collection, deleteDoc, doc, getDoc, onSnapshot, orderBy,
  query, serverTimestamp, updateDoc, where
} from "firebase/firestore";
import {
  ArrowDownUp, ArrowLeft, ArrowRight, Bookmark, BookmarkCheck, BriefcaseBusiness,
  Building2, Check, ChevronDown, Clock3, ExternalLink, Filter, GraduationCap,
  Heart, LogOut, MapPin, Menu, Moon, Plus, Search, Share2, ShieldCheck,
  SlidersHorizontal, Sparkles, Sun, Trash2, X, Edit3, Eye, EyeOff, Star,
  CalendarDays, Globe2, LayoutDashboard, ListFilter, CircleCheck, CircleX
} from "lucide-react";
import { auth, db } from "./firebase";

const SITE = "https://jobs.projectduniya.com";
const PROMOS = [
  { name: "ProjectDuniya", url: "https://projectduniya.com", eyebrow: "PROJECTS & CAREER RESOURCES", copy: "Build your next big idea with practical project resources.", action: "Explore website", icon: "PD" },
  { name: "ProjectDuniya Blogs", url: "https://blogs.projectduniya.com", eyebrow: "INSIGHTS & GUIDES", copy: "Read useful guides, career tips and learning resources.", action: "Read the blog", icon: "B" },
  { name: "ToolsCenterHub", url: "https://tools.projectduniya.com", eyebrow: "FREE ONLINE TOOLS", copy: "Get everyday work done faster with useful online tools.", action: "Explore tools", icon: "T" }
];
const CATEGORIES = ["All categories","Software","Software & IT","Engineering","Internship","Data & Analytics","Marketing","Sales","Finance","Design","Customer Support","Other"];
const TYPES = ["All job types","Full-time","Part-time","Internship","Contract","Remote","Freelance"];
const PAGE_SIZE = 9;
const EMPTY = { title:"", company:"", category:"Software & IT", location:"", type:"Full-time", salary:"", eligibility:"", experience:"", deadline:"", applyUrl:"", description:"", skills:"", logoUrl:"", status:"draft", featured:false, remote:false };

const dateLabel = value => value?.toDate ? value.toDate().toLocaleDateString("en-IN",{day:"numeric",month:"short",year:"numeric"}) : "Recently added";
const dateValue = value => value?.toDate ? value.toDate().getTime() : 0;
const safeText = value => String(value || "").trim();
const slugify = value => safeText(value).toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g,"").replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"");
const getShareUrl = job => `${SITE}/job/${job.id}`;
const parseDeadline = value => {
  const text = safeText(value);
  if (!text) return null;
  const isoDay = /^\d{4}-\d{2}-\d{2}$/.test(text);
  const d = new Date(isoDay ? `${text}T23:59:59` : text);
  if (Number.isNaN(d.getTime())) return null;
  if (!isoDay) d.setHours(23,59,59,999);
  return d;
};
const isOpen = job => {
  if (job.status !== "published") return false;
  const d = parseDeadline(job.deadline);
  return !d || d >= new Date();
};

function useSeo(title, description, canonical, structuredData) {
  useEffect(() => {
    document.title = title;
    let desc = document.querySelector('meta[name="description"]');
    if (!desc) { desc=document.createElement("meta"); desc.name="description"; document.head.appendChild(desc); }
    desc.content = description;
    let canonicalTag=document.querySelector('link[rel="canonical"]');
    if (!canonicalTag) { canonicalTag=document.createElement("link"); canonicalTag.rel="canonical"; document.head.appendChild(canonicalTag); }
    canonicalTag.href=canonical;
    let ld=document.getElementById("page-jsonld");
    if (!ld) { ld=document.createElement("script"); ld.id="page-jsonld"; ld.type="application/ld+json"; document.head.appendChild(ld); }
    ld.textContent=JSON.stringify(structuredData || {"@context":"https://schema.org","@type":"WebSite","name":"ProjectDuniya Jobs","url":SITE});
    return () => { document.title="ProjectDuniya Jobs | Find Jobs & Internships"; };
  },[title,description,canonical,structuredData]);
}

function useTheme() {
  const [dark,setDark]=useState(()=>localStorage.getItem("pd-jobs-theme")==="dark");
  useEffect(()=>{document.documentElement.dataset.theme=dark?"dark":"light";localStorage.setItem("pd-jobs-theme",dark?"dark":"light");},[dark]);
  return [dark,()=>setDark(v=>!v)];
}
function PromoStrip() {
  return <section className="promo-strip"><div className="promo-strip-head"><span>MORE FROM PROJECTDUNIYA</span><span>One ecosystem. More ways to grow.</span></div><div className="promo-grid">{PROMOS.map((p,i)=><a className={`promo-card promo-${i}`} href={p.url} target="_blank" rel="noreferrer" key={p.url}><span className="promo-symbol">{p.icon}</span><span className="promo-copy"><small>{p.eyebrow}</small><b>{p.name}</b><span>{p.copy}</span><strong>{p.action} <ArrowRight size={13}/></strong></span><ExternalLink className="promo-external" size={14}/></a>)}</div></section>;
}
function Header({dark,toggleTheme}) {
  const [menu,setMenu]=useState(false);
  return <header className="site-header"><div className="header-inner"><Link to="/" className="brand"><span className="brand-logo">PD</span><span>ProjectDuniya<small>JOBS & CAREERS</small></span></Link><button className="mobile-menu" onClick={()=>setMenu(v=>!v)} aria-label="Toggle menu">{menu?<X/>:<Menu/>}</button><nav className={menu?"main-nav open":"main-nav"}><a href="/#openings" onClick={()=>setMenu(false)}>Find jobs</a><Link to="/saved" onClick={()=>setMenu(false)}>Saved jobs</Link><a href="/#career-network" onClick={()=>setMenu(false)}>Career network</a><button className="theme-toggle" onClick={toggleTheme} aria-label="Toggle dark mode">{dark?<Sun size={17}/>:<Moon size={17}/>}<span>{dark?"Light":"Dark"} mode</span></button></nav></div></header>;
}
function Footer() {
  return <footer className="site-footer"><div className="footer-main"><div className="footer-brand"><Link to="/" className="brand"><span className="brand-logo">PD</span><span>ProjectDuniya<small>JOBS & CAREERS</small></span></Link><p>Discover opportunities. Build skills. Move your career forward.</p></div><div className="footer-links"><b>Explore</b><Link to="/">Find jobs</Link><Link to="/saved">Saved jobs</Link><a href="/#career-network">Career network</a></div><div className="footer-links"><b>ProjectDuniya ecosystem</b>{PROMOS.map(p=><a href={p.url} target="_blank" rel="noreferrer" key={p.url}>{p.name} <ExternalLink size={12}/></a>)}</div></div><div className="footer-bottom"><span>© {new Date().getFullYear()} ProjectDuniya. All rights reserved.</span><span>Made for the next step in your career.</span></div></footer>;
}
function Shell({children,dark,toggleTheme}) {
  return <><Header dark={dark} toggleTheme={toggleTheme}/>{children}<div className="ecosystem-wrap"><PromoStrip/></div><Footer/></>;
}
function JobCard({job,saved,onSave}) {
  const share=async e=>{e.preventDefault();e.stopPropagation();const url=getShareUrl(job);if(navigator.share){try{await navigator.share({title:job.title,text:`${job.title} at ${job.company}`,url});}catch{}}else{await navigator.clipboard?.writeText(url);alert("Job link copied.");}};
  return <article className={`job-card ${job.featured?"is-featured":""}`}><div className="job-card-top"><div className="company-avatar">{job.logoUrl?<img src={job.logoUrl} alt={`${job.company} logo`} onError={e=>e.currentTarget.style.display="none"}/>:safeText(job.company).slice(0,1).toUpperCase()||"J"}</div><div className="card-badges">{job.featured&&<span className="featured-badge"><Star size={11} fill="currentColor"/> Featured</span>}<span className="category-badge">{job.category||"Other"}</span></div></div><Link to={`/job/${job.id}`} className="job-card-title"><h3>{job.title}</h3></Link><div className="job-company">{job.company}</div><div className="job-card-meta"><span><MapPin size={14}/>{job.location||"Location not specified"}</span><span><Clock3 size={14}/>{job.type||"Full-time"}</span></div><p className="job-summary">{safeText(job.description).slice(0,118)}{(job.description||"").length>118?"…":""}</p><div className="job-card-foot"><span className="salary">{job.salary||"Salary not disclosed"}</span><span className="posted-date">{dateLabel(job.createdAt)}</span></div><div className="job-card-actions"><Link to={`/job/${job.id}`} className="text-action">View details <ArrowRight size={14}/></Link><div><button className={`icon-action ${saved?"saved":""}`} title={saved?"Remove saved job":"Save job"} onClick={()=>onSave(job.id)}>{saved?<BookmarkCheck size={17}/>:<Bookmark size={17}/>}</button><button className="icon-action" title="Share on WhatsApp" onClick={share}><Share2 size={17}/></button></div></div></article>;
}
function PromoHero({jobsCount}) {
  return <section className="hero"><div className="hero-orb orb-one"/><div className="hero-orb orb-two"/><div className="hero-inner"><div className="hero-content"><div className="eyebrow"><span/> CAREER OPPORTUNITIES, CURATED FOR YOU</div><h1>Find work that<br/><em>moves you forward.</em></h1><p>Explore verified job opportunities, internships and fresher openings. Your next career chapter starts here.</p><a href="#openings" className="hero-cta">Explore opportunities <ArrowRight size={17}/></a><div className="hero-social-proof"><span className="proof-dot"><Check size={12}/></span> New opportunities added regularly</div></div><div className="hero-visual"><div className="visual-ring ring-a"/><div className="visual-ring ring-b"/><div className="visual-main-card"><div className="visual-top"><span className="visual-icon"><BriefcaseBusiness size={21}/></span><span className="live-label"><i/> CAREER BOARD</span></div><div className="visual-title">Your next opportunity is closer than you think.</div><div className="visual-bars"><i/><i/><i/></div><div className="visual-chips"><span>Jobs</span><span>Internships</span><span>Freshers</span></div><div className="visual-card-bottom"><span className="visual-check"><Check size={14}/></span><span>Explore. Apply. Grow.</span></div></div><div className="float-tag float-top"><Sparkles size={15}/> Discover what's next</div><div className="float-tag float-bottom"><GraduationCap size={16}/> Made for every career stage</div></div></div><div className="hero-stats"><div><b>{jobsCount}</b><span>Live opportunities</span></div><div><b>Fresh listings</b><span>Updated by our team</span></div><div><b>One destination</b><span>For your next move</span></div></div></section>;
}
function Home({jobs,savedIds,onSave,dark,toggleTheme}) {
  const [search,setSearch]=useState("");const [category,setCategory]=useState("All categories");const [type,setType]=useState("All job types");const [location,setLocation]=useState("");const [experience,setExperience]=useState("");const [sort,setSort]=useState("newest");const [page,setPage]=useState(1);const [featuredOnly,setFeaturedOnly]=useState(false);
  const filtered=useMemo(()=>jobs.filter(j=>{
    const text=[j.title,j.company,j.location,j.description,j.category,j.skills].join(" ").toLowerCase();
    const exp=(j.experience||j.eligibility||"").toLowerCase();
    return text.includes(search.toLowerCase())&&(category==="All categories"||j.category===category)&&(type==="All job types"||j.type===type)&&(!location||String(j.location||"").toLowerCase().includes(location.toLowerCase()))&&(!experience||exp.includes(experience.toLowerCase()))&&(!featuredOnly||j.featured);
  }).sort((a,b)=>sort==="oldest"?dateValue(a.createdAt)-dateValue(b.createdAt):sort==="company"?String(a.company).localeCompare(String(b.company)):sort==="salary"?String(b.salary).localeCompare(String(a.salary)):Number(!!b.featured)-Number(!!a.featured)||dateValue(b.createdAt)-dateValue(a.createdAt)),[jobs,search,category,type,location,experience,sort,featuredOnly]);
  useEffect(()=>setPage(1),[search,category,type,location,experience,sort,featuredOnly]);
  const pages=Math.max(1,Math.ceil(filtered.length/PAGE_SIZE));const shown=filtered.slice((page-1)*PAGE_SIZE,page*PAGE_SIZE);
  useSeo("ProjectDuniya Jobs | Find Jobs, Internships & Fresher Openings","Search jobs, internships and fresher opportunities on ProjectDuniya Jobs. Filter by category, job type and location.",SITE,{"@context":"https://schema.org","@type":"WebSite","name":"ProjectDuniya Jobs","url":SITE,"potentialAction":{"@type":"SearchAction","target":`${SITE}/?q={search_term_string}`,"query-input":"required name=search_term_string"}});
  return <Shell dark={dark} toggleTheme={toggleTheme}><PromoHero jobsCount={jobs.length}/><main><section className="listing-section" id="openings"><div className="section-head"><div><div className="eyebrow blue-eyebrow">FIND YOUR NEXT OPPORTUNITY</div><h2>Explore <em>open roles.</em></h2><p>Search and filter opportunities that match your goals.</p></div><span className="results-pill">{filtered.length} {filtered.length===1?"opening":"openings"}</span></div><div className="filter-panel"><div className="main-search"><Search size={19}/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Job title, company, skill or keyword"/></div><div className="filter-row"><label><span>Category</span><select value={category} onChange={e=>setCategory(e.target.value)}>{CATEGORIES.map(x=><option key={x}>{x}</option>)}</select></label><label><span>Job type</span><select value={type} onChange={e=>setType(e.target.value)}>{TYPES.map(x=><option key={x}>{x}</option>)}</select></label><label><span>Location</span><input value={location} onChange={e=>setLocation(e.target.value)} placeholder="e.g. Remote, India"/></label><label><span>Experience</span><input value={experience} onChange={e=>setExperience(e.target.value)} placeholder="e.g. Fresher, 2 years"/></label><label><span>Sort by</span><select value={sort} onChange={e=>setSort(e.target.value)}><option value="newest">Newest first</option><option value="oldest">Oldest first</option><option value="company">Company A–Z</option><option value="salary">Salary (text)</option></select></label></div><div className="filter-bottom"><label className="check-filter"><input type="checkbox" checked={featuredOnly} onChange={e=>setFeaturedOnly(e.target.checked)}/> Featured jobs only</label><button className="clear-filters" onClick={()=>{setSearch("");setCategory("All categories");setType("All job types");setLocation("");setExperience("");setSort("newest");setFeaturedOnly(false);}}>Clear all filters <X size={13}/></button></div></div><div className="job-grid">{shown.map(job=><JobCard key={job.id} job={job} saved={savedIds.includes(job.id)} onSave={onSave}/>)}</div>{!shown.length&&<div className="empty-state"><span><BriefcaseBusiness size={28}/></span><h3>No matching opportunities</h3><p>Try changing your keywords or filters. Check back for new listings.</p><button className="secondary-btn" onClick={()=>{setSearch("");setCategory("All categories");setType("All job types");setLocation("");setExperience("");setFeaturedOnly(false);}}>Reset filters</button></div>}{pages>1&&<div className="pagination"><button disabled={page===1} onClick={()=>setPage(p=>p-1)}><ArrowLeft size={15}/> Previous</button><span>Page <b>{page}</b> of {pages}</span><button disabled={page===pages} onClick={()=>setPage(p=>p+1)}>Next <ArrowRight size={15}/></button></div>}</section><section className="career-band" id="career-network"><div className="career-icon"><GraduationCap size={26}/></div><div><small>YOUR CAREER JOURNEY</small><h2>More than a job board.</h2><p>Explore projects, career insights and free tools across the ProjectDuniya ecosystem.</p></div><a href="https://projectduniya.com" target="_blank" rel="noreferrer">Explore ProjectDuniya <ArrowRight size={15}/></a></section></main></Shell>;
}
function SavedPage({jobs,savedIds,onSave,dark,toggleTheme}) {
  const saved=jobs.filter(j=>savedIds.includes(j.id));
  useSeo("Saved Jobs | ProjectDuniya Jobs","Your saved job opportunities on ProjectDuniya Jobs.",`${SITE}/saved`);
  return <Shell dark={dark} toggleTheme={toggleTheme}><main className="inner-page"><div className="eyebrow blue-eyebrow">YOUR SHORTLIST</div><h1>Saved <em>opportunities.</em></h1><p>Keep interesting roles in one place while you decide your next move.</p>{saved.length?<div className="job-grid">{saved.map(job=><JobCard key={job.id} job={job} saved onSave={onSave}/>)}</div>:<div className="empty-state"><span><Bookmark size={28}/></span><h3>No saved jobs yet</h3><p>Save opportunities from the job cards to find them here later on this device.</p><Link className="primary-btn" to="/">Explore jobs</Link></div>}</main></Shell>;
}
function JobDetail({jobs,loaded,savedIds,onSave,dark,toggleTheme}) {
  const {id}=useParams();const job=jobs.find(j=>j.id===id);
  useSeo(job?`${job.title} at ${job.company} | ProjectDuniya Jobs`:"Job opportunity | ProjectDuniya Jobs",job?`${job.title} at ${job.company}. ${job.location||"India"} ${job.type||"job"}. View details and apply.`:"Explore jobs and internships on ProjectDuniya Jobs.",job?getShareUrl(job):SITE,job?{"@context":"https://schema.org","@type":"JobPosting","title":job.title,"description":job.description,"datePosted":job.createdAt?.toDate?.().toISOString(),"validThrough":parseDeadline(job.deadline)?.toISOString(),"employmentType":job.type,"hiringOrganization":{"@type":"Organization","name":job.company},"jobLocationType":job.remote?"TELECOMMUTE":undefined,"applicantLocationRequirements":{"@type":"Country","name":"India"}}:null);
  if(!job&&!loaded)return <Shell dark={dark} toggleTheme={toggleTheme}><main className="inner-page"><div className="loading">Loading opportunity…</div></main></Shell>;
  if(!job)return <Shell dark={dark} toggleTheme={toggleTheme}><main className="inner-page"><div className="empty-state"><h2>Opportunity not found</h2><p>This job may have closed or been removed.</p><Link to="/" className="primary-btn">Browse jobs</Link></div></main></Shell>;
  const share=()=>{const url=getShareUrl(job);window.open(`https://wa.me/?text=${encodeURIComponent(`${job.title} at ${job.company} — ${url}`)}`,"_blank","noopener,noreferrer");};
  return <Shell dark={dark} toggleTheme={toggleTheme}><main className="detail-page"><Link to="/" className="back-link"><ArrowLeft size={15}/> Back to jobs</Link><article className="detail-layout"><div className="detail-main"><div className="detail-labels">{job.featured&&<span className="featured-badge"><Star size={12} fill="currentColor"/> Featured</span>}<span className="category-badge">{job.category||"Other"}</span>{job.status==="closed"&&<span className="closed-badge">Closed</span>}</div><h1>{job.title}</h1><h3>{job.company}</h3><div className="detail-meta"><span><MapPin size={15}/>{job.location||"Location not specified"}</span><span><Clock3 size={15}/>{job.type||"Full-time"}</span><span><CalendarDays size={15}/>Posted {dateLabel(job.createdAt)}</span></div><div className="detail-facts"><div><small>Salary / stipend</small><b>{job.salary||"Not disclosed"}</b></div><div><small>Experience</small><b>{job.experience||job.eligibility||"Not specified"}</b></div><div><small>Apply by</small><b>{job.deadline||"As soon as possible"}</b></div></div><h2>About this opportunity</h2><p className="detail-description">{job.description}</p>{job.skills&&<><h2>Skills</h2><div className="skill-tags">{job.skills.split(",").map(s=><span key={s}>{s.trim()}</span>)}</div></>}</div><aside className="apply-panel"><div className="apply-panel-top"><span className="apply-icon"><BriefcaseBusiness/></span><b>Interested in this role?</b><p>Review the details and apply directly through the employer.</p></div><a className="primary-btn apply-wide" href={job.applyUrl} target="_blank" rel="noreferrer" onClick={e=>{if(!isOpen(job)){e.preventDefault();alert("This job is closed or its application deadline has passed.");}}}>Apply now <ExternalLink size={16}/></a><button className="secondary-btn apply-wide" onClick={()=>onSave(job.id)}>{savedIds.includes(job.id)?<BookmarkCheck size={16}/>:<Bookmark size={16}/>} {savedIds.includes(job.id)?"Saved":"Save job"}</button><button className="secondary-btn apply-wide" onClick={share}><Share2 size={16}/> Share on WhatsApp</button><div className="apply-note"><ShieldCheck size={15}/> Apply links open on the employer's website. Verify details before sharing personal information.</div></aside></article></main></Shell>;
}

function AdminLogin({dark,toggleTheme}) {
  const [email,setEmail]=useState("");
  const [password,setPassword]=useState("");
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const [success,setSuccess]=useState("");
  const navigate=useNavigate();

  async function submit(e) {
    e.preventDefault();
    if (busy) return;
    setError("");
    setSuccess("");
    setBusy(true);
    let signedInUser = null;

    try {
      const credential = await signInWithEmailAndPassword(
        auth,
        email.trim(),
        password
      );
      signedInUser = credential.user;

      const adminSnap = await getDoc(doc(db,"admins",signedInUser.uid));
      if (!adminSnap.exists() || adminSnap.data()?.role !== "admin") {
        await signOut(auth);
        signedInUser = null;
        throw new Error("This Firebase account is not authorized as an administrator. Verify that admins/<your exact Firebase UID> has role = admin.");
      }

      setSuccess("Login successful. Opening your dashboard…");
      navigate("/dashboard",{replace:true});
    } catch(err) {
      console.error("ProjectDuniya admin sign-in failed:",err);
      if (signedInUser) {
        try { await signOut(auth); } catch (signOutError) {
          console.error("Could not clear failed admin session:",signOutError);
        }
      }

      const messages = {
        "auth/invalid-email":"Enter a valid email address.",
        "auth/user-not-found":"No Firebase Authentication user exists for this email.",
        "auth/wrong-password":"The password is incorrect.",
        "auth/invalid-credential":"Email or password is incorrect. Check Firebase Authentication → Users.",
        "auth/too-many-requests":"Too many attempts. Wait a little and try again.",
        "auth/network-request-failed":"Network error. Check your internet connection.",
        "auth/unauthorized-domain":"This website domain is not authorized in Firebase Authentication → Settings → Authorized domains.",
        "permission-denied":"Firestore denied the admin check. Check your Firestore rules and admins UID document."
      };
      setError(messages[err.code] || err.message || "Sign-in failed. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return <Shell dark={dark} toggleTheme={toggleTheme}>
    <main className="login-page">
      <div className="login-card">
        <span className="login-mark"><ShieldCheck size={22}/></span>
        <div className="eyebrow blue-eyebrow">SECURE ADMIN ACCESS</div>
        <h1>Welcome <em>back.</em></h1>
        <p>Sign in with your authorized administrator account.</p>
        <form className="admin-form" onSubmit={submit}>
          <label>Email address
            <input type="email" value={email} onChange={e=>setEmail(e.target.value)}
              autoComplete="username" required disabled={busy}
              placeholder="Your Firebase admin email"/>
          </label>
          <label>Password
            <input type="password" value={password} onChange={e=>setPassword(e.target.value)}
              autoComplete="current-password" required disabled={busy}
              placeholder="Your Firebase password"/>
          </label>
          {error&&<div className="form-error" role="alert">{error}</div>}
          {success&&<div className="form-success" role="status">{success}</div>}
          <button type="submit" className="primary-btn apply-wide" disabled={busy}>
            {busy?"Signing in…":"Sign in to dashboard"}
          </button>
        </form>
        <div className="login-security"><ShieldCheck size={15}/> Admin accounts are provisioned in Firebase. Public signup is disabled.</div>
        <Link to="/" className="back-link"><ArrowLeft size={14}/> Return to job portal</Link>
      </div>
    </main>
  </Shell>;
}

function AdminDashboard({dark,toggleTheme}) {
  const [user,setUser]=useState(null);const [ready,setReady]=useState(false);const [allowed,setAllowed]=useState(false);const [jobs,setJobs]=useState([]);const [form,setForm]=useState(EMPTY);const [editing,setEditing]=useState(null);const [busy,setBusy]=useState(false);const [message,setMessage]=useState("");const [error,setError]=useState("");const [filter,setFilter]=useState("all");
  const navigate=useNavigate();
  useEffect(()=>onAuthStateChanged(auth,async u=>{
    if(!u){setUser(null);setAllowed(false);setReady(true);return;}
    let ok=false;
    try{const s=await getDoc(doc(db,"admins",u.uid));ok=s.exists()&&s.data()?.role==="admin";}catch(err){console.error("Admin check failed:",err);}
    if(!ok){try{await signOut(auth);}catch{}}
    setAllowed(ok);setUser(ok?u:null);setReady(true);
  }),[]);
  useEffect(()=>{if(!user||!allowed)return;return onSnapshot(query(collection(db,"jobs"),orderBy("createdAt","desc")),s=>setJobs(s.docs.map(d=>({id:d.id,...d.data()}))),e=>setError(e.message));},[user,allowed]);
  if(!ready)return <Shell dark={dark} toggleTheme={toggleTheme}><div className="loading">Checking administrator access…</div></Shell>;
  if(!user||!allowed)return <Navigate to="/login-admin" replace/>;
  const reset=()=>{setForm(EMPTY);setEditing(null);};
  const updateForm=e=>setForm(v=>({...v,[e.target.name]:e.target.type==="checkbox"?e.target.checked:e.target.value}));
  async function save(e){e.preventDefault();setError("");setMessage("");if(!/^https?:\/\//i.test(form.applyUrl)){setError("Apply URL must begin with http:// or https://.");return;}setBusy(true);try{const data={...form,title:safeText(form.title),company:safeText(form.company),applyUrl:safeText(form.applyUrl),updatedAt:serverTimestamp()};if(editing){await updateDoc(doc(db,"jobs",editing),data);setMessage("Job updated successfully.");}else{await addDoc(collection(db,"jobs"),{...data,createdAt:serverTimestamp()});setMessage(form.status==="published"?"Job published successfully.":"Job saved as draft.");}reset();}catch(e){setError(e.message);}finally{setBusy(false);}}
  async function setStatus(job,status){try{await updateDoc(doc(db,"jobs",job.id),{status,updatedAt:serverTimestamp()});setMessage(`"${job.title}" moved to ${status}.`);}catch(e){setError(e.message);}}
  async function feature(job){try{await updateDoc(doc(db,"jobs",job.id),{featured:!job.featured,updatedAt:serverTimestamp()});}catch(e){setError(e.message);}}
  async function remove(job){if(!confirm(`Permanently delete "${job.title}"?`))return;try{await deleteDoc(doc(db,"jobs",job.id));setMessage("Job deleted.");}catch(e){setError(e.message);}}
  function edit(job){setEditing(job.id);setForm(Object.fromEntries(Object.keys(EMPTY).map(key=>[key,job[key]??EMPTY[key]])));window.scrollTo({top:0,behavior:"smooth"});}
  const filtered=jobs.filter(j=>filter==="all"||j.status===filter);
  const stats=[["Total jobs",jobs.length,BriefcaseBusiness],["Published",jobs.filter(j=>j.status==="published").length,CircleCheck],["Drafts",jobs.filter(j=>j.status==="draft").length,Edit3],["Featured",jobs.filter(j=>j.featured).length,Star]];
  return <Shell dark={dark} toggleTheme={toggleTheme}><main className="dashboard-page"><div className="dashboard-top"><div><div className="eyebrow blue-eyebrow">PROJECTDUNIYA CONTROL ROOM</div><h1>Jobs <em>dashboard.</em></h1><p>Manage listings, publishing status and featured opportunities.</p></div><button className="secondary-btn" onClick={async()=>{await signOut(auth);navigate("/login-admin");}}><LogOut size={15}/> Sign out</button></div><div className="stats-grid">{stats.map(([label,value,Icon])=><div className="stat-card" key={label}><span><Icon size={17}/></span><small>{label}</small><b>{value}</b></div>)}</div>{error&&<div className="form-error dashboard-alert">{error}</div>}{message&&<div className="form-success dashboard-alert">{message}</div>}<section className="admin-panel"><div className="panel-heading"><div><small>{editing?"EDIT LISTING":"CREATE A LISTING"}</small><h2>{editing?"Update job details":"Add a new opportunity"}</h2></div>{editing&&<button className="secondary-btn" onClick={reset}>Cancel edit</button>}</div><form className="job-admin-form" onSubmit={save}><label>Job title *<input name="title" value={form.title} onChange={updateForm} required placeholder="e.g. Frontend Developer"/></label><label>Company *<input name="company" value={form.company} onChange={updateForm} required placeholder="Company name"/></label><label>Category<select name="category" value={form.category} onChange={updateForm}>{CATEGORIES.slice(1).map(c=><option key={c}>{c}</option>)}</select></label><label>Job type<select name="type" value={form.type} onChange={updateForm}>{TYPES.slice(1).map(c=><option key={c}>{c}</option>)}</select></label><label>Location<input name="location" value={form.location} onChange={updateForm} placeholder="Remote / Kolkata / India"/></label><label>Salary / stipend<input name="salary" value={form.salary} onChange={updateForm} placeholder="e.g. ₹5–8 LPA"/></label><label>Experience / eligibility<input name="experience" value={form.experience} onChange={updateForm} placeholder="Fresher / 2–4 years"/></label><label>Application deadline<input type="date" name="deadline" value={form.deadline} onChange={updateForm}/></label><label>Apply URL *<input type="url" name="applyUrl" value={form.applyUrl} onChange={updateForm} required placeholder="https://company.com/careers"/></label><label>Company logo URL<input type="url" name="logoUrl" value={form.logoUrl} onChange={updateForm} placeholder="https://…"/></label><label className="full-span">Skills (comma separated)<input name="skills" value={form.skills} onChange={updateForm} placeholder="React, JavaScript, SQL"/></label><label className="full-span">Job description *<textarea name="description" value={form.description} onChange={updateForm} rows="5" required placeholder="Responsibilities, requirements and benefits…"/></label><label className="full-span">Additional eligibility details<textarea name="eligibility" value={form.eligibility} onChange={updateForm} rows="2" placeholder="Degree, graduation year, age or other requirements"/></label><div className="admin-checks full-span"><label><input type="checkbox" name="featured" checked={!!form.featured} onChange={updateForm}/> Feature this job</label><label><input type="checkbox" name="remote" checked={!!form.remote} onChange={updateForm}/> Remote-friendly role</label><label>Status<select name="status" value={form.status} onChange={updateForm}><option value="draft">Draft</option><option value="published">Published</option><option value="closed">Closed</option></select></label></div><div className="form-actions full-span"><span>Only published jobs appear publicly. Drafts remain private.</span><button className="primary-btn" disabled={busy}>{busy?"Saving…":editing?"Save changes":"Save job"}</button></div></form></section><section className="admin-panel"><div className="panel-heading listing-admin-head"><div><small>CONTENT MANAGEMENT</small><h2>All job listings <span>{jobs.length}</span></h2></div><select value={filter} onChange={e=>setFilter(e.target.value)}><option value="all">All statuses</option><option value="published">Published</option><option value="draft">Drafts</option><option value="closed">Closed</option></select></div><div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Opportunity</th><th>Status</th><th>Featured</th><th>Updated</th><th>Actions</th></tr></thead><tbody>{filtered.map(j=><tr key={j.id}><td><b>{j.title}</b><small>{j.company} · {j.location}</small></td><td><span className={`status status-${j.status}`}>{j.status}</span></td><td>{j.featured?"Yes":"—"}</td><td>{dateLabel(j.updatedAt||j.createdAt)}</td><td><div className="table-actions"><button title="Edit" onClick={()=>edit(j)}><Edit3 size={15}/></button><button title={j.featured?"Unfeature":"Feature"} onClick={()=>feature(j)}><Star size={15}/></button>{j.status!=="published"?<button title="Publish" onClick={()=>setStatus(j,"published")}><Eye size={15}/></button>:<button title="Unpublish" onClick={()=>setStatus(j,"draft")}><EyeOff size={15}/></button>}{j.status!=="closed"&&<button title="Close job" onClick={()=>setStatus(j,"closed")}><CircleX size={15}/></button>}<button className="delete-action" title="Delete" onClick={()=>remove(j)}><Trash2 size={15}/></button></div></td></tr>)}</tbody></table>{filtered.length===0&&<div className="empty-table">No listings in this status.</div>}</div></section></main></Shell>;
}

function App() {
  const [dark,toggleTheme]=useTheme();const [jobs,setJobs]=useState([]);const [loaded,setLoaded]=useState(false);const [savedIds,setSavedIds]=useState(()=>{try{return JSON.parse(localStorage.getItem("pd-saved-jobs")||"[]");}catch{return[];}});
  useEffect(()=>{const q=query(collection(db,"jobs"),where("status","==","published"),orderBy("createdAt","desc"));return onSnapshot(q,s=>{setJobs(s.docs.map(d=>({id:d.id,...d.data()})));setLoaded(true);},e=>{console.error("Job listings could not be loaded:",e);setLoaded(true);});},[]);
  useEffect(()=>localStorage.setItem("pd-saved-jobs",JSON.stringify(savedIds)),[savedIds]);
  const onSave=id=>setSavedIds(old=>old.includes(id)?old.filter(x=>x!==id):[...old,id]);
  const common={dark,toggleTheme};
  return <Routes><Route path="/" element={<Home jobs={jobs} savedIds={savedIds} onSave={onSave} {...common}/>}/><Route path="/saved" element={<SavedPage jobs={jobs} savedIds={savedIds} onSave={onSave} {...common}/>}/><Route path="/job/:id" element={<JobDetail jobs={jobs} loaded={loaded} savedIds={savedIds} onSave={onSave} {...common}/>}/><Route path="/login-admin" element={<AdminLogin {...common}/>}/><Route path="/dashboard" element={<AdminDashboard {...common}/>}/><Route path="/admin" element={<Navigate to="/login-admin" replace/>}/><Route path="*" element={<Shell {...common}><main className="inner-page"><div className="empty-state"><h2>Page not found</h2><Link className="primary-btn" to="/">Back to jobs</Link></div></main></Shell>}/></Routes>;
}
export default App;
