// Returns the visitor's approximate country/city from Vercel's edge headers. No IP is read or stored.
export default function handler(req, res) {
  const text = (v) => {
    try { return decodeURIComponent(String(v || "")).slice(0, 80); } catch { return ""; }
  };
  res.setHeader("Cache-Control", "private, no-store");
  res.status(200).json({
    country: text(req.headers["x-vercel-ip-country"]).slice(0, 2),
    city: text(req.headers["x-vercel-ip-city"])
  });
}
