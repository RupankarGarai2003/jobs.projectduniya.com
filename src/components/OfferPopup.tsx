"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { ArrowRight, Check, Copy, Gift, Sparkles, X } from "lucide-react";
import { siteConfig } from "@/lib/site";
import { trackEvent } from "@/lib/analytics";

/**
 * Seasonal offer popup.
 *  - Opens automatically on a visitor's first visit (after a short delay).
 *  - When closed (X, "Maybe later", Esc, backdrop or CTA) it comes back automatically
 *    `offer.reopenAfterHours` (6) hours later - on the next page load or while the tab is open.
 *  - A floating "Offer" button lets visitors reopen it at any time.
 *  - Only active between offer.startsAt and offer.endsAt. Add ?offer=preview to any URL to test.
 * All copy and dates are edited in src/lib/site.ts (siteConfig.offer).
 */

const offer = siteConfig.offer;
const REOPEN_MS = offer.reopenAfterHours * 60 * 60 * 1000;
const STORAGE_KEY = `pd_offer_${offer.id}_closed_at`;
const FIRST_OPEN_DELAY_MS = 1500;
const CHECK_EVERY_MS = 30_000;

function readClosedAt(): number | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    const n = raw ? Number(raw) : NaN;
    return Number.isFinite(n) ? n : null;
  } catch {
    return null;
  }
}

function writeClosedAt(ts: number) {
  try {
    window.localStorage.setItem(STORAGE_KEY, String(ts));
  } catch {
    /* storage blocked (private mode) - the in-memory copy still works for this tab */
  }
}

const OfferPopup = () => {
  const pathname = usePathname();
  const [available, setAvailable] = useState(false);
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  const openRef = useRef(false);
  const pathRef = useRef(pathname);
  const closedAtRef = useRef<number | null>(null);
  const openerRef = useRef<HTMLElement | null>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    pathRef.current = pathname;
  }, [pathname]);

  const show = useCallback((trigger: "auto" | "button") => {
    if (openRef.current) return;
    openerRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    openRef.current = true;
    setOpen(true);
    trackEvent("offer_popup_open", { trigger, offer_id: offer.id, page_path: pathRef.current });
  }, []);

  const hide = useCallback((reason: string) => {
    if (!openRef.current) return;
    openRef.current = false;
    setOpen(false);
    setCopied(false);
    const now = Date.now();
    closedAtRef.current = now;
    writeClosedAt(now);
    trackEvent("offer_popup_close", { reason, offer_id: offer.id, page_path: pathRef.current });
    openerRef.current?.focus?.();
  }, []);

  // Availability + automatic (first visit / every 6 hours) opening.
  useEffect(() => {
    if (!offer.enabled) return;

    const preview = new URLSearchParams(window.location.search).get("offer") === "preview";
    if (preview) {
      try {
        window.localStorage.removeItem(STORAGE_KEY);
      } catch {
        /* ignore */
      }
    } else {
      closedAtRef.current = readClosedAt();
    }

    const start = Date.parse(offer.startsAt);
    const end = Date.parse(offer.endsAt);
    const isLive = () => preview || (Date.now() >= start && Date.now() <= end);

    const syncAvailability = () => {
      const live = isLive();
      setAvailable(live);
      if (!live && openRef.current) {
        openRef.current = false;
        setOpen(false);
      }
      return live;
    };

    const tick = () => {
      if (!syncAvailability() || openRef.current) return;
      // Don't interrupt someone who is filling in the contact form; the Offer button stays available.
      if (pathRef.current.startsWith("/contact")) return;
      const closedAt = closedAtRef.current;
      if (closedAt === null || Date.now() - closedAt >= REOPEN_MS) show("auto");
    };

    const t0 = window.setTimeout(syncAvailability, 0);
    const t1 = window.setTimeout(tick, FIRST_OPEN_DELAY_MS);
    const interval = window.setInterval(tick, CHECK_EVERY_MS);
    const onVisible = () => {
      if (document.visibilityState === "visible") tick();
    };
    document.addEventListener("visibilitychange", onVisible);

    return () => {
      window.clearTimeout(t0);
      window.clearTimeout(t1);
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [show]);

  // While open: lock page scroll, focus the close button, handle Esc and keep Tab inside the dialog.
  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        hide("escape");
        return;
      }
      if (e.key !== "Tab" || !dialogRef.current) return;
      const focusable = dialogRef.current.querySelectorAll<HTMLElement>("a[href], button:not([disabled])");
      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener("keydown", onKey);
    };
  }, [open, hide]);

  const copyCode = async () => {
    try {
      await navigator.clipboard.writeText(offer.code);
      setCopied(true);
      trackEvent("offer_code_copy", { offer_id: offer.id });
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      /* clipboard unavailable - the code is still visible to type */
    }
  };

  if (!offer.enabled || !available) return null;

  const whatsappHref = `${siteConfig.whatsapp}?text=${encodeURIComponent(offer.whatsappMessage)}`;

  return (
    <>
      {!open && (
        <button
          type="button"
          onClick={() => show("button")}
          aria-haspopup="dialog"
          aria-label={`View the ${offer.badge} offer`}
          className="fixed bottom-6 left-4 z-50 flex items-center gap-2 rounded-full bg-gradient-to-r from-indigo-600 to-violet-600 px-5 py-3 text-sm font-semibold text-white shadow-lg transition-transform hover:scale-105 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
        >
          <span className="relative flex h-5 w-5 items-center justify-center" aria-hidden="true">
            <span className="absolute inline-flex h-full w-full rounded-full bg-amber-300/60 motion-safe:animate-ping" />
            <Gift className="relative h-5 w-5 text-amber-300" />
          </span>
          Offer
        </button>
      )}

      {open && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) hide("backdrop");
          }}
        >
          <div
            ref={dialogRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="offer-title"
            aria-describedby="offer-desc"
            className="relative max-h-[92vh] w-full max-w-md overflow-y-auto rounded-3xl bg-card text-card-foreground shadow-2xl motion-safe:animate-fade-in-up"
          >
            <button
              ref={closeRef}
              type="button"
              onClick={() => hide("close_button")}
              aria-label="Close offer"
              className="absolute right-3 top-3 z-10 rounded-full bg-white/15 p-2 text-white transition hover:bg-white/30 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>

            <div className="relative overflow-hidden bg-gradient-to-br from-indigo-600 via-violet-600 to-indigo-700 px-6 pb-8 pt-8 text-center text-white">
              <div className="absolute -left-10 -top-10 h-40 w-40 rounded-full bg-white/10 blur-2xl" aria-hidden="true" />
              <div className="absolute -bottom-12 -right-8 h-44 w-44 rounded-full bg-sky-300/20 blur-2xl" aria-hidden="true" />
              <span className="relative inline-flex items-center gap-2 rounded-full border border-white/25 bg-white/15 px-4 py-1.5 text-xs font-semibold uppercase tracking-wider">
                <Sparkles className="h-4 w-4 text-amber-300" aria-hidden="true" />
                {offer.badge}
              </span>
              <h2 id="offer-title" className="relative mt-4 text-xl font-bold leading-snug sm:text-2xl">
                {offer.headline}
              </h2>
              <p className="relative mt-3 text-5xl font-extrabold tracking-tight text-amber-300">{offer.highlight}</p>
              <p id="offer-desc" className="relative mt-1 text-sm text-white/90">
                {offer.subline}
              </p>
              <p className="relative mt-3 inline-block rounded-full bg-black/20 px-3 py-1 text-xs font-medium">
                Valid {offer.dateLabel}
              </p>
            </div>

            <div className="px-6 pb-6 pt-5">
              <ul className="space-y-2.5">
                {offer.perks.map((perk) => (
                  <li key={perk} className="flex items-start gap-2.5 text-sm text-foreground">
                    <Check className="mt-0.5 h-4 w-4 flex-shrink-0 text-secondary" aria-hidden="true" />
                    {perk}
                  </li>
                ))}
              </ul>

              <div className="mt-5 flex items-center justify-between gap-3 rounded-xl border-2 border-dashed border-primary/40 bg-accent px-4 py-3">
                <div>
                  <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">Offer code</p>
                  <p className="text-lg font-bold tracking-widest text-primary">{offer.code}</p>
                </div>
                <button
                  type="button"
                  onClick={copyCode}
                  className="inline-flex items-center gap-1.5 rounded-full bg-primary px-4 py-2 text-xs font-semibold text-white transition hover:opacity-90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                >
                  {copied ? <Check className="h-4 w-4" aria-hidden="true" /> : <Copy className="h-4 w-4" aria-hidden="true" />}
                  {copied ? "Copied" : "Copy"}
                </button>
              </div>

              <a
                href={whatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                data-track="offer_cta_click"
                onClick={() => hide("cta")}
                className="group mt-5 flex w-full items-center justify-center gap-2 rounded-full bg-[#128C7E] px-6 py-3.5 text-sm font-semibold text-white shadow-md transition hover:-translate-y-0.5 hover:shadow-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#128C7E]"
              >
                Claim on WhatsApp
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" aria-hidden="true" />
              </a>
              <button
                type="button"
                onClick={() => hide("maybe_later")}
                className="mt-2 w-full rounded-full py-2.5 text-sm font-medium text-muted-foreground transition hover:text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
              >
                Maybe later
              </button>
              <p className="mt-2 text-center text-[11px] leading-relaxed text-muted-foreground">{offer.terms}</p>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default OfferPopup;
