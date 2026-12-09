const SITE = "https://jobs.projectduniya.com";

const slug = (value = "") =>
  String(value).toLowerCase().normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "job";

const decode = (value) => {
  if (!value) return null;
  if (value.stringValue !== undefined) return value.stringValue;
  if (value.integerValue !== undefined) return Number(value.integerValue);
  if (value.doubleValue !== undefined) return Number(value.doubleValue);
  if (value.booleanValue !== undefined) return value.booleanValue;
  if (value.timestampValue !== undefined) return value.timestampValue;
  if (value.arrayValue) return (value.arrayValue.values || []).map(decode);
  if (value.mapValue) return Object.fromEntries(
    Object.entries(value.mapValue.fields || {}).map(([key, item]) => [key, decode(item)])
  );
  return null;
};

const xmlEscape = (value) => String(value ?? "").replace(/[<>&'"]/g, (char) => ({
  "<": "&lt;", ">": "&gt;", "&": "&amp;", "'": "&apos;", '"': "&quot;"
}[char]));

const asDate = (value) => {
  if (!value) return new Date().toISOString().slice(0, 10);
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? new Date().toISOString().slice(0, 10) : date.toISOString().slice(0, 10);
};

export default async function handler(req, res) {
  if (req.method !== "GET" && req.method !== "HEAD") {
    res.setHeader("Allow", "GET, HEAD");
    return res.status(405).send("Method not allowed");
  }

  const projectId = process.env.VITE_FIREBASE_PROJECT_ID;
  const apiKey = process.env.VITE_FIREBASE_API_KEY;
  if (!projectId || !apiKey) {
    return res.status(500).send("Sitemap configuration is missing. Set VITE_FIREBASE_PROJECT_ID and VITE_FIREBASE_API_KEY in Vercel.");
  }

  try {
    const endpoint = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/databases/(default)/documents:runQuery?key=${encodeURIComponent(apiKey)}`;
    const jobs = [];
    const pageSize = 500;
    let offset = 0;

    // Firestore rules can safely evaluate this query because it explicitly
    // restricts results to published jobs only.
    while (true) {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          structuredQuery: {
            from: [{ collectionId: "jobs" }],
            where: {
              fieldFilter: {
                field: { fieldPath: "status" },
                op: "EQUAL",
                value: { stringValue: "published" }
              }
            },
            orderBy: [{ field: { fieldPath: "createdAt" }, direction: "DESCENDING" }],
            limit: pageSize,
            offset
          }
        })
      });

      if (!response.ok) {
        const detail = await response.text();
        throw new Error(`Firestore returned ${response.status}: ${detail.slice(0, 500)}`);
      }

      const rows = await response.json();
      const documents = rows.filter((row) => row.document).map((row) => {
        const document = row.document;
        const data = Object.fromEntries(
          Object.entries(document.fields || {}).map(([key, value]) => [key, decode(value)])
        );
        return { id: document.name.split("/").pop(), ...data };
      }).filter((job) => job.id && job.title && job.company && job.status === "published");

      jobs.push(...documents);
      if (rows.length < pageSize) break;
      offset += pageSize;
      if (offset >= 10000) break; // Keep one sitemap response bounded.
    }

    const staticUrls = [
      { loc: `${SITE}/`, priority: "1.0", changefreq: "daily" },
      { loc: `${SITE}/jobs`, priority: "0.9", changefreq: "daily" },
      { loc: `${SITE}/career-resources`, priority: "0.7", changefreq: "weekly" }
    ];

    const jobUrls = jobs.map((job) => ({
      loc: `${SITE}/jobs/${slug(job.title)}/${encodeURIComponent(job.id)}`,
      lastmod: asDate(job.updatedAt || job.createdAt),
      priority: "0.8",
      changefreq: "daily"
    }));

    const entries = [...staticUrls, ...jobUrls].map((item) =>
      `<url><loc>${xmlEscape(item.loc)}</loc>${item.lastmod ? `<lastmod>${item.lastmod}</lastmod>` : ""}<changefreq>${item.changefreq}</changefreq><priority>${item.priority}</priority></url>`
    ).join("");

    const sitemap = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${entries}</urlset>`;
    res.setHeader("Content-Type", "application/xml; charset=utf-8");
    res.setHeader("Cache-Control", "public, s-maxage=60, stale-while-revalidate=30");
    res.setHeader("X-Sitemap-Published-Jobs", String(jobs.length));
    if (req.method === "HEAD") return res.status(200).end();
    return res.status(200).send(sitemap);
  } catch (error) {
    console.error("Dynamic sitemap generation failed:", error);
    res.setHeader("Content-Type", "text/plain; charset=utf-8");
    res.setHeader("Cache-Control", "no-store");
    return res.status(500).send("Unable to generate sitemap from published jobs. Check the Vercel function logs and Firestore read rules.");
  }
}
