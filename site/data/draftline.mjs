// The shared example dataset for every docs demo, Playground pattern and workflow page.
// The records live in draftline.json; dashboard numbers are never stored, they are computed here
// from the deals so a page can't show a figure the records don't support.
//
//   import { loadDraftline } from "/data/draftline.mjs";
//   const data = await loadDraftline();   // records + data.metrics + data.mediaUrl()
//
// In Node (tests, scripts) read the JSON yourself and call withMetrics(record).

const OPEN = new Set(["Active", "Pending", "Under contract", "Coming soon"]);
const COMMISSION_PENDING = new Set(["Pending", "Under contract"]);
const DAY = 86400000;

const day = (iso) => Date.parse(`${iso.slice(0, 10)}T00:00:00Z`);

/** Dashboard figures derived from the deals and their documents. */
export function deriveMetrics(data) {
  const today = day(data.demoDate);
  const open = data.deals.filter((d) => OPEN.has(d.status));
  const closingsIn30Days = open.filter((d) => {
    if (!d.closingDate) return false;
    const away = (day(d.closingDate) - today) / DAY;
    return away >= 0 && away <= 30;
  });
  const reviewDocs = data.deals.flatMap((d) => d.documents.filter((x) => x.state === "In review"));
  const reviewDrafts = data.deals.flatMap((d) => (d.thread ?? []).filter((t) => t.state === "In review"));
  return {
    pipeline: open.reduce((sum, d) => sum + d.value, 0),
    closingsIn30Days: closingsIn30Days.length,
    commissionPending: Math.round(
      data.deals
        .filter((d) => COMMISSION_PENDING.has(d.status))
        .reduce((sum, d) => sum + d.value * d.commissionRate, 0),
    ),
    reviewQueue: reviewDocs.length + reviewDrafts.length,
  };
}

/** The record plus its derived metrics. */
export function withMetrics(data) {
  return { ...data, metrics: deriveMetrics(data) };
}

/** "2 hours ago", relative to the fixed demo moment (09:00 UTC on the demo date). */
export function relativeTime(iso, data, locale) {
  const now = day(data.demoDate) + 9 * 3600000;
  const minutes = Math.round((Date.parse(iso) - now) / 60000);
  const rtf = new Intl.RelativeTimeFormat(locale, { numeric: "auto" });
  const abs = Math.abs(minutes);
  if (abs < 60) return rtf.format(minutes, "minute");
  if (abs < 1440) return rtf.format(Math.round(minutes / 60), "hour");
  return rtf.format(Math.round(minutes / 1440), "day");
}

/** Resolve a "media/..." path from the record to a URL that works from any page depth. */
export function mediaUrl(path, base = import.meta.url) {
  return new URL(`../${path}`, base).href;
}

/** Fetch draftline.json next to this module and return it with metrics and URL helpers. */
export async function loadDraftline(url = new URL("./draftline.json", import.meta.url)) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Could not load the example data (${response.status}).`);
  const data = withMetrics(await response.json());
  return { ...data, mediaUrl: (path) => mediaUrl(path, url) };
}
