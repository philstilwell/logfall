# LogFall Workflow

## Standard Edit Flow

1. Inspect the relevant source file in `data/`, `scripts/`, or `site/`.
2. Make source-level changes.
3. Rebuild:

```bash
node scripts/build.mjs
```

4. Spot-check generated HTML with `rg` or a browser.
5. Commit and push to `main`.

GitHub Pages serves logfall.com from the root of `main`. Verify publication with the Pages deployment and the “Verify live publication” check. Cloudflare provides DNS and Web Analytics. The duplicate Worker is retired and disconnected from GitHub.

## Common Tasks

### Add or Revise a Fallacy

- Add new manual entries in `data/supplemental_fallacies.json`.
- Adjust families, categories, aliases, and editorial data in `data/editorial_overrides.json`.
- Add rationality/practice content in `data/rationality_enrichment.json` when needed.
- Add or update the poster caption in `data/poster_captions.json`.
- In `data/fallacy_guides.json`, use the entry’s URL name as the key. Write a `response` to its specific example and choose two other entries for `compare`. Review the response whenever the example changes. Optional fields include `title` (without the site name), `description`, `aliases`, `boundary`, `contrast` and dictionary `references`. The workbook and quiz bank keep their original source data.
- For website-only changes to the guides, run `node scripts/build.mjs --site-only` so the index and comparison pages stay in sync.
- Rebuild with `node scripts/build.mjs`.

### Update Case Studies

- Prefer source-backed entries in `data/case_study_library.json`.
- Keep case studies directly connected to the fallacy being taught.
- Rebuild with `node scripts/build.mjs`.

### Update Poster Captions

- Edit `data/poster_captions.json`.
- Captions should identify concrete visual elements, name what is being inferred, and explain the contrast between what is visible and what is not justified.
- Rebuild with `node scripts/build.mjs`.

### Update Comic Illustrations

- Each fallacy's reviewed comic is mapped by slug in `data/comic_illustrations.json`.
- Import a reviewed local collection with `python3 scripts/import_comics.py /path/to/LOGFALL` (requires `cwebp`). It creates smaller previews and lossless 1024 × 1536 originals without modifying the source PNGs.
- Comics appear below the existing poster caption in the black right column. “Why it misleads” belongs to the left column.
- Rebuild just the fallacy detail pages and shared assets with `node scripts/build.mjs --fallacies-only`; this does not rebuild the workbook or unrelated sections.
- Check desktop/mobile layout, full-size viewing, Escape/Close behavior, and keyboard focus before publishing.

### Update Fallacy Detective

- Feature metadata lives in `data/features.json`; article bodies live in `site/features/<slug>.html`.
- Read `FALLACY_DETECTIVE.md` for the research, attribution, and publication standards.
- Follow the December 11 GDP template. Every entry opens with a native ImageGen portrait stating the claim and explaining the flaw or qualified risk, with a meaningful diagram. Center `https://logfall.com` vertically and horizontally in the top-right cell. Check the exported file and both clickable views.
- Use the three sticky links See it, Understand it and Investigate it. Keep the graphic visible and both readings initially closed. Verify short and extended explanations, attributions, all exercise responses, old anchors, keyboard access, scroll highlighting, and desktop and phone layouts.
- Give every main `h3.section-title` a stable `id` and concise `data-nav-label`; the build generates the complete menu from these headings. Do not write a separate article navigation block or group multiple headed sections under one menu item. Run `node --test tests/feature-navigation.test.mjs` when changing article structure or navigation.
- The unified LogFall Verified Cases cloud workflow uses private immutable drafts and a shared publication-owner record; retained local workers remain paused after verified cutover. Each draft needs Phil’s approval. Once approved in its review chat, follow the complete automatic publication handoff in `FALLACY_DETECTIVE.md`; do not ask Phil to copy publishing instructions or repeat that approval.
- Rebuild existing cases with `node scripts/build.mjs --features-only` (no workbook dependency). This also refreshes their sitemap dates. Use `node scripts/build.mjs --site-only` when adding/removing cases or making shared site changes; it rebuilds every public page and the complete sitemap without touching the workbook.
- Public pages live under `/features/` after rebuild.
- For a manual discovery check, use:

```bash
python3 scripts/headline_scout.py --days 7 --limit 18 --out reports/headline-scout/latest.md --json-out reports/headline-scout/latest.json
```

- The public exercise should include self-knowledge and self-control: readers should notice when political sympathy or hostility makes them eager or reluctant to diagnose a fallacy.

### Regenerate Assessment Images or PDF

- Dialogue image rendering: `scripts/render_dialogue_assessment_images.py`
- PDF rendering: `scripts/build_dialogue_assessment_pdf.py`
- Keep final public dialogue panels in `assets/assessment-dialogues/`.
- Keep the public PDF at `output/pdf/logfall-dialogue-assessment.pdf`.
- Keep raw experiments in `output/imagegen/`; they are ignored.

## Verification Shortlist

### Search metadata and previews

- Each page has exactly one main `h1` naming its content. Keep the masthead wordmark as a styled paragraph; preserve the established appearance through its existing classes.
- Keep titles concise and descriptions specific to the page. Fallacy reference snippets derive from the actual definition. Preserve the qualifications in Fallacy Detective titles and descriptions; do not turn a question into an accusation to attract clicks.
- Every feature needs `layout: "three-tier"` and `image` metadata for its 1024 × 1536 portrait, including descriptive alt text. Optional `shareImage` metadata can retain a separate approved landscape social preview. The main article and structured data use the portrait.
- Use the shared author profile and canonical URL. Only include known publication/revision dates; never substitute build time for an editorial date.
- Keep `site/`, `scripts/`, and `tests/` excluded from the GitHub Pages deployment in `_config.yml`. In particular, raw article fragments must not become duplicate public article pages; their generated `/features/<slug>/` pages remain the canonical destinations.
- The generator versions the shared, map and Fallacy Detective stylesheets using their contents. Edit the source CSS and rebuild. A partial build switches to a full site build when a shared stylesheet has changed.
- The sitemap preserves dates for unchanged pages and changes to stylesheet versions alone. Other changed or new pages receive the build date in America/New_York. Partial builds keep the image inventory. Full site builds also remove obsolete entries.
- Keep reference posters at 1024 × 1536. The site uses each entry’s poster for search and sharing previews and includes the poster and original comic in the sitemap. Verify dimensions, links and descriptions when replacing artwork.
- Run `python3 scripts/check_seo.py` and `node --test tests/*.test.mjs`. The site check validates all sitemap destinations, unique titles/descriptions, main headings, canonical/social URLs, local links and anchors, structured data, feature images/dates, and two initially closed readings under the visible verdict.

Use these checks after broad generator changes:

```bash
node scripts/build.mjs --site-only
python3 scripts/check_seo.py
node --test tests/*.test.mjs
rg -n "Fallacy Detective|Interactive Logical Fallacy Map|Assessment:" index.html features/index.html map/index.html assessment/index.html
git status --short
```

For fallacy-page changes, spot-check:

```bash
rg -n "False dilemma|Teaching gauges|What this image shows" fallacies/false-dilemma/index.html
```


For About-page-only copy and related-resource links, rebuild just that page with `node scripts/build.mjs --about-only`. The full build continues to generate it as usual.
