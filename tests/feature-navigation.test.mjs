import assert from "node:assert/strict";
import fs from "node:fs/promises";
import test from "node:test";
import { buildFeatureNavigation } from "../scripts/feature-navigation.mjs";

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
