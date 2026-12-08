import { createContext, useContext, useEffect } from "react";
import { Link, useLocation } from "react-router-dom";
import { ArrowUpRight, Send, FileText, PenLine, BookOpen, Wrench, GraduationCap, MessageCircle, Bookmark } from "lucide-react";

export const Ctx = createContext({});
export const SITE = "https://jobs.projectduniya.com";
export const MAIN = "https://www.projectduniya.com", BLOG = "https://blogs.projectduniya.com", TOOLS = "https://tools.projectduniya.com", TG = "https://t.me/HiringAlertt";
export const WA = "https://wa.me/918391808784?text=" + encodeURIComponent("Hi ProjectDuniya, I need help with my resume / job application.");
export const categories = ["All", "Software", "Internship", "Engineering", "Sales", "Marketing", "Other"];
export const prettyDate = v => v?.toDate ? v.toDate().toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "Recently added";
export const u = (url, c) => url.includes("wa.me") || url.includes("t.me") ? url : `${url}${url.includes("?") ? "&" : "?"}utm_source=jobs.projectduniya.com&utm_medium=jobs&utm_campaign=${c}`;

export function useSEO(title, desc, ld) {
  useEffect(() => {
    document.title = title;
    const m = document.querySelector('meta[name="description"]'); if (m && desc) m.content = desc;
    document.getElementById("ld")?.remove();
    if (ld) { const s = document.createElement("script"); s.id = "ld"; s.type = "application/ld+json"; s.text = JSON.stringify(ld); document.head.appendChild(s); }
    return () => document.getElementById("ld")?.remove();
  }, [title, desc, JSON.stringify(ld)]);
}

const PROMOS = {
  resume: { icon: FileText, tag: "Free AI tool", t: "Check your resume with AI", d: "Instant strengths, gaps and fixes before you apply.", url: TOOLS + "/tools/resume-analyzer" },
  cover: { icon: PenLine, tag: "Free AI tool", t: "Write a cover letter in seconds", d: "Personalised for the exact job you're applying to.", url: TOOLS + "/tools/cover-letter-generator" },
  docs: { icon: Wrench, tag: "Free tool", t: "Compress photos, merge PDFs", d: "Beat application-form upload limits in one click.", url: TOOLS + "/tools/image-compressor" },
  roadmap: { icon: BookOpen, tag: "ProjectDuniya Blog", t: "IT job roadmap for freshers", d: "A step-by-step plan from graduation to first offer.", url: BLOG + "/index.php/2026/11/15/how-to-get-an-it-job-after-graduation-in-2027-a-complete-roadmap-for-freshers/" },
  help: { icon: GraduationCap, tag: "ProjectDuniya", t: "Resume & application help", d: "First-time users: 40% off + a free resume checkup.", url: MAIN + "/contact" },
  tg: { icon: Send, tag: "Telegram", t: "Daily job alerts", d: "Join the Hiring Alert channel and never miss an opening.", url: TG },
  projects: { icon: GraduationCap, tag: "Students", t: "Need a final-year project?", d: "Ideas, coding help and viva prep for students.", url: MAIN + "/services" },
};
export function PromoCard({ k, c = "jobs" }) {
  const p = PROMOS[k], I = p.icon;
  return <a className="promo-card" href={u(p.url, c + "_" + k)} target="_blank" rel="noopener"><span className="promo-ic"><I size={18} /></span><span><small>{p.tag}</small><b>{p.t}</b><em>{p.d}</em></span><ArrowUpRight size={16} className="go" /></a>;
}
export const Side = ({ keys, c }) => <aside className="side">{keys.map(k => <PromoCard key={k} k={k} c={c} />)}</aside>;

function NetBar() {
  return <div className="netbar"><div className="netbar-in"><a href={u(MAIN, "netbar")}>← projectduniya.com</a><span><a href={u(BLOG, "netbar")}>Blogs</a><a href={u(TOOLS, "netbar")}>Free Tools</a><a href={u(MAIN + "/services", "netbar")}>Services</a><a href={WA} target="_blank" rel="noopener">WhatsApp</a></span></div></div>;
}
function Header() {
  const { user } = useContext(Ctx);
  return <header className="topbar"><Link className="brand" to="/"><span className="brand-mark">PD</span><span>ProjectDuniya <small>JOBS</small></span></Link>
    <nav><Link to="/">Find Jobs</Link><a href={u(TOOLS + "/tools/resume-analyzer", "header")} target="_blank" rel="noopener">Resume Tools</a><a href={u(BLOG + "/index.php/category/career-guides/", "header")} target="_blank" rel="noopener">Career Blog</a>
      <Link to="/saved" className="nav-saved"><Bookmark size={14} />Saved</Link>{user ? <Link to="/saved" className="nav-cta">My account</Link> : <Link to="/login" className="nav-cta">Sign in</Link>}</nav></header>;
}
function CrossPromo() {
  const cards = [["Free Tools", "64+ free tools: resume analyzer, PDF, image & more.", TOOLS, "tools"], ["Career Blog", "Guides, project ideas and interview-ready tutorials.", BLOG, "blogs"], ["Project & Resume Help", "Final-year projects, coding help and resume support.", MAIN + "/services", "services"]];
  return <section className="crosspromo"><div className="container"><div className="eyebrow">MORE FROM PROJECTDUNIYA</div><h2>Everything you need to get hired</h2>
    <div className="cp-grid">{cards.map(([t, d, url, k]) => <a key={k} href={u(url, "crosspromo_" + k)} target="_blank" rel="noopener"><b>{t} <ArrowUpRight size={15} /></b><span>{d}</span></a>)}</div>
    <a className="tg-bar" href={TG} target="_blank" rel="noopener"><Send size={18} /> Get new job alerts on Telegram — join @HiringAlertt</a></div></section>;
}
export function Shell({ children }) {
  const admin = useLocation().pathname.startsWith("/admin");
  const col = (h, items) => <div><h4>{h}</h4>{items.map(([t, url]) => <a key={t} href={u(url, "footer")} target="_blank" rel="noopener">{t}</a>)}</div>;
  return <><NetBar /><Header />{children}{!admin && <CrossPromo />}
    <footer className="site-footer"><div className="foot-grid"><div><b>ProjectDuniya Jobs</b><p>Jobs, internships and fresher openings, curated by the ProjectDuniya team. We never charge candidates — never pay anyone for a job.</p><a href={WA} target="_blank" rel="noopener"><MessageCircle size={14} /> WhatsApp us</a></div>
      {col("ProjectDuniya", [["Main site", MAIN], ["Services", MAIN + "/services"], ["Project ideas", MAIN + "/project-ideas"], ["Contact", MAIN + "/contact"]])}
      {col("Free Tools", [["Resume Analyzer", TOOLS + "/tools/resume-analyzer"], ["Cover Letter", TOOLS + "/tools/cover-letter-generator"], ["PDF Merger", TOOLS + "/tools/pdf-merger"], ["All tools", TOOLS]])}
      {col("Blogs", [["Career guides", BLOG + "/index.php/category/career-guides/"], ["Project ideas", BLOG + "/index.php/category/project-ideas/"], ["Programming", BLOG + "/index.php/category/programming/"]])}</div>
      <div className="copy">© {new Date().getFullYear()} ProjectDuniya · Always verify an employer before sharing personal documents. <a href={MAIN + "/privacy"}>Privacy</a> · <a href={MAIN + "/terms"}>Terms</a></div></footer></>;
}
