import { useEffect, useRef } from "react";
import { useLocation } from "react-router-dom";
import "./offer.css";

// Edit these values for the next offer. Keep them the same as on the blog and main website.
const CONFIG = {
  name: "New Year offer",
  code: "NEWYEAR50",
  percent: 50,
  start: "2026-12-25T00:00:00+05:30",
  end: "2027-01-07T23:59:59+05:30",
  repeatHours: 6,
  expiredDays: 7,
  whatsapp: "918391808784",
};

const HTML = `<dialog class="ofr" id="pd-offer" aria-labelledby="ofr-title" autofocus>
  <button type="button" class="ofr__close" aria-label="Close offer">&times;</button>
  <div class="ofr__top">
    <p class="ofr__status" data-ofr="status"></p>
    <p class="ofr__big">50%<span>OFF</span></p>
    <h2 id="ofr-title" data-ofr="title"></h2>
    <p data-ofr="text"></p>
  </div>
  <div class="ofr__stub">
    <div class="ofr__timer" data-ofr="timer" aria-hidden="true">
      <span><b data-t="d">00</b>days</span><span><b data-t="h">00</b>hours</span><span><b data-t="m">00</b>min</span><span><b data-t="s">00</b>sec</span>
    </div>
    <button type="button" class="ofr__code" data-ofr="copy">
      <strong>NEWYEAR50</strong><small>Tap to copy</small>
    </button>
    <a class="ofr__wa" data-ofr="wa" href="https://wa.me/918391808784" target="_blank" rel="noopener"></a>
    <nav class="ofr__svc" aria-label="Our services">
      <a href="https://www.projectduniya.com/services/final-year-academic-projects?utm_source=jobs.projectduniya.com&utm_medium=popup&utm_campaign=newyear">Final year projects</a>
      <a href="https://www.projectduniya.com/services/data-analysis-ai-projects?utm_source=jobs.projectduniya.com&utm_medium=popup&utm_campaign=newyear">Data and AI</a>
      <a href="https://www.projectduniya.com/services/programming-debugging-projects?utm_source=jobs.projectduniya.com&utm_medium=popup&utm_campaign=newyear">Programming</a>
    </nav>
    <a class="ofr__site" href="https://www.projectduniya.com/?utm_source=jobs.projectduniya.com&utm_medium=popup&utm_campaign=newyear">Visit projectduniya.com</a>
    <p class="ofr__fine" data-ofr="fine"></p>
  </div>
</dialog>
<button type="button" class="ofr-fab" id="pd-offer-open" aria-haspopup="dialog" hidden>
  <span aria-hidden="true">🎁</span><span data-ofr="fab">Offer</span>
</button>`;
const markup = { __html: HTML };

// Test any stage with ?pd_offer=soon, ?pd_offer=live or ?pd_offer=expired
function start_offer(root) {
  const c = CONFIG;
  const box = root.querySelector("#pd-offer");
  const fab = root.querySelector("#pd-offer-open");
  let dead = false;
  if (typeof box.showModal !== "function") return;
  var start = Date.parse(c.start), end = Date.parse(c.end);
  var hide = end + Number(c.expiredDays) * 864e5;
  var preview = (location.search.match(/[?&]pd_offer=(soon|live|expired)/) || [])[1];
  var KEY = 'pdOffer:' + c.code + ':' + c.start;
  var phase, timer, later;

  function get(sel) { return root.querySelector('[data-ofr="' + sel + '"]'); }
  function set(sel, v) { get(sel).textContent = v; }
  function now() { return Date.now(); }
  function currentPhase() { return preview || (now() < start ? 'soon' : now() <= end ? 'live' : 'expired'); }
  function read() { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } }
  function remember() {
    if (preview) return;
    try { localStorage.setItem(KEY, JSON.stringify({ phase: phase, at: now() })); } catch (e) {}
  }
  function day(ms) {
    return new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Kolkata' }).format(ms);
  }

  function paint() {
    phase = currentPhase();
    var off = c.percent + '% off';
    var copy = {
      soon: { status: 'Coming soon', title: 'For every project from ' + day(start),
        text: c.name + ': every academic and technical project, plus a free project consultation.',
        wa: 'Remind me on WhatsApp', msg: 'Hi ProjectDuniya, please remind me when the ' + c.code + ' offer starts.',
        fine: 'Valid ' + day(start) + ' to ' + day(end) + ' on every order.', fab: 'Offer soon' },
      live: { status: 'Live now', title: 'For every project, live now',
        text: c.name + ': every academic and technical project, plus a free project consultation.',
        wa: 'Claim offer on WhatsApp', msg: 'Hi ProjectDuniya, I want to claim ' + off + ' with code ' + c.code + '.',
        fine: 'Ends ' + day(end) + ', 11:59 pm IST. Valid on every order.', fab: c.percent + '% off' },
      expired: { status: 'Expired', title: 'This offer has ended',
        text: 'The ' + c.name + ' closed on ' + day(end) + '. You can still message us for a quote on your project.',
        wa: 'Ask for a quote on WhatsApp', msg: 'Hi ProjectDuniya, I would like a quote for my project.',
        fine: 'Code ' + c.code + ' is no longer valid.', fab: 'Offer ended' }
    }[phase];
    ['status', 'title', 'text', 'fine', 'fab', 'wa'].forEach(function (k) { set(k, copy[k]); });
    get('wa').href = 'https://wa.me/' + c.whatsapp + '?text=' + encodeURIComponent(copy.msg);
    box.setAttribute('data-phase', phase);
    fab.setAttribute('data-phase', phase);
    get('copy').disabled = phase === 'expired';
    get('timer').hidden = phase === 'expired';
    tick();
  }

  function tick() {
    if (currentPhase() !== phase) { paint(); return; } // stage changed while the page was open
    var left = Math.max(0, Math.floor(((phase === 'soon' ? start : end) - now()) / 1000));
    var v = { d: Math.floor(left / 86400), h: Math.floor(left / 3600) % 24, m: Math.floor(left / 60) % 60, s: left % 60 };
    Object.keys(v).forEach(function (k) {
      box.querySelector('[data-t="' + k + '"]').textContent = (v[k] < 10 ? '0' : '') + v[k];
    });
  }

  function open() {
    if (box.open || (!preview && now() > hide)) return;
    if (document.querySelector('dialog[open]')) { schedule(30000); return; } // don't cover an open image
    clearTimeout(later);
    paint();
    box.showModal();
    box.setAttribute('tabindex', '-1');
    box.focus(); // no focus ring on the close button
    fab.hidden = true;
    timer = setInterval(tick, 1000);
  }

  function schedule(ms) { clearTimeout(later); later = setTimeout(open, Math.max(0, ms)); }

  // Show at once for a new visitor or a new stage; otherwise wait out the repeat gap.
  function queue() {
    var s = read(), p = currentPhase();
    if (s.phase !== p) schedule(1500);
    else if (p !== 'expired') {
      var repeat = s.at + c.repeatHours * 36e5 - now();
      var change = (p === 'soon' ? start : end) - now() + 1000; // next stage starts sooner than the repeat
      schedule(Math.max(1500, Math.min(repeat, change)));
    }
  }

  box.addEventListener('close', function () {
    if (dead) return;
    clearInterval(timer);
    remember();
    fab.hidden = false;
    queue();
  });
  box.querySelector('.ofr__close').addEventListener('click', function () { box.close(); });
  box.addEventListener('click', function (e) { if (e.target === box) box.close(); });
  fab.addEventListener('click', open);
  get('wa').addEventListener('click', remember);

  get('copy').addEventListener('click', function () {
    var label = this.querySelector('small');
    function done(msg) { label.textContent = msg; setTimeout(function () { label.textContent = 'Tap to copy'; }, 2000); }
    if (!navigator.clipboard) { done('Press and hold to copy'); return; }
    navigator.clipboard.writeText(c.code).then(function () { done('Copied'); }, function () { done('Press and hold to copy'); });
  });

  if (preview || now() <= hide) {
  paint();
  fab.hidden = false;
  if (preview) schedule(200); else queue();
  }

  return () => {
    dead = true;
    clearTimeout(later);
    clearInterval(timer);
    if (box.open) box.close();
  };
}

function OfferBox() {
  const root = useRef(null);
  useEffect(() => start_offer(root.current), []);
  return <div ref={root} dangerouslySetInnerHTML={markup} />;
}

export default function JobsOffer() {
  const { pathname } = useLocation();
  const admin = ["/dashboard", "/login-admin", "/admin"].some((p) => pathname.startsWith(p));
  return admin ? null : <OfferBox />;
}
