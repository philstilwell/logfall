import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import fs from "node:fs/promises";
import test from "node:test";
import { buildFeatureNavigation } from "../scripts/feature-navigation.mjs";

test("the case index and every article request the current stylesheet version", async () => {
  const root = new URL("../", import.meta.url);
  const css = new URL("assets/features/three-tier.css", root);
  const version = createHash("sha256").update(await fs.readFile(css)).digest("hex").slice(0, 12);
  const articles = JSON.parse(await fs.readFile(new URL("data/features.json", root), "utf8"));
  for (const path of ["features/", ...articles.map(article => `features/${article.slug}/`)]) {
    const page = new URL(path + "index.html", root);
    const html = await fs.readFile(page, "utf8");
    const links = [...html.matchAll(/href="([^"]*three-tier\.css[^"]*)"/g)];
    assert.deepEqual(links.map(([, href]) => new URL(href, page).href), [`${css.href}?v=${version}`], path);
  }
});

test("every published main heading has exactly one menu item, in reading order", async () => {
  const features = JSON.parse(await fs.readFile(new URL("../data/features.json", import.meta.url), "utf8"));
  for (const feature of features) {
    const html = await fs.readFile(new URL(`../site/features/${feature.slug}.html`, import.meta.url), "utf8");
    const headings = [...html.matchAll(/<h3\b([^>]*)>/g)];
    const expected = headings.map(([, attributes]) => attributes.match(/\bid="([^"]+)"/)[1]);
    const actual = [...buildFeatureNavigation(html).matchAll(/href="#([^"]+)"/g)].map(([, id]) => id);
    assert.deepEqual(actual, expected, feature.slug);
    assert.equal(new Set(actual).size, actual.length, feature.slug);
    const allIds = [...html.matchAll(/\bid="([^"]+)"/g)].map(([, id]) => id);
    for (const id of actual) assert.equal(allIds.filter((value) => value === id).length, 1);
    assert.doesNotMatch(html, /<nav\b/, "Do not maintain a second menu in article sources");
  }
});

test("a newly added section appears automatically; smaller subheadings do not", () => {
  const html = '<h3 class="section-title" id="limits-heading" data-nav-label="Limits">Limits</h3>';
  const added = html + '<h4>Supporting detail</h4><h3 class="section-title" id="repair-heading" data-nav-label="Better argument">A better version</h3>';
  assert.equal((buildFeatureNavigation(html).match(/<a /g) || []).length, 1);
  assert.equal((buildFeatureNavigation(added).match(/<a /g) || []).length, 2);
  assert.match(buildFeatureNavigation(added), /href="#repair-heading">Better argument<\/a>/);
  assert.doesNotMatch(buildFeatureNavigation(added), /Supporting detail/);
});

test("missing anchors, missing labels, and duplicate heading anchors fail the build", () => {
  assert.throws(() => buildFeatureNavigation('<h3 class="section-title">Limits</h3>'), /stable ID/);
  assert.throws(() => buildFeatureNavigation('<h3 class="section-title" id="limits-heading">Limits</h3>'), /data-nav-label/);
  const heading = '<h3 class="section-title" id="limits-heading" data-nav-label="Limits">Limits</h3>';
  assert.throws(() => buildFeatureNavigation(heading + heading), /unique/);
});

test("HTML entities in concise labels remain readable and escaped", () => {
  const html = "<h3 id='evidence-heading' data-nav-label='Evidence &amp; limits' class='section-title'>Evidence and limits</h3>";
  assert.match(buildFeatureNavigation(html), /Evidence &amp; limits/);
  assert.doesNotMatch(buildFeatureNavigation(html), /&amp;amp;/);
});

test("every case has a visible verdict, two readings, and feedback for every choice", async () => {
  const articles = JSON.parse(await fs.readFile(new URL("../data/features.json", import.meta.url), "utf8"));
  for (const article of articles) {
    const html = await fs.readFile(new URL("../site/features/" + article.slug + ".html", import.meta.url), "utf8");
    const attrs = (pattern) => Array.from(html.matchAll(pattern), m => m[1]);
    const ids = attrs(/\bid="([^"]+)"/g);
    assert.equal(ids.length, new Set(ids).size, article.slug);
    assert.equal(article.layout, "three-tier", article.slug);
    assert.deepEqual([article.image.width, article.image.height], [1024, 1536]);
    const links = [...buildFeatureNavigation(html).matchAll(/href="#([^"]+)">([^<]+)<\/a>/g)];
    assert.deepEqual(links.map(m => m.slice(1)), [
      ["case-heading", "See it"], ["reasoning-heading", "Understand it"], ["evidence-heading", "Investigate it"],
    ], article.slug);
    const beforeReadings = html.split("<details")[0];
    assert.deepEqual(attrs(/<span class="level-number">(\d+)<\/span>/g), ["01", "02", "03"], article.slug);
    assert.match(beforeReadings, /<h3 [^>]*id="case-heading"[^>]*><span class="level-number">01<\/span><span>See it<\/span><\/h3>\s*<div class="poster-sheet">/, article.slug);
    assert.ok(beforeReadings.includes('src="../../' + article.image.path + '"'), article.slug);
    assert.match(beforeReadings, /<a [^>]*download=/);
    assert.match(beforeReadings, /<dialog\b/);
    assert.deepEqual(attrs(/<a class="poster-home" href="([^"]+)"/g),
      ["https://logfall.com/", "https://logfall.com/"], article.slug);
    assert.deepEqual(attrs(/<details class="case-level" id="([^"]+)">/g), ["reasoning","evidence"], article.slug);
    assert.deepEqual(attrs(/<input type="radio" name="record" value="([^"]+)"/g), ["a","b","c"], article.slug);
    assert.deepEqual(attrs(/<p data-answer="([^"]+)">/g), ["a","b","c"], article.slug);
    assert.equal(attrs(/<input type="radio" name="record" value="([abc])" data-correct>/g).length, 1, article.slug);
    assert.match(html, /<div class="case-feedback" role="status" aria-atomic="true">/);
    assert.match(html, /<strong class="case-correct">.* Correct<\/strong>/);
    assert.match(html, /<strong class="case-incorrect">.* Incorrect<\/strong>/);
    assert.match(html, /<dl class="case-compare">/);
    assert.match(html, /<p class="case-finding"><strong>What follows<\/strong>/);
    assert.match(html, /class="feature-suspect-claim"/);
  }
});
