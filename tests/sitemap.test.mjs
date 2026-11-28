import assert from "node:assert/strict";
import test from "node:test";
import { readSitemapDates, recordPageChange } from "../scripts/sitemap.mjs";

test("a later rebuild preserves unchanged dates and dates only changed or new pages", () => {
  const dates = readSitemapDates(`<urlset>
    <url><loc>https://logfall.com/</loc><lastmod>2026-11-01</lastmod></url>
    <url><loc>https://logfall.com/features/old/</loc><lastmod>2026-11-02</lastmod></url>
  </urlset>`, "https://logfall.com/");
  recordPageChange(dates, "index.html", "home", "home", "2026-11-27");
  recordPageChange(dates, "features/old/index.html", "old", "revised", "2026-11-27");
  recordPageChange(dates, "features/new/index.html", null, "new", "2026-11-27");
  recordPageChange(dates, "404.html", "old", "new", "2026-11-27");
  assert.deepEqual([...dates], [["", "2026-11-01"], ["features/old/", "2026-11-27"], ["features/new/", "2026-11-27"]]);
  recordPageChange(dates, "features/old/index.html", "revised", "revised", "2026-11-28");
  assert.equal(dates.get("features/old/"), "2026-11-27");
});

test("unknown modification dates are omitted rather than invented", () => {
  const dates = readSitemapDates('<url><loc>https://logfall.com/about/</loc></url>', "https://logfall.com/");
  recordPageChange(dates, "about/index.html", "unchanged", "unchanged", "2026-11-27");
  assert.equal(dates.get("about/"), "");
});
