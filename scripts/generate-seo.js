import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const DIST = path.join(ROOT, "dist");
const SITE = "https://jobs.projectduniya.com";

function loadEnvFile() {
  const file = path.join(ROOT, ".env");
  if (!fs.existsSync(file)) return;
  for (const line of fs.readFileSync(file, "utf8").split(/\r?\n/)) {
    const match = line.match(/^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
    if (match && !process.env[match[1]]) process.env[match[1]] = match[2].replace(/^["']|["']$/g, "");
  }
}
const slug = value => String(value || "").toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "job";
const decode = value => {
  if (!value) return "";
  if (value.stringValue !== undefined) return value.stringValue;
  if (value.integerValue !== undefined) return Number(value.integerValue);
  if (value.doubleValue !== undefined) return Number(value.doubleValue);
  if (value.booleanValue !== undefined) return value.booleanValue;
  if (value.timestampValue !== undefined) return value.timestampValue;
  if (value.arrayValue) return (value.arrayValue.values || []).map(decode);
  if (value.mapValue) return Object.fromEntries(Object.entries(value.mapValue.fields || {}).map(([k,v]) => [k,decode(v)]));
  return "";
};
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const desc = s => String(s || "").replace(/<[^>]*>/g," ").replace(/\s+/g," ").trim().slice(0,300);
function pageHtml({title,description,url,structuredData}) {
  const json = JSON.stringify(structuredData).replace(/</g,"\\u003c");
  let template = fs.readFileSync(path.join(DIST,"index.html"),"utf8");
  template = template.replace(/<title>[\s\S]*?<\/title>/i,"").replace(/<meta[^>]+(?:name="description"|property="og:[^"]+"|name="twitter:[^"]+"|name="robots")[^>]*>/gi,"").replace(/<link[^>]+rel="canonical"[^>]*>/i,"");
  const tags = `<title>${esc(title)}</title><meta name="description" content="${esc(description)}"/>
<link rel="canonical" href="${esc(url)}"/><meta name="robots" content="index,follow,max-image-preview:large"/>
<meta property="og:type" content="website"/><meta property="og:site_name" content="ProjectDuniya Jobs"/><meta property="og:title" content="${esc(title)}"/><meta property="og:description" content="${esc(description)}"/><meta property="og:url" content="${esc(url)}"/>
<meta name="twitter:card" content="summary"/><meta name="twitter:title" content="${esc(title)}"/><meta name="twitter:description" content="${esc(description)}"/>
<script type="application/ld+json">${json}</script>`;
  return template.replace("</head>",`${tags}</head>`);
}
async function fetchPublishedJobs() {
  const apiKey = process.env.VITE_FIREBASE_API_KEY;
  const projectId = process.env.VITE_FIREBASE_PROJECT_ID;
  if (!apiKey || !projectId) {
    console.warn("SEO build: Firebase env values not found. Static routes will be indexed; dynamic job pages will be added on the next build after .env is configured.");
    return [];
  }
  const endpoint = `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents:runQuery?key=${encodeURIComponent(apiKey)}`;
  const response = await fetch(endpoint, {
    method: "POST",
    headers: {"Content-Type":"application/json"},
    body: JSON.stringify({structuredQuery:{
      from:[{collectionId:"jobs"}],
      where:{fieldFilter:{field:{fieldPath:"status"},op:"EQUAL",value:{stringValue:"published"}}},
      orderBy:[{field:{fieldPath:"createdAt"},direction:"DESCENDING"}],
      limit:500
    }})
  });
  if (!response.ok) throw new Error(`Firestore SEO query failed (${response.status}): ${await response.text()}`);
  const rows = await response.json();
  return rows.filter(r=>r.document).map(r=>{
    const doc=r.document, fields=doc.fields||{};
    const data=Object.fromEntries(Object.entries(fields).map(([k,v])=>[k,decode(v)]));
    return {id:doc.name.split("/").pop(),...data};
  }).filter(j=>j.title && j.company);
}
loadEnvFile();
const staticPages = [
  {path:"/", title:"ProjectDuniya Jobs | Latest Jobs, Internships & Fresher Careers", description:"Discover the latest job openings, internships and fresher opportunities in India. Search by role, company, category and location on ProjectDuniya Jobs.", type:"WebSite"},
  {path:"/jobs", title:"Latest Jobs in India | Jobs & Internships | ProjectDuniya", description:"Browse the latest jobs, fresher openings and internships in India. Find opportunities by job category, location and employment type.", type:"CollectionPage"},
  {path:"/career-resources", title:"Career Resources, Free Tools & Guides | ProjectDuniya", description:"Prepare for your next opportunity with ProjectDuniya career resources, learning guides, practical projects and free online tools.", type:"CollectionPage"},
  {path:"/saved", title:"Saved Jobs | ProjectDuniya Jobs", description:"Review your saved job opportunities on ProjectDuniya Jobs.", type:"WebPage"}
];
const urls=[];
for (const p of staticPages) {
  const url=SITE+p.path;
  const schema=p.type==="WebSite"?{"@context":"https://schema.org","@type":"WebSite","name":"ProjectDuniya Jobs","url":SITE,"publisher":{"@type":"Organization","name":"ProjectDuniya","url":"https://projectduniya.com"},"potentialAction":{"@type":"SearchAction","target":SITE+"/jobs?q={search_term_string}","query-input":"required name=search_term_string"}}:{"@context":"https://schema.org","@type":p.type,"name":p.title,"description":p.description,"url":url,"isPartOf":{"@type":"WebSite","name":"ProjectDuniya Jobs","url":SITE}};
  const file=p.path==="/"?path.join(DIST,"index.html"):path.join(DIST,p.path.slice(1),"index.html");
  fs.mkdirSync(path.dirname(file),{recursive:true});
  fs.writeFileSync(file,pageHtml({title:p.title,description:p.description,url,structuredData:schema}));
  urls.push({loc:url,lastmod:new Date().toISOString().slice(0,10),changefreq:p.path==="/jobs"?"daily":"weekly",priority:p.path==="/"?"1.0":p.path==="/jobs"?"0.9":"0.6"});
}
let jobs=[];
try { jobs=await fetchPublishedJobs(); }
catch(e) { console.error("SEO job-page generation warning:",e.message); }
for (const job of jobs) {
  const url=`${SITE}/jobs/${slug(job.title)}/${job.id}`;
  const description=desc(`${job.title} at ${job.company}. ${job.location||"India"}. ${job.type||"Employment"} opportunity. ${job.description||""}`);
  const datePosted=job.createdAt || new Date().toISOString();
  const schema={"@context":"https://schema.org","@type":"JobPosting","title":job.title,"description":job.description||description,"datePosted":datePosted,"employmentType":({"Full-time":"FULL_TIME","Part-time":"PART_TIME","Internship":"INTERN","Contract":"CONTRACTOR","Freelance":"CONTRACTOR"}[job.type]||"OTHER"),"hiringOrganization":{"@type":"Organization","name":job.company,"sameAs":job.companyUrl||undefined,"logo":job.logoUrl||undefined},"identifier":{"@type":"PropertyValue","name":"ProjectDuniya Jobs","value":job.id},"jobLocation":job.remote?undefined:{"@type":"Place","address":{"@type":"PostalAddress","addressLocality":job.location||undefined,"addressCountry":"IN"}},"jobLocationType":job.remote?"TELECOMMUTE":undefined,"validThrough":(()=>{const d=job.deadline?new Date(job.deadline):null;return d&&!Number.isNaN(d.getTime())?d.toISOString():undefined;})()};
  const title=`${job.title} at ${job.company} | ProjectDuniya Jobs`;
  const file=path.join(DIST,"jobs",slug(job.title),job.id,"index.html");
  fs.mkdirSync(path.dirname(file),{recursive:true});
  fs.writeFileSync(file,pageHtml({title,description,url,structuredData:schema}));
  urls.push({loc:url,lastmod:new Date().toISOString().slice(0,10),changefreq:"daily",priority:"0.8"});
}
const sitemap=`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map(u=>`  <url><loc>${esc(u.loc)}</loc><lastmod>${u.lastmod}</lastmod><changefreq>${u.changefreq}</changefreq><priority>${u.priority}</priority></url>`).join("\n")}\n</urlset>\n`;
fs.writeFileSync(path.join(DIST,"sitemap.xml"),sitemap);
fs.writeFileSync(path.join(DIST,"robots.txt"),"User-agent: *\nAllow: /\nDisallow: /dashboard\nDisallow: /login-admin\nDisallow: /admin\nSitemap: "+SITE+"/sitemap.xml\n");
console.log(`SEO generation complete: ${staticPages.length} static pages and ${jobs.length} published job pages in sitemap.`);
