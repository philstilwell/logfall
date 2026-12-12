import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import fs from "node:fs/promises";
import test from "node:test";
import { readSitemapDates } from "../scripts/sitemap.mjs";

const base = "https://logfall.com/";
const read = (path) => fs.readFile(new URL(`../${path}`, import.meta.url), "utf8");

test("every public page requests the matching versions of its stylesheets", async () => {
  const pages = readSitemapDates(await read("sitemap.xml"), base);
  const styles = new Map();
  for (const file of ["styles.css", "map/logfall-map.css", "assets/features/three-tier.css"]) {
    const version = createHash("sha256").update(await read(file)).digest("hex").slice(0, 12);
    styles.set(file, `${base}${file}?v=${version}`);
  }
  const missing = "missing/nested/page/";
  for (const path of [...pages.keys(), missing]) {
    const html = await read(path === missing ? "404.html" : path + "index.html");
    const links = [...html.matchAll(/<link rel="stylesheet" href="([^"]+)"/g)];
    const actual = links.map(([, href]) => new URL(href, base + path).href);
    const expected = [styles.get("styles.css")];
    if (path === "map/") expected.push(styles.get("map/logfall-map.css"));
    if (path.startsWith("features/")) expected.push(styles.get("assets/features/three-tier.css"));
    assert.deepEqual(actual.sort(), expected.sort(), path);
  }
});
