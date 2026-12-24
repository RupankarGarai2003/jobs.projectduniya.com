import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import { parseJobText, JOB_IMPORT_TEMPLATE } from "./jobImport.js";
import { Link, Navigate, Route, Routes, useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { onAuthStateChanged, signInWithEmailAndPassword, signOut } from "firebase/auth";
import {
  addDoc, collection, deleteDoc, doc, getDoc, onSnapshot, orderBy,
  increment, query, serverTimestamp, Timestamp, updateDoc, where, writeBatch
} from "firebase/firestore";
import {
  ArrowDownUp, ArrowLeft, ArrowRight, Bookmark, BookmarkCheck, BriefcaseBusiness,
  Building2, Check, ChevronDown, Clock3, ExternalLink, Filter, GraduationCap,
  Heart, LogOut, MapPin, Menu, Moon, Plus, Search, Share2, ShieldCheck,
  SlidersHorizontal, Sparkles, Sun, Trash2, X, Edit3, Eye, EyeOff, Star,
  CalendarDays, Clock, Copy, Download, Upload, Flag, Link2, Globe2, LayoutDashboard, ListFilter, CircleCheck, CircleX, ArrowUpRight, Send
} from "lucide-react";
import { auth, db } from "./firebase";
import JobsOffer from "./JobsOffer.jsx";
import JobPromos from "./JobPromos.jsx";
const Analytics = lazy(() => import("./Analytics.jsx"));

const SITE = "https://jobs.projectduniya.com";
const PROMOS = [
  { name: "ProjectDuniya", url: "https://projectduniya.com", eyebrow: "PROJECTS & CAREER RESOURCES", copy: "Build your next big idea with practical project resources.", action: "Explore website", icon: "PD" },
  { name: "ProjectDuniya Blogs", url: "https://blogs.projectduniya.com", eyebrow: "INSIGHTS & GUIDES", copy: "Read useful guides, career tips and learning resources.", action: "Read the blog", icon: "B" },
  { name: "ToolsCenterHub", url: "https://tools.projectduniya.com", eyebrow: "FREE ONLINE TOOLS", copy: "Get everyday work done faster with useful online tools.", action: "Explore tools", icon: "T" },
  { name: "ProjectDuniya Store", url: "https://stores.projectduniya.com", eyebrow: "PROJECTS & DIGITAL RESOURCES", copy: "Discover useful project resources and digital products.", action: "Visit store", icon: "S" }
];
const CATEGORIES = ["All categories","Software","Software & IT","Engineering","Internship","Data & Analytics","Marketing","Sales","Finance","Design","Customer Support","Other"];
const TYPES = ["All job types","Full-time","Part-time","Internship","Contract","Remote","Freelance"];
const PAGE_SIZE = 9;
const ADMIN_PAGE_SIZE = 10;
const EMPTY = { title:"", company:"", category:"Software & IT", customCategory:"", location:"", type:"Full-time", salary:"", eligibility:"", experience:"", deadline:"", applyUrl:"", description:"", skills:"", logoUrl:"", status:"draft", publishAt:"", featured:false, remote:false };

const dateLabel = value => value?.toDate ? value.toDate().toLocaleDateString("en-IN",{day:"numeric",month:"short",year:"numeric"}) : "Recently added";
const dateValue = value => value?.toDate ? value.toDate().getTime() : 0;
const toLocalInput = value => {
  const d = value?.toDate ? value.toDate() : null;
  if (!d) return "";
  const pad = n => String(n).padStart(2,"0");
  return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};
const dateTimeLabel = value => value?.toDate ? value.toDate().toLocaleString("en-IN",{day:"numeric",month:"short",year:"numeric",hour:"numeric",minute:"2-digit"}) : "—";
const safeText = value => String(value || "").trim();
const slugify = value => safeText(value).toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g,"").replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"");
const getShareUrl = job => `${SITE}/jobs/${slugify(job.title)}/${job.id}`;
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

const daysSince = v => v?.toDate ? (Date.now()-v.toDate().getTime())/86400000 : null;
const timeAgo = v => {
  const d = daysSince(v);
  if (d == null) return "Recently added";
  if (d < 1) { const h = Math.floor(d*24); return h < 1 ? "Just now" : `${h}h ago`; }
  const n = Math.floor(d);
  return n === 1 ? "Yesterday" : n < 30 ? `${n} days ago` : dateLabel(v);
};
const isNew = job => { const d = daysSince(job.createdAt); return d != null && d <= 3; };
const isExpired = job => { const d = parseDeadline(job.deadline); return !!d && d < new Date(); };
const closingSoon = job => { const d = parseDeadline(job.deadline); if (!d) return false; const left = (d-Date.now())/86400000; return left >= 0 && left <= 7; };
const deadlineValue = job => parseDeadline(job.deadline)?.getTime() ?? 8.64e15;
// Counts one view / apply click per browser session. Firestore rules only allow +1 on these two fields.
const bumpCounter = (id, field) => {
  const key = `pd-${field}-${id}`;
  try { if (sessionStorage.getItem(key)) return; sessionStorage.setItem(key, "1"); } catch {}
  updateDoc(doc(db,"jobs",id), { [field]: increment(1) }).catch(()=>{});
};
const csvCell = v => `"${String(v ?? "").replace(/"/g,'""')}"`;

const daysLeftLabel = job => {
  const d = parseDeadline(job.deadline);
  if (!d) return "";
  const left = Math.ceil((d - Date.now()) / 86400000);
  return left < 0 ? "Deadline passed" : left === 0 ? "Last day today" : left === 1 ? "1 day left" : `${left} days left`;
};
const downloadIcs = job => {
  const d = parseDeadline(job.deadline);
  if (!d) return;
  const pad = n => String(n).padStart(2,"0");
  const ymd = x => `${x.getFullYear()}${pad(x.getMonth()+1)}${pad(x.getDate())}`;
  const next = new Date(d.getFullYear(), d.getMonth(), d.getDate()+1);
  const esc = t => String(t).replace(/([,;\\])/g,"\\$1").replace(/\n/g,"\\n");
  const ics = ["BEGIN:VCALENDAR","VERSION:2.0","PRODID:-//ProjectDuniya Jobs//EN","BEGIN:VEVENT",`UID:${job.id}@jobs.projectduniya.com`,`DTSTAMP:${new Date().toISOString().replace(/[-:]/g,"").split(".")[0]}Z`,`DTSTART;VALUE=DATE:${ymd(d)}`,`DTEND;VALUE=DATE:${ymd(next)}`,`SUMMARY:${esc(`Apply: ${job.title} at ${job.company}`)}`,`DESCRIPTION:${esc(getShareUrl(job))}`,"END:VEVENT","END:VCALENDAR"].join("\r\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([ics], {type:"text/calendar;charset=utf-8"}));
  a.download = `${slugify(job.title) || "job"}-deadline.ics`;
  a.click(); URL.revokeObjectURL(a.href);
};
const googleCalendarUrl = job => {
  const d = parseDeadline(job.deadline);
  if (!d) return "#";
  const pad = n => String(n).padStart(2,"0");
  const ymd = x => `${x.getFullYear()}${pad(x.getMonth()+1)}${pad(x.getDate())}`;
  const next = new Date(d.getFullYear(), d.getMonth(), d.getDate()+1);
  const e = encodeURIComponent;
  return `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${e(`Apply: ${job.title} at ${job.company}`)}&dates=${ymd(d)}/${ymd(next)}&details=${e(`Application deadline. Apply here: ${getShareUrl(job)}`)}&location=${e(job.location||"")}`;
};
// Tiny, safe formatter for descriptions: "## Heading", "- bullet", "**bold**". Everything is rendered as text (no raw HTML).
const inlineFmt = t => t.split(/(\*\*[^*]+\*\*)/g).map((x,i)=>/^\*\*[^*]+\*\*$/.test(x)?<strong key={i}>{x.slice(2,-2)}</strong>:x);
function RichText({text}) {
  const out = []; let list = [];
  const flush = () => { if (list.length) { out.push(<ul key={`u${out.length}`}>{list.map((l,i)=><li key={i}>{inlineFmt(l)}</li>)}</ul>); list = []; } };
  String(text || "").split(/\r?\n/).forEach(raw => {
    const l = raw.trim();
    if (/^[-*•]\s+/.test(l)) { list.push(l.replace(/^[-*•]\s+/,"")); return; }
    flush();
    if (!l) return;
    if (/^#{1,3}\s+/.test(l)) out.push(<h3 key={out.length}>{l.replace(/^#{1,3}\s+/,"")}</h3>);
    else out.push(<p key={out.length}>{inlineFmt(l)}</p>);
  });
  flush();
  return <>{out}</>;
}

// Every page change starts at the top (instant, so the global smooth-scroll style does not leave the page half-way down).
function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => { window.scrollTo({ top: 0, left: 0, behavior: "instant" }); }, [pathname]);
  return null;
}

function upsertMeta(attribute, key, content) {
  let node = document.head.querySelector(`meta[${attribute}="${key}"]`);
  if (!node) {
    node = document.createElement("meta");
    node.setAttribute(attribute, key);
    document.head.appendChild(node);
  }
  node.setAttribute("content", String(content || ""));
}
function useSeo(title, description, canonical, structuredData, socialImage = "") {
  useEffect(() => {
    const cleanTitle = safeText(title) || "ProjectDuniya Jobs | Find Jobs & Internships";
    const cleanDescription = safeText(description).slice(0, 300);
    const canonicalUrl = canonical || `${SITE}${window.location.pathname}`;
    document.title = cleanTitle;
    upsertMeta("name", "description", cleanDescription);
    upsertMeta("property", "og:type", "website");
    upsertMeta("property", "og:site_name", "ProjectDuniya Jobs");
    upsertMeta("property", "og:title", cleanTitle);
    upsertMeta("property", "og:description", cleanDescription);
    upsertMeta("property", "og:url", canonicalUrl);
    upsertMeta("name", "twitter:card", socialImage ? "summary_large_image" : "summary");
    upsertMeta("name", "twitter:title", cleanTitle);
    upsertMeta("name", "twitter:description", cleanDescription);
    if (socialImage) {
      upsertMeta("property", "og:image", socialImage);
      upsertMeta("name", "twitter:image", socialImage);
    }
    let canonicalTag = document.head.querySelector('link[rel="canonical"]');
    if (!canonicalTag) {
      canonicalTag = document.createElement("link");
      canonicalTag.rel = "canonical";
      document.head.appendChild(canonicalTag);
    }
    canonicalTag.href = canonicalUrl;
    let ld = document.getElementById("page-jsonld");
    if (!ld) {
      ld = document.createElement("script");
      ld.id = "page-jsonld";
      ld.type = "application/ld+json";
      document.head.appendChild(ld);
    }
    ld.textContent = JSON.stringify(structuredData || {
      "@context": "https://schema.org",
      "@type": "WebSite",
      name: "ProjectDuniya Jobs",
      url: SITE,
      potentialAction: {
        "@type": "SearchAction",
        target: `${SITE}/?q={search_term_string}`,
        "query-input": "required name=search_term_string"
      }
    });
    return () => {
      document.title = "ProjectDuniya Jobs | Find Jobs & Internships";
    };
  }, [title, description, canonical, structuredData, socialImage]);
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
  return <header className="site-header"><div className="header-inner"><Link to="/" className="brand"><span className="brand-logo">PD</span><span>ProjectDuniya<small>JOBS & CAREERS</small></span></Link><button className="mobile-menu" onClick={()=>setMenu(v=>!v)} aria-label="Toggle menu">{menu?<X/>:<Menu/>}</button><nav className={menu?"main-nav open":"main-nav"}><Link to="/jobs" onClick={()=>setMenu(false)}>Find jobs</Link><Link to="/saved" onClick={()=>setMenu(false)}>Saved jobs</Link><Link to="/career-resources" onClick={()=>setMenu(false)}>Career resources</Link><button className="theme-toggle" onClick={toggleTheme} aria-label="Toggle dark mode">{dark?<Sun size={17}/>:<Moon size={17}/>}<span>{dark?"Light":"Dark"} mode</span></button></nav></div></header>;
}
function Footer() {
  return <footer className="site-footer"><div className="footer-main"><div className="footer-brand"><Link to="/" className="brand"><span className="brand-logo">PD</span><span>ProjectDuniya<small>JOBS & CAREERS</small></span></Link><p>Discover opportunities. Build skills. Move your career forward.</p></div><div className="footer-links"><b>Explore</b><Link to="/">Find jobs</Link><Link to="/saved">Saved jobs</Link><Link to="/career-resources">Career resources</Link></div><div className="footer-links"><b>ProjectDuniya ecosystem</b>{PROMOS.map(p=><a href={p.url} target="_blank" rel="noreferrer" key={p.url}>{p.name} <ExternalLink size={12}/></a>)}</div></div><div className="footer-bottom"><span>© {new Date().getFullYear()} ProjectDuniya. All rights reserved.</span><span>Made for the next step in your career.</span></div></footer>;
}
function Shell({children,dark,toggleTheme}) {
  return <><Header dark={dark} toggleTheme={toggleTheme}/>{children}<div className="ecosystem-wrap"><PromoStrip/></div><Footer/></>;
}
function JobCard({job,saved,onSave}) {
  const share=async e=>{e.preventDefault();e.stopPropagation();const url=getShareUrl(job);if(navigator.share){try{await navigator.share({title:job.title,text:`${job.title} at ${job.company}`,url});}catch{}}else{await navigator.clipboard?.writeText(url);alert("Job link copied.");}};
  return <article className={`job-card-grid ${job.featured?"is-featured":""}`}>
    <div className="job-card-grid-top">
      <div className="job-card-grid-logo">{job.logoUrl?<img src={job.logoUrl} alt={`${job.company} logo`} onError={e=>e.currentTarget.style.display="none"}/>:safeText(job.company).slice(0,1).toUpperCase()||"J"}</div>
      <div className="job-card-grid-actions">
        <button className={saved?"is-saved":""} title={saved?"Remove saved job":"Save job"} onClick={()=>onSave(job.id)}>{saved?<BookmarkCheck size={16}/>:<Bookmark size={16}/>}</button>
        <button title="Share job" onClick={share}><Share2 size={16}/></button>
      </div>
    </div>
    <div className="job-card-grid-tags">
      {job.featured&&<span className="job-card-grid-featured"><Star size={10} fill="currentColor"/> Featured</span>}
      {isNew(job)&&<span className="job-badge job-badge-new">New</span>}{closingSoon(job)&&<span className="job-badge job-badge-soon">Closing soon</span>}
      <span>{job.category||"Other"}</span>
      {job.remote&&<span>Remote-friendly</span>}
    </div>
    <Link to={`/jobs/${slugify(job.title)}/${job.id}`} className="job-card-grid-title"><h3>{job.title}</h3></Link>
    <div className="job-card-grid-company">{job.company}</div>
    <div className="job-card-grid-meta">
      <span><MapPin size={14}/>{job.location||"Location not specified"}</span>
      <span><Clock3 size={14}/>{job.type||"Full-time"}</span>
      {job.experience&&<span><BriefcaseBusiness size={14}/>{job.experience}</span>}
    </div>
    <p className="job-card-grid-description">{safeText(job.description).slice(0,190)}{(job.description||"").length>190?"…":""}</p>
    <div className="job-card-grid-footer">
      <div><small>PAY / STIPEND</small><b>{job.salary||"Not disclosed"}</b></div>
      <span className="job-card-grid-date">{timeAgo(job.createdAt)}</span>
      <Link to={`/jobs/${slugify(job.title)}/${job.id}`} className="job-card-grid-link">View details <ArrowUpRight size={15}/></Link>
    </div>
  </article>;
}
function PromoHero({jobsCount}) {
  const destinations=[
    {name:"ProjectDuniya",tag:"PROJECTS & CAREER SUPPORT",copy:"Practical projects and student resources.",url:"https://projectduniya.com",mark:"PD",tone:""},
    {name:"ProjectDuniya Blogs",tag:"ARTICLES & LEARNING",copy:"Career guides, tutorials and useful insights.",url:"https://blogs.projectduniya.com",mark:"B",tone:"blog"},
    {name:"ToolsCenterHub",tag:"FREE ONLINE TOOLS",copy:"Useful tools for everyday digital tasks.",url:"https://tools.projectduniya.com",mark:"T",tone:"tools"},
    {name:"ProjectDuniya Store",tag:"PROJECTS & DIGITAL RESOURCES",copy:"Explore digital products and project resources.",url:"https://stores.projectduniya.com",mark:"S",tone:"store"}
  ];
  return <section className="fresh-hero"><div className="fresh-hero-grid"><div className="fresh-hero-copy"><div className="fresh-eyebrow"><span/> PROJECTDUNIYA JOBS <i>•</i> FIND YOUR NEXT STEP</div><h1>Good work.<br/><em>Better futures.</em></h1><p>Discover genuine job openings, internships and fresher opportunities from across India. Find a role that matches your skills and where you want to go.</p><div className="fresh-hero-actions"><Link to="/jobs" className="fresh-primary">Explore opportunities <ArrowRight size={17}/></Link><Link to="/career-resources" className="fresh-text-link">Career resources <ArrowUpRight size={16}/></Link></div><div className="fresh-trust"><span><Check size={14}/></span> Clear job details. Direct employer applications. No confusing steps.</div></div><div className="fresh-hero-visual fresh-promo-visual"><div className="fresh-visual-top"><span>EXPLORE PROJECTDUNIYA</span><span className="fresh-live"><i/> OUR ECOSYSTEM</span></div><div className="fresh-promo-intro"><b>More ways to learn,<br/>build and move forward.</b><span>Explore our connected platforms.</span></div><div className="fresh-promo-links">{destinations.map((d)=><a key={d.url} className={`fresh-promo-link ${d.tone}`} href={d.url} target="_blank" rel="noopener noreferrer"><span className="fresh-promo-mark">{d.mark}</span><span className="fresh-promo-text"><b>{d.name}</b><small>{d.tag}</small><em>{d.copy}</em></span><span className="fresh-promo-arrow"><ArrowUpRight size={17}/></span></a>)}</div><div className="fresh-visual-foot"><span><b>{jobsCount.toLocaleString("en-IN")}</b> published opportunities</span><Link to="/jobs">Browse jobs <ArrowRight size={14}/></Link></div></div></div></section>;
}
function Home({jobs,loaded,savedIds,onSave,dark,toggleTheme}) {
  const [sp,setSp]=useSearchParams();const [search,setSearch]=useState(sp.get("q")||"");const [hideExpired,setHideExpired]=useState(true);const [category,setCategory]=useState(sp.get("category")||"All categories");const [type,setType]=useState("All job types");const [location,setLocation]=useState("");const [experience,setExperience]=useState("");const [sort,setSort]=useState("newest");const [page,setPage]=useState(1);const [featuredOnly,setFeaturedOnly]=useState(false);
  const filtered=useMemo(()=>jobs.filter(j=>{
    const text=[j.title,j.company,j.location,j.description,j.category,j.skills].join(" ").toLowerCase();
    const exp=(j.experience||j.eligibility||"").toLowerCase();
    return text.includes(search.toLowerCase())&&(category==="All categories"||j.category===category)&&(type==="All job types"||j.type===type)&&(!location||String(j.location||"").toLowerCase().includes(location.toLowerCase()))&&(!experience||exp.includes(experience.toLowerCase()))&&(!featuredOnly||j.featured)&&(!hideExpired||!isExpired(j));
  }).sort((a,b)=>sort==="deadline"?deadlineValue(a)-deadlineValue(b):sort==="oldest"?dateValue(a.createdAt)-dateValue(b.createdAt):sort==="company"?String(a.company).localeCompare(String(b.company)):sort==="salary"?String(b.salary).localeCompare(String(a.salary)):Number(!!b.featured)-Number(!!a.featured)||dateValue(b.createdAt)-dateValue(a.createdAt)),[jobs,search,category,type,location,experience,sort,featuredOnly,hideExpired]);
  useEffect(()=>{const n=new URLSearchParams();if(search)n.set("q",search);if(category!=="All categories")n.set("category",category);setSp(n,{replace:true});},[search,category]);
  const categoryOptions=useMemo(()=>["All categories",...new Set(jobs.map(j=>j.category).filter(Boolean))].sort((a,b)=>a==="All categories"?-1:b==="All categories"?1:a.localeCompare(b)),[jobs]);
  useEffect(()=>setPage(1),[search,category,type,location,experience,sort,featuredOnly,hideExpired]);
  const pages=Math.max(1,Math.ceil(filtered.length/PAGE_SIZE));const shown=filtered.slice((page-1)*PAGE_SIZE,page*PAGE_SIZE);
  const pageNumbers=[...new Set([1,page-1,page,page+1,pages])].filter(n=>n>=1&&n<=pages).sort((a,b)=>a-b);
  const goPage=n=>{setPage(n);document.querySelector(".jobs-results-section")?.scrollIntoView({behavior:"smooth",block:"start"});};
  useSeo("ProjectDuniya Jobs | Find Jobs, Internships & Fresher Openings","Search jobs, internships and fresher opportunities on ProjectDuniya Jobs. Filter by category, job type and location.",SITE,{"@context":"https://schema.org","@type":"WebSite","name":"ProjectDuniya Jobs","url":SITE,"potentialAction":{"@type":"SearchAction","target":`${SITE}/?q={search_term_string}`,"query-input":"required name=search_term_string"}});
  return <Shell dark={dark} toggleTheme={toggleTheme}>
    <PromoHero jobsCount={jobs.length}/>
    <main className="jobs-main">
      <section className="jobs-intro">
        <div><div className="section-overline">THE OPPORTUNITY BOARD</div><h2>Find your <em>next opportunity.</em></h2><p>Curated openings to help you take the next step in your career.</p></div>
        <div className="jobs-intro-count"><b>{filtered.length.toLocaleString("en-IN")}</b><span>OPEN ROLES</span></div>
      </section>
      <section className="jobs-searchbar">
        <div className="jobs-search-input"><Search size={19}/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Job title, skill, company or keyword"/></div>
        <div className="jobs-search-location"><MapPin size={18}/><input value={location} onChange={e=>setLocation(e.target.value)} placeholder="City or remote"/></div>
        <button className="jobs-search-submit" onClick={()=>setPage(1)}>Search roles <ArrowRight size={16}/></button>
      </section>
      <div className="jobs-category-row"><span>POPULAR CATEGORIES</span>{["All categories",...new Set(["Software & IT","Engineering","Internship","Data & Analytics","Marketing","Design",...jobs.map(j=>j.category).filter(Boolean)])].slice(0,12).map(c=><button key={c} className={category===c?"active":""} onClick={()=>setCategory(c)}>{c==="All categories"?"All roles":c}</button>)}</div>
      <section className="jobs-filter-toolbar">
        <div className="jobs-filter-toolbar-top">
          <div><SlidersHorizontal size={16}/><b>Filter opportunities</b></div>
          <button onClick={()=>{setSearch("");setCategory("All categories");setType("All job types");setLocation("");setExperience("");setSort("newest");setFeaturedOnly(false);}}>Clear all filters <X size={14}/></button>
        </div>
        <div className="jobs-filter-controls">
          <label><span>CATEGORY</span><select value={category} onChange={e=>setCategory(e.target.value)}>{categoryOptions.map(x=><option key={x}>{x}</option>)}</select></label>
          <label><span>JOB TYPE</span><select value={type} onChange={e=>setType(e.target.value)}>{TYPES.map(x=><option key={x}>{x}</option>)}</select></label>
          <label><span>EXPERIENCE</span><input value={experience} onChange={e=>setExperience(e.target.value)} placeholder="Any experience"/></label>
          <label><span>SORT RESULTS</span><select value={sort} onChange={e=>setSort(e.target.value)}><option value="newest">Newest first</option><option value="deadline">Deadline: soonest</option><option value="oldest">Oldest first</option><option value="company">Company A–Z</option><option value="salary">Salary (text)</option></select></label>
          <label className="jobs-featured-toggle"><input type="checkbox" checked={featuredOnly} onChange={e=>setFeaturedOnly(e.target.checked)}/> Featured only</label><label className="jobs-featured-toggle"><input type="checkbox" checked={hideExpired} onChange={e=>setHideExpired(e.target.checked)}/> Hide expired</label>
        </div>
      </section>
      <section className="jobs-results-section">
        <div className="jobs-results-head">
          <div><span className="jobs-results-eyebrow">MATCHING OPPORTUNITIES</span><h3>{filtered.length.toLocaleString("en-IN")} <span>jobs found</span></h3></div>
          <span className="results-live"><i/> LIVE LISTINGS</span>
        </div>
        <div className="jobs-results-list">{!loaded&&Array.from({length:6}).map((_,i)=><div key={i} className="job-skeleton" aria-hidden="true"><i/><i/><i/><i/></div>)}{loaded&&shown.map(job=><JobCard key={job.id} job={job} saved={savedIds.includes(job.id)} onSave={onSave}/>)}</div>
        {loaded&&!shown.length&&<div className="jobs-empty"><span><Search size={24}/></span><h3>No matching roles yet</h3><p>Try a different keyword or clear your filters to see all available opportunities.</p><button onClick={()=>{setSearch("");setCategory("All categories");setType("All job types");setLocation("");setExperience("");setFeaturedOnly(false);}}>Clear search filters</button></div>}
        {pages>1&&<div className="pagination"><button disabled={page===1} onClick={()=>goPage(page-1)}><ArrowLeft size={15}/> Previous</button><div className="page-numbers">{pageNumbers.map((n,i)=><span key={n} className="page-num-wrap">{i>0&&n-pageNumbers[i-1]>1&&<span className="page-gap">…</span>}<button className={n===page?"active":""} aria-current={n===page?"page":undefined} onClick={()=>goPage(n)}>{n}</button></span>)}</div><button disabled={page===pages} onClick={()=>goPage(page+1)}>Next <ArrowRight size={15}/></button></div>}
      </section>
    </main>
    <section className="career-bridge"><div><span>THE PROJECTDUNIYA ECOSYSTEM</span><h2>A job is one step.<br/><em>Your growth is the journey.</em></h2><p>Prepare for opportunities with practical learning, useful digital tools and resources built for students and professionals.</p><Link to="/career-resources">Explore career resources <ArrowRight size={16}/></Link></div><div className="bridge-index"><b>01</b><span>DISCOVER</span><b>02</b><span>LEARN</span><b>03</b><span>MOVE FORWARD</span></div></section>
  </Shell>;
}
function SavedPage({jobs,savedIds,onSave,dark,toggleTheme}) {
  const saved=jobs.filter(j=>savedIds.includes(j.id));
  useSeo("Saved Jobs | ProjectDuniya Jobs","Your saved job opportunities on ProjectDuniya Jobs.",`${SITE}/saved`);
  return <Shell dark={dark} toggleTheme={toggleTheme}><main className="inner-page"><div className="eyebrow blue-eyebrow">YOUR SHORTLIST</div><h1>Saved <em>opportunities.</em></h1><p>Keep interesting roles in one place while you decide your next move.</p>{saved.length?<div className="job-grid">{saved.map(job=><JobCard key={job.id} job={job} saved onSave={onSave}/>)}</div>:<div className="empty-state"><span><Bookmark size={28}/></span><h3>No saved jobs yet</h3><p>Save opportunities from the job cards to find them here later on this device.</p><Link className="primary-btn" to="/">Explore jobs</Link></div>}</main></Shell>;
}

function CareerResources({dark,toggleTheme}) {
  useSeo("Career Resources & ProjectDuniya Ecosystem | ProjectDuniya Jobs","Explore ProjectDuniya projects, career articles, free online tools and digital resources to support your learning and career journey.",`${SITE}/career-resources`,{"@context":"https://schema.org","@type":"CollectionPage","name":"ProjectDuniya Career Resources","url":`${SITE}/career-resources`});
  const resources=[
    {name:"ProjectDuniya",tag:"PROJECTS & STUDENT SUPPORT",copy:"Practical project ideas, development resources and academic support to help turn what you learn into something real.",url:"https://projectduniya.com",mark:"PD",meta:"01",action:"Explore projects"},
    {name:"ProjectDuniya Blogs",tag:"CAREER KNOWLEDGE & TUTORIALS",copy:"Career guidance, interview preparation, programming tutorials and useful technology insights to keep learning.",url:"https://blogs.projectduniya.com",mark:"B",meta:"02",action:"Read articles"},
    {name:"ToolsCenterHub",tag:"FREE ONLINE TOOLS",copy:"Simple, useful tools for documents, images, development and everyday productivity. Get things done faster.",url:"https://tools.projectduniya.com",mark:"T",meta:"03",action:"Use free tools"},
    {name:"ProjectDuniya Store",tag:"DIGITAL PRODUCTS & RESOURCES",copy:"Discover ready-to-use digital products and project resources for your learning and development work.",url:"https://stores.projectduniya.com",mark:"S",meta:"04",action:"Visit the store"}
  ];
  return <Shell dark={dark} toggleTheme={toggleTheme}><main className="network-page">
    <div className="network-topline"><Link to="/">ProjectDuniya Jobs</Link><span> / </span><span>Explore the network</span></div>
    <section className="network-hero">
      <div className="network-hero-copy"><div className="network-kicker"><span/> THE PROJECTDUNIYA NETWORK</div><h1>Everything you need<br/>to <em>move forward.</em></h1><p>One place to find opportunities. Four connected platforms to help you learn, build, prepare and grow.</p><Link to="/" className="network-hero-link">Find your next opportunity <ArrowRight size={16}/></Link></div>
      <div className="network-hero-aside"><span>THE JOURNEY</span><div><b>01</b><strong>Discover</strong></div><div><b>02</b><strong>Learn</strong></div><div><b>03</b><strong>Build</strong></div><div><b>04</b><strong>Grow</strong></div><small>ALL PART OF PROJECTDUNIYA</small></div>
      <div className="network-hero-index">PD<span> / </span>ECOSYSTEM</div>
    </section>
    <section className="network-platforms">
      <div className="network-section-heading"><div><span>EXPLORE OUR PLATFORMS</span><h2>Choose what you need today.</h2></div><p>Four destinations. Different ways to make progress.</p></div>
      <div className="network-platform-grid">{resources.map((r,i)=><a className={`network-platform network-platform-${i+1}`} key={r.url} href={r.url} target="_blank" rel="noopener noreferrer"><div className="network-platform-head"><span className="network-platform-mark">{r.mark}</span><span className="network-platform-no">{r.meta} / 04</span></div><div className="network-platform-body"><small>{r.tag}</small><h3>{r.name}</h3><p>{r.copy}</p></div><div className="network-platform-foot"><b>{r.action}</b><span><ArrowUpRight size={18}/></span></div></a>)}</div>
    </section>
    <section className="network-bottom"><div><span>YOUR CAREER STARTS WITH A NEXT STEP</span><h2>Ready to explore opportunities?</h2><p>Head back to ProjectDuniya Jobs to discover current jobs, internships and fresher openings.</p></div><Link to="/">Browse jobs <ArrowRight size={16}/></Link></section>
  </main></Shell>;
}
function JobDetail({jobs,loaded,savedIds,onSave,dark,toggleTheme}) {
  const {id}=useParams();const job=jobs.find(j=>j.id===id);
  useSeo(job?`${job.title} at ${job.company} | ProjectDuniya Jobs`:"Job opportunity | ProjectDuniya Jobs",job?`${job.title} at ${job.company}. ${job.location||"India"} ${job.type||"job"}. View details and apply.`:"Explore jobs and internships on ProjectDuniya Jobs.",job?getShareUrl(job):SITE,job?{"@context":"https://schema.org","@type":"JobPosting","title":job.title,"description":job.description,"datePosted":job.createdAt?.toDate?.().toISOString()||undefined,"validThrough":parseDeadline(job.deadline)?.toISOString()||undefined,"employmentType":job.type==="Full-time"?"FULL_TIME":job.type==="Part-time"?"PART_TIME":job.type==="Internship"?"INTERN":"CONTRACTOR","hiringOrganization":{"@type":"Organization","name":job.company,"sameAs":job.companyUrl||undefined,"logo":job.logoUrl||undefined},"identifier":{"@type":"PropertyValue","name":"ProjectDuniya Jobs","value":job.id},"jobLocation":job.remote?undefined:{"@type":"Place","address":{"@type":"PostalAddress","addressLocality":job.location||undefined,"addressCountry":"IN"}},"jobLocationType":job.remote?"TELECOMMUTE":undefined,"applicantLocationRequirements":job.remote?{"@type":"Country","name":"India"}:undefined,"directApply":false}:null);
  useEffect(()=>{if(job?.id)bumpCounter(job.id,"views");},[job?.id]);
  if(!job&&!loaded)return <Shell dark={dark} toggleTheme={toggleTheme}><main className="inner-page"><div className="loading">Loading opportunity…</div></main></Shell>;
  if(!job)return <Shell dark={dark} toggleTheme={toggleTheme}><main className="inner-page"><div className="empty-state"><h2>Opportunity not found</h2><p>This job may have closed or been removed.</p><Link to="/" className="primary-btn">Browse jobs</Link></div></main></Shell>;
  const jobUrl=getShareUrl(job);const shareText=encodeURIComponent(`${job.title} at ${job.company}`);
  const applyClick=e=>{if(!isOpen(job)){e.preventDefault();alert("This job is closed or its application deadline has passed.");}else bumpCounter(job.id,"applyClicks");};
  const copyLink=async()=>{try{await navigator.clipboard.writeText(jobUrl);alert("Job link copied.");}catch{prompt("Copy this link:",jobUrl);}};
  const report=()=>window.open(`https://wa.me/918391808784?text=${encodeURIComponent(`Report a job: ${job.title} at ${job.company} — ${jobUrl}\nReason: `)}`,"_blank","noopener,noreferrer");
  const similar=[...jobs.filter(j=>j.id!==job.id&&!isExpired(j)&&j.category===job.category),...jobs.filter(j=>j.id!==job.id&&!isExpired(j)&&j.category!==job.category&&j.type===job.type)].slice(0,3);
  const share=()=>{const url=getShareUrl(job);window.open(`https://wa.me/?text=${encodeURIComponent(`${job.title} at ${job.company} — ${url}`)}`,"_blank","noopener,noreferrer");};
  return <Shell dark={dark} toggleTheme={toggleTheme}><main className="detail-page"><Link to="/" className="back-link"><ArrowLeft size={15}/> Back to jobs</Link><JobPromos jobTitle={job.title}/><article className="detail-layout"><div className="detail-main"><div className="detail-labels">{job.featured&&<span className="featured-badge"><Star size={12} fill="currentColor"/> Featured</span>}<span className="category-badge">{job.category||"Other"}</span>{job.status==="closed"&&<span className="closed-badge">Closed</span>}{isExpired(job)&&<span className="closed-badge">Deadline passed</span>}{isNew(job)&&<span className="job-badge job-badge-new">New</span>}{closingSoon(job)&&<span className="job-badge job-badge-soon">Closing soon</span>}</div><h1>{job.title}</h1><h3>{job.company}</h3><div className="detail-meta"><span><MapPin size={15}/>{job.location||"Location not specified"}</span><span><Clock3 size={15}/>{job.type||"Full-time"}</span><span><CalendarDays size={15}/>Posted {dateLabel(job.createdAt)} · {timeAgo(job.createdAt)}</span></div><div className="detail-facts"><div><small>Salary / stipend</small><b>{job.salary||"Not disclosed"}</b></div><div><small>Experience</small><b>{job.experience||(job.eligibility?"See eligibility details below":"Not specified")}</b></div><div><small>Apply by</small><b>{job.deadline||"As soon as possible"}</b>{daysLeftLabel(job)&&<em className={`days-left ${closingSoon(job)||isExpired(job)?"urgent":""}`}>{daysLeftLabel(job)}</em>}</div></div><h2>About this opportunity</h2><div className="detail-description rich"><RichText text={job.description}/></div>{job.eligibility&&<><h2>Eligibility details</h2><div className="detail-description rich eligibility-box"><RichText text={job.eligibility}/></div></>}{job.skills&&<><h2>Skills</h2><div className="skill-tags">{job.skills.split(",").map(s=><span key={s}>{s.trim()}</span>)}</div></>}</div><aside className="apply-panel"><div className="apply-panel-top"><span className="apply-icon"><BriefcaseBusiness/></span><b>Interested in this role?</b><p>Review the details and apply directly through the employer.</p></div><a className="primary-btn apply-wide" href={job.applyUrl} target="_blank" rel="noreferrer" onClick={applyClick}>Apply now <ExternalLink size={16}/></a><button className="secondary-btn apply-wide" onClick={()=>onSave(job.id)}>{savedIds.includes(job.id)?<BookmarkCheck size={16}/>:<Bookmark size={16}/>} {savedIds.includes(job.id)?"Saved":"Save job"}</button>{parseDeadline(job.deadline)&&!isExpired(job)&&<><a className="secondary-btn apply-wide" href={googleCalendarUrl(job)} target="_blank" rel="noreferrer"><CalendarDays size={16}/> Add to Google Calendar</a><button className="report-link" onClick={()=>downloadIcs(job)}>Apple / Outlook calendar (.ics file)</button></>}<div className="share-bar"><button onClick={share}><Share2 size={14}/> WhatsApp</button><a href={`https://t.me/share/url?url=${encodeURIComponent(jobUrl)}&text=${shareText}`} target="_blank" rel="noreferrer"><Send size={14}/> Telegram</a><a href={`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(jobUrl)}`} target="_blank" rel="noreferrer"><Link2 size={14}/> LinkedIn</a><button onClick={copyLink}><Copy size={14}/> Copy link</button></div><button className="report-link" onClick={report}><Flag size={13}/> Report this job</button><div className="apply-note"><ShieldCheck size={15}/> Apply links open on the employer's website. Verify details before sharing personal information.</div></aside></article><div className="mobile-apply-bar"><div><b>{job.title}</b><small>{job.company}{daysLeftLabel(job)?` · ${daysLeftLabel(job)}`:""}</small></div><a className="primary-btn" href={job.applyUrl} target="_blank" rel="noreferrer" onClick={applyClick}>Apply now</a></div>{similar.length>0&&<section className="similar-jobs"><div className="section-overline">KEEP EXPLORING</div><h2>Similar opportunities</h2><div className="similar-grid">{similar.map(j=><JobCard key={j.id} job={j} saved={savedIds.includes(j.id)} onSave={onSave}/>)}</div></section>}</main></Shell>;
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
  const [user,setUser]=useState(null);const [ready,setReady]=useState(false);const [allowed,setAllowed]=useState(false);const [jobs,setJobs]=useState([]);const [form,setForm]=useState(()=>{try{const d=JSON.parse(localStorage.getItem("pd-admin-draft")||"null");return d?{...EMPTY,...d}:EMPTY;}catch{return EMPTY;}});const [restored,setRestored]=useState(()=>{try{return !!localStorage.getItem("pd-admin-draft");}catch{return false;}});const [preview,setPreview]=useState(false);const [importText,setImportText]=useState("");const [importPaste,setImportPaste]=useState(false);const [importWarnings,setImportWarnings]=useState([]);const [importQueue,setImportQueue]=useState([]);const [sortBy,setSortBy]=useState("newest");const [editing,setEditing]=useState(null);const [busy,setBusy]=useState(false);const [message,setMessage]=useState("");const [error,setError]=useState("");const [filter,setFilter]=useState("all");const [adminPage,setAdminPage]=useState(1);const [search,setSearch]=useState("");const [pageSize,setPageSize]=useState(ADMIN_PAGE_SIZE);const [selected,setSelected]=useState([]);
  const navigate=useNavigate();
  useEffect(()=>onAuthStateChanged(auth,async u=>{
    if(!u){setUser(null);setAllowed(false);setReady(true);return;}
    let ok=false;
    try{const s=await getDoc(doc(db,"admins",u.uid));ok=s.exists()&&s.data()?.role==="admin";}catch(err){console.error("Admin check failed:",err);}
    if(!ok){try{await signOut(auth);}catch{}}
    setAllowed(ok);setUser(ok?u:null);setReady(true);
  }),[]);
  useEffect(()=>{if(!user||!allowed)return;return onSnapshot(query(collection(db,"jobs"),orderBy("createdAt","desc")),s=>setJobs(s.docs.map(d=>({id:d.id,...d.data()}))),e=>setError(e.message));},[user,allowed]);
  useEffect(()=>{
    if(!user||!allowed)return;
    const t=()=>jobs.filter(j=>j.status==="scheduled"&&j.publishAt?.toDate&&j.publishAt.toDate()<=new Date()).forEach(j=>updateDoc(doc(db,"jobs",j.id),{status:"published",updatedAt:serverTimestamp()}).catch(e=>console.error("Auto-publish failed:",e)));
    t();const id=setInterval(t,60000);return()=>clearInterval(id);
  },[jobs,user,allowed]);
  useEffect(()=>{setAdminPage(1);setSelected([]);},[filter,search,pageSize,sortBy]);
  // Autosave an unsaved new listing in this browser so a refresh does not lose it.
  useEffect(()=>{if(editing)return;try{if(form.title||form.company||form.description)localStorage.setItem("pd-admin-draft",JSON.stringify(form));else localStorage.removeItem("pd-admin-draft");}catch{}},[form,editing]);
  if(!ready)return <Shell dark={dark} toggleTheme={toggleTheme}><div className="loading">Checking administrator access…</div></Shell>;
  if(!user||!allowed)return <Navigate to="/login-admin" replace/>;
  const reset=()=>{setForm(EMPTY);setEditing(null);setRestored(false);try{localStorage.removeItem("pd-admin-draft");}catch{}};
  const updateForm=e=>setForm(v=>({...v,[e.target.name]:e.target.type==="checkbox"?e.target.checked:e.target.value}));
  async function save(e){e.preventDefault();setError("");setMessage("");if(!/^https?:\/\//i.test(form.applyUrl)){setError("Apply URL must begin with http:// or https://.");return;}setBusy(true);try{const data={...form,title:safeText(form.title),company:safeText(form.company),category:form.category==="Other"?(safeText(form.customCategory)||"Other"):form.category,deadline:safeText(form.deadline),applyUrl:safeText(form.applyUrl),updatedAt:serverTimestamp()};
delete data.customCategory;
if(form.status==="scheduled"){const when=new Date(form.publishAt);if(!form.publishAt||Number.isNaN(when.getTime())){setError("Choose the date and time to publish this job.");setBusy(false);return;}if(when<=new Date()){setError("Scheduled time must be in the future. Use Published to post immediately.");setBusy(false);return;}data.publishAt=Timestamp.fromDate(when);data.createdAt=data.publishAt;}else{data.publishAt=null;}if(editing){await updateDoc(doc(db,"jobs",editing),data);setMessage("Job updated successfully.");}else{await addDoc(collection(db,"jobs"),{...data,createdAt:serverTimestamp()});setMessage(form.status==="published"?"Job published successfully.":form.status==="scheduled"?`Job scheduled for ${dateTimeLabel(data.publishAt)}.`:"Job saved as draft.");}reset();}catch(e){setError(e.message);}finally{setBusy(false);}}
  async function setStatus(job,status){try{await updateDoc(doc(db,"jobs",job.id),{status,publishAt:null,...(status==="published"&&job.status==="scheduled"?{createdAt:serverTimestamp()}:{}),updatedAt:serverTimestamp()});setMessage(`"${job.title}" moved to ${status}.`);}catch(e){setError(e.message);}}
  async function feature(job){try{await updateDoc(doc(db,"jobs",job.id),{featured:!job.featured,updatedAt:serverTimestamp()});}catch(e){setError(e.message);}}
  async function remove(job){if(!confirm(`Permanently delete "${job.title}"?`))return;try{await deleteDoc(doc(db,"jobs",job.id));setMessage("Job deleted.");}catch(e){setError(e.message);}}
  async function duplicate(job){try{const copy=Object.fromEntries(Object.keys(EMPTY).map(k=>[k,job[k]??EMPTY[k]]));await addDoc(collection(db,"jobs"),{...copy,title:`${job.title} (Copy)`,status:"draft",publishAt:null,featured:false,views:0,applyClicks:0,createdAt:serverTimestamp(),updatedAt:serverTimestamp()});setMessage(`Duplicated "${job.title}" as a draft.`);}catch(e){setError(e.message);}}
  const toggleRow=id=>setSelected(v=>v.includes(id)?v.filter(x=>x!==id):[...v,id]);
  const togglePage=()=>setSelected(v=>pageRows.every(j=>v.includes(j.id))?v.filter(id=>!pageRows.some(j=>j.id===id)):[...new Set([...v,...pageRows.map(j=>j.id)])]);
  async function bulkStatus(ids,status,label){if(!ids.length)return;if(!confirm(`${label} ${ids.length} listing(s)?`))return;try{for(let i=0;i<ids.length;i+=400){const b=writeBatch(db);ids.slice(i,i+400).forEach(id=>b.update(doc(db,"jobs",id),{status,publishAt:null,updatedAt:serverTimestamp()}));await b.commit();}setMessage(`${ids.length} listing(s) moved to ${status}.`);setSelected([]);}catch(e){setError(e.message);}}
  async function bulkDelete(){if(!selected.length||!confirm(`Permanently delete ${selected.length} listing(s)? This cannot be undone.`))return;try{for(let i=0;i<selected.length;i+=400){const b=writeBatch(db);selected.slice(i,i+400).forEach(id=>b.delete(doc(db,"jobs",id)));await b.commit();}setMessage(`${selected.length} listing(s) deleted.`);setSelected([]);}catch(e){setError(e.message);}}
  function exportCsv(){const head=["Title","Company","Category","Location","Type","Salary","Deadline","Status","Views","Apply clicks","Posted"];const rows=filtered.map(j=>[j.title,j.company,j.category,j.location,j.type,j.salary,j.deadline,j.status,j.views||0,j.applyClicks||0,j.createdAt?.toDate?j.createdAt.toDate().toISOString().slice(0,10):""]);const csv=[head,...rows].map(r=>r.map(csvCell).join(",")).join("\n");const a=document.createElement("a");a.href=URL.createObjectURL(new Blob(["\ufeff"+csv],{type:"text/csv;charset=utf-8"}));a.download=`jobs-${new Date().toISOString().slice(0,10)}.csv`;a.click();URL.revokeObjectURL(a.href);}
  const expiredOpen=jobs.filter(j=>j.status==="published"&&isExpired(j));
  function loadImported(item,note){setEditing(null);setForm({...EMPTY,...item.form});setPreview(false);setRestored(false);setError("");if(note)setMessage(note);setTimeout(()=>document.getElementById("job-form")?.scrollIntoView({behavior:"smooth",block:"start"}),60);}
  function runImport(text){
    setError("");setMessage("");
    const res=parseJobText(text,{categories:CATEGORIES.slice(1),types:TYPES.slice(1)});
    setImportWarnings(res.warnings);
    if(!res.jobs.length){setImportQueue([]);setError("No job fields were found. Use lines like \"Title: …\" — click Download template to see the format.");return;}
    if(res.jobs.length===1){setImportQueue([]);loadImported(res.jobs[0],`Imported "${res.jobs[0].label}" into the form below. Review it, then press Save.`);}
    else{setImportQueue(res.jobs);setMessage(`${res.jobs.length} jobs found. Load one into the form, or save them all as drafts.`);}
  }
  async function onImportFile(e){const file=e.target.files?.[0];e.target.value="";if(!file)return;try{runImport(await file.text());}catch{setError("Could not read that file.");}}
  function downloadTemplate(){const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([JOB_IMPORT_TEMPLATE],{type:"text/plain;charset=utf-8"}));a.download="job-import-template.txt";a.click();URL.revokeObjectURL(a.href);}
  async function saveQueueDrafts(){
    const ready=importQueue.filter(i=>i.form.title&&i.form.company&&i.form.description&&i.form.applyUrl);
    const skipped=importQueue.length-ready.length;
    if(!ready.length){setError("None of these jobs has all required fields (title, company, description, apply URL).");return;}
    if(!confirm(`Save ${ready.length} job(s) as drafts?${skipped?` ${skipped} incomplete job(s) will be skipped.`:""}`))return;
    try{
      for(const {form:f} of ready){const data={...EMPTY,...f};delete data.customCategory;await addDoc(collection(db,"jobs"),{...data,title:safeText(data.title),company:safeText(data.company),applyUrl:safeText(data.applyUrl),category:f.category==="Other"?(safeText(f.customCategory)||"Other"):(f.category||"Other"),status:"draft",publishAt:null,views:0,applyClicks:0,createdAt:serverTimestamp(),updatedAt:serverTimestamp()});}
      setMessage(`${ready.length} job(s) saved as drafts${skipped?` (${skipped} skipped — incomplete)`:""}. Review and publish them from the list below.`);setImportQueue(importQueue.filter(i=>!ready.includes(i)));
    }catch(e){setError(e.message);}
  }
  function edit(job){setEditing(job.id);{const known=CATEGORIES.slice(1),cat=job.category||EMPTY.category,custom=!known.includes(cat);setForm({...Object.fromEntries(Object.keys(EMPTY).map(key=>[key,job[key]??EMPTY[key]])),category:custom?"Other":cat,customCategory:custom?cat:"",publishAt:toLocalInput(job.publishAt)});}window.scrollTo({top:0,behavior:"smooth"});}
  const q=search.trim().toLowerCase();const filtered=jobs.filter(j=>(filter==="all"||j.status===filter)&&(!q||[j.title,j.company,j.category,j.location].join(" ").toLowerCase().includes(q))).sort((a,b)=>sortBy==="views"?(b.views||0)-(a.views||0):sortBy==="applies"?(b.applyClicks||0)-(a.applyClicks||0):sortBy==="title"?String(a.title).localeCompare(String(b.title)):sortBy==="oldest"?dateValue(a.createdAt)-dateValue(b.createdAt):dateValue(b.createdAt)-dateValue(a.createdAt));
  const adminPages=Math.max(1,Math.ceil(filtered.length/pageSize));const currentPage=Math.min(adminPage,adminPages);const pageRows=filtered.slice((currentPage-1)*pageSize,currentPage*pageSize);
  const stats=[["Total jobs",jobs.length,BriefcaseBusiness],["Published",jobs.filter(j=>j.status==="published").length,CircleCheck],["Scheduled",jobs.filter(j=>j.status==="scheduled").length,Clock],["Drafts",jobs.filter(j=>j.status==="draft").length,Edit3],["Featured",jobs.filter(j=>j.featured).length,Star],["Total views",jobs.reduce((n,j)=>n+(j.views||0),0).toLocaleString("en-IN"),Eye],["Apply clicks",jobs.reduce((n,j)=>n+(j.applyClicks||0),0).toLocaleString("en-IN"),ExternalLink]];
  return <Shell dark={dark} toggleTheme={toggleTheme}><main className="dashboard-page"><div className="dashboard-top"><div><div className="eyebrow blue-eyebrow">PROJECTDUNIYA CONTROL ROOM</div><h1>Jobs <em>dashboard.</em></h1><p>Manage listings, publishing status and featured opportunities.</p></div><div className="dashboard-actions"><Link className="secondary-btn" to="/dashboard/analytics">My analytics</Link><button className="secondary-btn" onClick={async()=>{await signOut(auth);navigate("/login-admin");}}><LogOut size={15}/> Sign out</button></div></div><div className="stats-grid">{stats.map(([label,value,Icon])=><div className="stat-card" key={label}><span><Icon size={17}/></span><small>{label}</small><b>{value}</b></div>)}</div>{error&&<div className="form-error dashboard-alert">{error}</div>}{message&&<div className="form-success dashboard-alert">{message}</div>}<section className="admin-panel import-panel"><div className="panel-heading"><div><small>SAVE TIME</small><h2>Import job from a .txt file</h2></div><button className="secondary-btn" onClick={downloadTemplate}><Download size={15}/> Download template</button></div>
<p className="import-help">Fill the template, upload it, and every field in the form below is filled in for you. Nothing is posted until you press Save. Put several jobs in one file by separating them with a line containing <code>---</code>.</p>
<div className="import-actions"><label className="primary-btn import-file"><Upload size={15}/> Choose .txt file<input type="file" accept=".txt,text/plain" hidden onChange={onImportFile}/></label><button type="button" className="secondary-btn" onClick={()=>setImportPaste(v=>!v)}>{importPaste?"Hide paste box":"Paste text instead"}</button></div>
{importPaste&&<div className="import-paste"><textarea rows="8" value={importText} onChange={e=>setImportText(e.target.value)} placeholder={"Title: …\nCompany: …\nDescription:\n…"}/><button type="button" className="primary-btn" disabled={!importText.trim()} onClick={()=>runImport(importText)}>Fill the form</button></div>}
{importWarnings.length>0&&<ul className="import-warnings">{importWarnings.map((w,i)=><li key={i}>{w}</li>)}</ul>}
{importQueue.length>0&&<div className="import-queue"><div className="import-queue-head"><b>{importQueue.length} jobs ready</b><button className="secondary-btn" onClick={saveQueueDrafts}>Save all as drafts</button></div>{importQueue.map((item,i)=><div className="import-queue-row" key={i}><span><b>{item.label}</b><small>{item.company||"No company"}</small></span><button className="secondary-btn" onClick={()=>loadImported(item,`Loaded "${item.label}" into the form below.`)}>Load into form</button></div>)}</div>}
</section>
<section className="admin-panel" id="job-form"><div className="panel-heading"><div><small>{editing?"EDIT LISTING":"CREATE A LISTING"}</small><h2>{editing?"Update job details":"Add a new opportunity"}</h2></div>{editing&&<button className="secondary-btn" onClick={reset}>Cancel edit</button>}</div>{restored&&!editing&&<div className="draft-banner">Unsaved draft restored from your last session. <button type="button" onClick={reset}>Discard draft</button></div>}<form className="job-admin-form" onSubmit={save}><label>Job title *<input name="title" value={form.title} onChange={updateForm} required placeholder="e.g. Frontend Developer"/></label><label>Company *<input name="company" value={form.company} onChange={updateForm} required placeholder="Company name"/></label><label>Category<select name="category" value={form.category} onChange={updateForm}>{CATEGORIES.slice(1).map(c=><option key={c}>{c}</option>)}</select></label>{form.category==="Other"&&<label>Other category *<input type="text" name="customCategory" value={form.customCategory} onChange={updateForm} required placeholder="Type the category name"/></label>}<label>Job type<select name="type" value={form.type} onChange={updateForm}>{TYPES.slice(1).map(c=><option key={c}>{c}</option>)}</select></label><label>Location<input name="location" value={form.location} onChange={updateForm} placeholder="Remote / Kolkata / India"/></label><label>Salary / stipend<input name="salary" value={form.salary} onChange={updateForm} placeholder="e.g. ₹5–8 LPA"/></label><label>Experience / eligibility<input name="experience" value={form.experience} onChange={updateForm} placeholder="Fresher / 2–4 years"/></label><label>Application deadline<input type="text" name="deadline" value={form.deadline} onChange={updateForm} placeholder="e.g. 20 Dec 2026 or Open until filled"/></label><label>Apply URL *<input type="url" name="applyUrl" value={form.applyUrl} onChange={updateForm} required placeholder="https://company.com/careers"/></label><label>Company logo URL<input type="url" name="logoUrl" value={form.logoUrl} onChange={updateForm} placeholder="https://…"/></label><label className="full-span">Skills (comma separated)<input name="skills" value={form.skills} onChange={updateForm} placeholder="React, JavaScript, SQL"/></label><label className="full-span">Job description * <small className="field-hint">Formatting: ## Heading · - bullet · **bold**</small><textarea name="description" value={form.description} onChange={updateForm} rows="7" required placeholder="Responsibilities, requirements and benefits…"/></label><div className="full-span desc-tools"><button type="button" className="secondary-btn" onClick={()=>setPreview(v=>!v)}><Eye size={15}/> {preview?"Hide preview":"Preview description"}</button><span className="field-hint">{form.description.length.toLocaleString("en-IN")} characters</span></div>{preview&&<div className="full-span detail-description rich desc-preview"><RichText text={form.description}/></div>}<label className="full-span">Additional eligibility details <small className="field-hint">Shown on the job page · supports - bullets and **bold**</small><textarea name="eligibility" value={form.eligibility} onChange={updateForm} rows="4" placeholder="Degree, graduation year, age or other requirements"/></label><div className="admin-checks full-span"><label><input type="checkbox" name="featured" checked={!!form.featured} onChange={updateForm}/> Feature this job</label><label><input type="checkbox" name="remote" checked={!!form.remote} onChange={updateForm}/> Remote-friendly role</label><label>Status<select name="status" value={form.status} onChange={updateForm}><option value="draft">Draft</option><option value="published">Published</option><option value="scheduled">Scheduled (publish later)</option><option value="closed">Closed</option></select></label>{form.status==="scheduled"&&<label>Publish on *<input type="datetime-local" name="publishAt" value={form.publishAt} onChange={updateForm} required/></label>}</div><div className="form-actions full-span"><span>Only published jobs appear publicly. Drafts stay private; scheduled jobs go live automatically at the chosen time.</span><button className="primary-btn" disabled={busy}>{busy?"Saving…":editing?"Save changes":form.status==="scheduled"?"Schedule job":"Save job"}</button></div></form></section><section className="admin-panel"><div className="panel-heading listing-admin-head"><div><small>CONTENT MANAGEMENT</small><h2>All job listings <span>{jobs.length}</span></h2></div><select value={filter} onChange={e=>setFilter(e.target.value)}><option value="all">All statuses</option><option value="published">Published</option><option value="scheduled">Scheduled</option><option value="draft">Drafts</option><option value="closed">Closed</option></select></div><div className="admin-toolbar"><div className="admin-search"><Search size={15}/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search title, company, category…"/></div><select value={sortBy} onChange={e=>setSortBy(e.target.value)} title="Sort listings"><option value="newest">Newest first</option><option value="oldest">Oldest first</option><option value="views">Most viewed</option><option value="applies">Most apply clicks</option><option value="title">Title A–Z</option></select><select value={pageSize} onChange={e=>setPageSize(Number(e.target.value))} title="Rows per page">{[10,25,50].map(n=><option key={n} value={n}>{n} per page</option>)}</select><button className="secondary-btn" onClick={exportCsv} disabled={!filtered.length}><Download size={15}/> Export CSV</button>{expiredOpen.length>0&&<button className="secondary-btn" onClick={()=>bulkStatus(expiredOpen.map(j=>j.id),"closed","Close expired")}><CircleX size={15}/> Close {expiredOpen.length} expired</button>}</div>{selected.length>0&&<div className="bulk-bar"><b>{selected.length} selected</b><button onClick={()=>bulkStatus(selected,"published","Publish")}>Publish</button><button onClick={()=>bulkStatus(selected,"draft","Move to draft:")}>Unpublish</button><button onClick={()=>bulkStatus(selected,"closed","Close")}>Close</button><button className="danger" onClick={bulkDelete}>Delete</button><button onClick={()=>setSelected([])}>Clear</button></div>}
<div className="admin-table-wrap"><table className="admin-table"><thead><tr><th className="check-col"><input type="checkbox" aria-label="Select all on this page" checked={pageRows.length>0&&pageRows.every(j=>selected.includes(j.id))} onChange={togglePage}/></th><th>Opportunity</th><th>Status</th><th>Featured</th><th>Views / Applies</th><th>Updated / Goes live</th><th>Actions</th></tr></thead><tbody>{pageRows.map(j=><tr key={j.id} className={selected.includes(j.id)?"row-selected":""}><td className="check-col"><input type="checkbox" aria-label={`Select ${j.title}`} checked={selected.includes(j.id)} onChange={()=>toggleRow(j.id)}/></td><td><b>{j.title}</b><small>{j.company} · {j.location}{j.status==="published"&&isExpired(j)&&<em className="expired-tag">Deadline passed</em>}</small></td><td><span className={`status status-${j.status}`}>{j.status}</span></td><td>{j.featured?"Yes":"—"}</td><td>{(j.views||0).toLocaleString("en-IN")} / {(j.applyClicks||0).toLocaleString("en-IN")}</td><td>{j.status==="scheduled"?<>{dateTimeLabel(j.publishAt)}</>:dateLabel(j.updatedAt||j.createdAt)}</td><td><div className="table-actions"><button title="Edit" onClick={()=>edit(j)}><Edit3 size={15}/></button><button title="Duplicate as draft" onClick={()=>duplicate(j)}><Copy size={15}/></button><button title={j.featured?"Unfeature":"Feature"} onClick={()=>feature(j)}><Star size={15}/></button>{j.status!=="published"?<button title={j.status==="scheduled"?"Publish now":"Publish"} onClick={()=>setStatus(j,"published")}><Eye size={15}/></button>:<button title="Unpublish" onClick={()=>setStatus(j,"draft")}><EyeOff size={15}/></button>}{j.status!=="closed"&&<button title="Close job" onClick={()=>setStatus(j,"closed")}><CircleX size={15}/></button>}<button className="delete-action" title="Delete" onClick={()=>remove(j)}><Trash2 size={15}/></button></div></td></tr>)}</tbody></table>{filtered.length===0&&<div className="empty-table">No listings in this status.</div>}</div>{filtered.length>pageSize&&<div className="pagination admin-pagination"><button disabled={currentPage===1} onClick={()=>setAdminPage(currentPage-1)}><ArrowLeft size={15}/> Previous</button><span>Page <b>{currentPage}</b> of {adminPages} · {filtered.length} listings</span><button disabled={currentPage===adminPages} onClick={()=>setAdminPage(currentPage+1)}>Next <ArrowRight size={15}/></button></div>}</section></main></Shell>;
}

function App() {
  const [dark,toggleTheme]=useTheme();const [jobs,setJobs]=useState([]);const [loaded,setLoaded]=useState(false);const [savedIds,setSavedIds]=useState(()=>{try{return JSON.parse(localStorage.getItem("pd-saved-jobs")||"[]");}catch{return[];}});
  const [published,setPublished]=useState([]);const [due,setDue]=useState([]);const [tick,setTick]=useState(0);const [ready,setReady]=useState({p:false,d:false});
  useEffect(()=>{const q=query(collection(db,"jobs"),where("status","==","published"),orderBy("createdAt","desc"));return onSnapshot(q,s=>{setPublished(s.docs.map(d=>({id:d.id,...d.data()})));setReady(r=>({...r,p:true}));},e=>{console.error("Job listings could not be loaded:",e);setReady(r=>({...r,p:true}));});},[]);
  useEffect(()=>{const id=setInterval(()=>setTick(t=>t+1),60000);return()=>clearInterval(id);},[]);
  // Scheduled jobs whose publish time has passed. A 60s margin keeps the query valid if the visitor's clock runs slightly fast.
  useEffect(()=>{const q=query(collection(db,"jobs"),where("status","==","scheduled"),where("publishAt","<=",Timestamp.fromMillis(Date.now()-60000)),orderBy("publishAt","desc"));return onSnapshot(q,s=>{setDue(s.docs.map(d=>({id:d.id,...d.data()})));setReady(r=>({...r,d:true}));},e=>{console.error("Scheduled jobs could not be loaded:",e);setReady(r=>({...r,d:true}));});},[tick]);
  useEffect(()=>{const seen=new Set(published.map(j=>j.id));setJobs([...published,...due.filter(j=>!seen.has(j.id))].sort((a,b)=>dateValue(b.createdAt)-dateValue(a.createdAt)));setLoaded(ready.p&&ready.d);},[published,due,ready]);
  useEffect(()=>localStorage.setItem("pd-saved-jobs",JSON.stringify(savedIds)),[savedIds]);
  const onSave=id=>setSavedIds(old=>old.includes(id)?old.filter(x=>x!==id):[...old,id]);
  const common={dark,toggleTheme};
  return <><ScrollToTop/><JobsOffer/><Routes><Route path="/" element={<Home jobs={jobs} loaded={loaded} savedIds={savedIds} onSave={onSave} {...common}/>}/><Route path="/jobs" element={<Home jobs={jobs} loaded={loaded} savedIds={savedIds} onSave={onSave} {...common}/>}/><Route path="/career-resources" element={<CareerResources {...common}/>}/><Route path="/saved" element={<SavedPage jobs={jobs} savedIds={savedIds} onSave={onSave} {...common}/>}/><Route path="/jobs/:slug/:id" element={<JobDetail jobs={jobs} loaded={loaded} savedIds={savedIds} onSave={onSave} {...common}/>}/><Route path="/job/:id" element={<JobDetail jobs={jobs} loaded={loaded} savedIds={savedIds} onSave={onSave} {...common}/>}/><Route path="/login-admin" element={<AdminLogin {...common}/>}/><Route path="/dashboard" element={<AdminDashboard {...common}/>}/><Route path="/dashboard/analytics" element={<Suspense fallback={<Shell {...common}><main className="dashboard-page"><div className="loading">Loading analytics…</div></main></Shell>}><Analytics Shell={Shell} {...common}/></Suspense>}/><Route path="/admin" element={<Navigate to="/login-admin" replace/>}/><Route path="/openings" element={<Navigate to="/jobs" replace/>}/><Route path="/career-network" element={<Navigate to="/career-resources" replace/>}/><Route path="*" element={<Shell {...common}><main className="inner-page"><div className="empty-state"><h2>Page not found</h2><Link className="primary-btn" to="/">Back to jobs</Link></div></main></Shell>}/></Routes></>;
}
export default App;