// Parses a plain-text job file ("Field: value" lines) into admin-form objects.
// Pure functions - no Firebase or React here, so the format is easy to test.

export const JOB_IMPORT_TEMPLATE = `Title: Multi-Tasking Staff (MTS)
Company: Goa Staff Selection Commission (GSSC)
Category: Government Jobs
Job Type: Full-time
Location: Various Government Departments, Goa, India
Salary: Pay Level 1 (7th CPC)
Experience: 10th Pass / Relevant ITI + At least 1 year of prescribed work experience
Deadline: 04 January 2027
Apply URL: https://gssc.goa.gov.in/
Logo URL:
Skills: Office Administration, Multitasking, Basic Computer Knowledge, Record Keeping
Featured: yes
Remote: no
Status: draft
Publish At:
Description:
Write the full job description here. It can run over many lines.

## Key responsibilities
- First responsibility
- Second responsibility

Applications must be submitted **online** before the last date.
Eligibility:
Essential qualification: Class 10 pass or relevant ITI.
- Age limit: 45 years, with applicable relaxations
- Knowledge of the local language is desirable
`;

const ALIASES = {
  title: ["title", "job title", "post name", "position"],
  company: ["company", "company name", "organization", "organisation", "employer"],
  category: ["category", "job category"],
  location: ["location", "job location", "place"],
  type: ["type", "job type", "employment type"],
  salary: ["salary", "stipend", "pay", "salary stipend"],
  experience: ["experience", "experience eligibility", "qualification"],
  eligibility: ["eligibility", "additional eligibility", "additional eligibility details", "eligibility details"],
  deadline: ["deadline", "application deadline", "last date", "closing date", "apply by"],
  applyUrl: ["apply url", "apply link", "application link", "url", "link"],
  logoUrl: ["logo", "logo url", "company logo", "company logo url"],
  skills: ["skills", "skill", "key skills"],
  featured: ["featured", "feature"],
  remote: ["remote", "remote friendly"],
  status: ["status"],
  publishAt: ["publish at", "publish on", "schedule", "schedule at", "scheduled for"],
  description: ["description", "job description", "about this opportunity"],
};
const norm = k => k.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const LOOKUP = new Map(Object.entries(ALIASES).flatMap(([field, names]) => names.map(n => [n, field])));
const MULTILINE = new Set(["description", "eligibility", "skills"]);
const KEY_RE = /^\s*([A-Za-z][A-Za-z0-9 /&_.()-]{0,40}?)\s*[:：]\s*(.*)$/;
const YES = /^(yes|y|true|1|on)$/i;
const STATUSES = ["draft", "published", "scheduled", "closed"];

const pad = n => String(n).padStart(2, "0");
const toLocalInput = d => `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;

function splitJobs(text) {
  const jobs = [];
  let cur = null, field = null;
  const begin = () => { cur = {}; jobs.push(cur); field = null; };
  for (const line of text.split("\n")) {
    if (/^\s*([-=*_])\1{2,}\s*$/.test(line)) { cur = null; field = null; continue; }   // --- separates jobs
    const m = line.match(KEY_RE);
    const key = m && LOOKUP.get(norm(m[1]));
    if (key) {
      if (!cur || (key === "title" && cur.title)) begin();
      field = key;
      cur[key] = cur[key] ? `${cur[key]}\n${m[2].trim()}` : m[2].trim();
      continue;
    }
    if (!cur || !field) continue;
    if (MULTILINE.has(field)) cur[field] += `\n${line.replace(/\s+$/, "")}`;
    else if (line.trim()) cur[field] += ` ${line.trim()}`;
  }
  return jobs;
}

export function parseJobText(raw, { categories, types }) {
  const text = String(raw || "").replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
  const warnings = [];
  const jobs = splitJobs(text).map((f, i) => {
    Object.keys(f).forEach(k => { f[k] = f[k].replace(/\n{3,}/g, "\n\n").trim(); });
    const label = f.title ? `"${f.title}"` : `Job ${i + 1}`;
    const warn = msg => warnings.push(`${label}: ${msg}`);
    const form = {};

    ["title", "company", "location", "salary", "experience", "deadline", "applyUrl", "logoUrl", "description", "eligibility"]
      .forEach(k => { if (f[k] !== undefined) form[k] = f[k]; });

    if (f.category) {
      const hit = categories.find(c => c.toLowerCase() === f.category.toLowerCase());
      form.category = hit || "Other";
      form.customCategory = hit && hit !== "Other" ? "" : (hit ? "" : f.category);
    }
    if (f.type) {
      const hit = types.find(t => t.toLowerCase() === f.type.toLowerCase());
      if (hit) form.type = hit; else warn(`Job type "${f.type}" is not one of ${types.join(", ")} - left as Full-time.`);
    }
    if (f.skills) form.skills = f.skills.split(/[\n,;|]+/).map(s => s.replace(/^\s*[-•*]\s*/, "").trim()).filter(Boolean).join(", ");
    if (f.featured !== undefined) form.featured = YES.test(f.featured.trim());
    if (f.remote !== undefined) form.remote = YES.test(f.remote.trim());

    let status = f.status ? f.status.trim().toLowerCase() : "";
    if (status && !STATUSES.includes(status)) { warn(`Status "${f.status}" is not valid - set to draft.`); status = "draft"; }
    if (f.publishAt) {
      const d = new Date(f.publishAt);
      if (Number.isNaN(d.getTime())) warn(`Publish At "${f.publishAt}" is not a valid date - ignored.`);
      else { form.publishAt = toLocalInput(d); if (!status || status === "draft") status = "scheduled"; }
    }
    form.status = status || "draft";
    if (form.status === "scheduled" && !form.publishAt) { warn("Status is scheduled but Publish At is missing - set to draft."); form.status = "draft"; }

    if (form.applyUrl && !/^https?:\/\//i.test(form.applyUrl)) warn("Apply URL should start with http:// or https://.");
    ["title", "company", "applyUrl", "description"].forEach(k => { if (!form[k]) warn(`${k === "applyUrl" ? "Apply URL" : k} is missing - fill it in before saving.`); });
    return { label: f.title || `Job ${i + 1}`, company: f.company || "", form };
  });
  return { jobs, warnings };
}
