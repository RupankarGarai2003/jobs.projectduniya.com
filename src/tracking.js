// Visitor analytics: one view and one apply click per job, per browser, per day.
// Events go to Firestore "jobViews" / "jobApplies". Signed-in admins and obvious bots are skipped.
import { doc, increment, serverTimestamp, setDoc, updateDoc } from "firebase/firestore";
import { auth, db } from "./firebase";

const BOT = /bot|crawl|spider|slurp|preview|headless|lighthouse|facebookexternalhit|whatsapp\//i;
const memory = new Map();
const store = {
  get(key) { try { return localStorage.getItem(key) ?? memory.get(key) ?? null; } catch { return memory.get(key) ?? null; } },
  set(key, value) { memory.set(key, value); try { localStorage.setItem(key, value); } catch {} }
};

const today = () => new Date().toLocaleDateString("en-CA"); // YYYY-MM-DD, visitor's local day

function visitorId() {
  let id = store.get("pd-visitor");
  if (!id) {
    id = (crypto.randomUUID?.() || `${Date.now()}-${Math.random()}`).replace(/[^a-z0-9]/gi, "").slice(0, 32);
    store.set("pd-visitor", id);
  }
  return id;
}

// Captured once, when the site first loads, before in-app navigation.
const entryReferrer = (() => {
  try {
    const source = new URLSearchParams(location.search).get("utm_source");
    if (source) return source.slice(0, 100);
    const host = document.referrer ? new URL(document.referrer).hostname : "";
    return host && host !== location.hostname ? host.slice(0, 100) : "";
  } catch { return ""; }
})();

const device = () => {
  const ua = navigator.userAgent;
  if (/ipad|tablet|android(?!.*mobile)/i.test(ua)) return "Tablet";
  return /mobi|iphone|android/i.test(ua) ? "Mobile" : "Desktop";
};

let geoRequest;
const geo = () => geoRequest ||= fetch("/api/geo")
  .then(r => r.ok ? r.json() : {})
  .catch(() => ({}));

async function isHuman() {
  if (navigator.webdriver || BOT.test(navigator.userAgent)) return false;
  await auth.authStateReady();
  return !auth.currentUser;
}

const pending = new Map();
// Creates the day's event once. Resolves to the document id, or null if nothing should be tracked.
function record(collectionName, counterField, jobId) {
  const day = today();
  const id = `${jobId}_${day}_${visitorId()}`;
  const key = `pd-${collectionName}-${id}`;
  if (pending.has(key)) return pending.get(key);
  const task = (async () => {
    if (!(await isHuman())) return null;
    if (store.get(key) !== null) return id;
    const { country = "", city = "" } = await geo();
    try {
      await setDoc(doc(db, collectionName, id), {
        jobId, ts: serverTimestamp(), country, city,
        device: device(), referrer: entryReferrer, seconds: 0
      });
    } catch (err) {
      console.warn("Analytics event not saved:", err.code || err.message);
    }
    store.set(key, "0");
    updateDoc(doc(db, "jobs", jobId), { [counterField]: increment(1) }).catch(() => {});
    return id;
  })().catch(err => { console.warn("Analytics event not saved:", err.code || err.message); return null; });
  pending.set(key, task);
  task.finally(() => pending.delete(key));
  return task;
}

export const trackApply = jobId => { record("jobApplies", "applyClicks", jobId); };

// Records a view and measures visible time on the page. Returns a cleanup function.
export function trackView(jobId) {
  const request = record("jobViews", "views", jobId);
  let since = document.visibilityState === "visible" ? Date.now() : null;
  let unsaved = 0;

  const flush = async () => {
    if (since !== null) { unsaved += Date.now() - since; since = Date.now(); }
    const whole = Math.floor(unsaved / 1000);
    if (whole < 1) return;
    unsaved -= whole * 1000;
    const id = await request;
    if (!id) return;
    const key = `pd-jobViews-${id}`;
    const previous = Number(store.get(key)) || 0;
    const total = Math.min(previous + whole, 3600);
    if (total <= previous) return;
    store.set(key, String(total));
    updateDoc(doc(db, "jobViews", id), { seconds: total }).catch(() => {});
  };
  const onVisibility = () => {
    if (document.visibilityState === "visible") since = Date.now();
    else { flush(); since = null; }
  };
  document.addEventListener("visibilitychange", onVisibility);
  const timer = setInterval(flush, 30000);
  return () => {
    clearInterval(timer);
    document.removeEventListener("visibilitychange", onVisibility);
    flush();
  };
}
