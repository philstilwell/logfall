#!/usr/bin/env python3
"""Validate the generated public site without network requests or dependencies."""
from collections import Counter
from datetime import date
from html.parser import HTMLParser
import json
from pathlib import Path
from urllib.parse import unquote, urljoin, urlsplit
import xml.etree.ElementTree as ET

ROOT = Path(__file__).resolve().parents[1]
BASE = "https://logfall.com/"
NS = {"s": "http://www.sitemaps.org/schemas/sitemap/0.9",
      "image": "http://www.google.com/schemas/sitemap-image/1.1"}


class Page(HTMLParser):
    def __init__(self, path):
        super().__init__()
        self.title = ""
        self.h1 = []
        self.main_h1 = 0
        self.heading_levels = []
        self.card_examples = 0
        self.meta = {}
        self.canonical = []
        self.ids = set()
        self.links = []
        self.images = []
        self.schemas = []
        self.open_details = 0
        self.case_levels = []
        self.in_main = False
        self.capture = ""
        self.buffer = ""
        self.feed(path.read_text())

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if "id" in a:
            self.ids.add(a["id"])
        if tag == "main":
            self.in_main = True
        if self.in_main and tag in {"h1", "h2", "h3", "h4", "h5", "h6"}:
            self.heading_levels.append(int(tag[1]))
        if tag == "details" and "card-example" in a.get("class", "").split():
            self.card_examples += 1
        if tag in ("title", "h1") or (tag == "script" and a.get("type") == "application/ld+json"):
            self.capture, self.buffer = tag, ""
            if tag == "h1" and self.in_main:
                self.main_h1 += 1
        if tag == "meta":
            self.meta.setdefault(a.get("name", a.get("property")), []).append(a.get("content", ""))
        if tag == "link" and a.get("rel") == "canonical":
            self.canonical.append(a.get("href"))
        if tag in ("a", "img", "link", "script"):
            target = a.get("href", a.get("src"))
            if target:
                self.links.append(target)
        if tag == "img":
            self.images.append(a)
        if tag == "details" and "case-level" in a.get("class", "").split():
            self.case_levels.append(a.get("id"))
        if tag == "details" and "open" in a:
            self.open_details += 1

    def handle_data(self, text):
        if self.capture:
            self.buffer += text

    def handle_endtag(self, tag):
        if tag == "main":
            self.in_main = False
        if tag != self.capture:
            return
        if tag == "title":
            self.title = self.buffer.strip()
        elif tag == "h1":
            self.h1.append(self.buffer.strip())
        elif tag == "script":
            self.schemas.append(json.loads(self.buffer))
        self.capture = ""

    def value(self, name):
        values = self.meta.get(name, [])
        return values[0] if len(values) == 1 else ""


def local_path(url):
    p = ROOT / unquote(urlsplit(url).path).lstrip("/")
    return p / "index.html" if p.is_dir() else p


def main():
    errors = []
    def check(condition, message):
        if not condition:
            errors.append(message)

    entries = ET.parse(ROOT / "sitemap.xml").findall("s:url", NS)
    urls = [entry.findtext("s:loc", namespaces=NS) for entry in entries]
    check(len(urls) == len(set(urls)), "Duplicate sitemap URL")
    pages = {}
    image_urls = set()
    terms = {}
    guides = json.loads((ROOT / "data/fallacy_guides.json").read_text())
    comics = json.loads((ROOT / "data/comic_illustrations.json").read_text())
    for entry, url in zip(entries, urls):
        check(url.startswith(BASE) and url.endswith("/"), f"Noncanonical sitemap URL: {url}")
        lastmod = entry.findtext("s:lastmod", namespaces=NS)
        if lastmod:
            date.fromisoformat(lastmod)
        path = local_path(url)
        check(path.is_file(), f"Missing sitemap destination: {url}")
        if not path.is_file():
            continue
        page = pages[url] = Page(path)
        check(bool(page.title), f"Missing title: {url}")
        check(bool(page.value("description")), f"Missing/duplicate description: {url}")
        check(len(page.h1) == 1 and page.main_h1 == 1 and page.h1 != ["LogFall"], f"Missing/ambiguous main heading: {url}")
        # The reference and its directories use level two sections with level three cards.
        if url.startswith((BASE + "fallacies/", BASE + "categories/", BASE + "families/")):
            levels = page.heading_levels
            check(levels[:1] == [1] and all(b <= a + 1 for a, b in zip(levels, levels[1:])),
                  f"Skipped heading level: {url}")
        check(page.canonical == [url], f"Canonical mismatch: {url}")
        check(page.value("og:url") == url, f"Social URL mismatch: {url}")
        check(page.value("og:title") == page.title, f"Social title mismatch: {url}")
        check(page.value("og:description") == page.value("description"), f"Social description mismatch: {url}")
        check("noindex" not in page.value("robots"), f"Sitemap page is excluded from indexing: {url}")
        check(bool(page.schemas), f"Missing structured data: {url}")
        check(all("alt" in image for image in page.images), f"Image without alt attribute: {url}")
        image = page.value("og:image")
        check(image.startswith(BASE) and local_path(image).is_file(), f"Missing social image: {url}")
        check(page.value("twitter:image") == image, f"Social images differ: {url}")
        check(page.value("twitter:title") == page.title and page.value("twitter:description") == page.value("description"),
              f"Card text differs from page metadata: {url}")
        check(bool(page.value("og:image:alt")) and page.value("twitter:image:alt") == page.value("og:image:alt"),
              f"Missing or inconsistent image description: {url}")
        listed = [node.text or "" for node in entry.findall("image:image/image:loc", NS)]
        check(len(listed) == len(set(listed)), f"Duplicate sitemap image: {url}")
        destinations = {urljoin(url, target) for target in page.links}
        for src in listed:
            check(src in destinations and src.startswith(BASE + "assets/") and local_path(src).is_file(),
                  f"Sitemap image missing from page or disk: {url} -> {src}")
        image_urls.update(listed)
        primary = next((s["primaryImageOfPage"] for s in page.schemas if "primaryImageOfPage" in s), {})
        if primary:
            check(primary.get("url") == image and image in listed, f"Primary image mismatch: {url}")
            check(str(primary.get("width")) == page.value("og:image:width")
                  and str(primary.get("height")) == page.value("og:image:height")
                  and primary.get("encodingFormat") == page.value("og:image:type"), f"Image metadata mismatch: {url}")
            check(any(urljoin(url, img.get("src", "")) == image and img.get("width") == page.value("og:image:width")
                      and img.get("height") == page.value("og:image:height") for img in page.images),
                  f"Primary image missing or incorrectly sized: {url}")
        if url.startswith(BASE + "fallacies/") and url != BASE + "fallacies/":
            term = next((s.get("mainEntity", {}) for s in page.schemas if s.get("@type") == "WebPage"), {})
            check(term.get("@type") == "DefinedTerm" and term.get("@id") == url + "#term"
                  and term.get("inDefinedTermSet") == {"@id": BASE + "fallacies/#glossary"}
                  and "term" in page.ids and page.h1 == [term.get("name")], f"Invalid glossary term: {url}")
            terms[url] = term.get("@id")
            guide = guides.get(term.get("termCode"), {})
            check({"example", "response", "compare"} <= page.ids, f"Missing example, response or comparison: {url}")
            targets = {BASE + "fallacies/" + slug + "/" for slug in guide.get("compare", [])}
            check(len(targets) == 2 and url not in targets and targets <= destinations,
                  f"Missing or invalid comparison links: {url}")
            check(set(guide.get("aliases", [])) <= set(term.get("alternateName", [])),
                  f"Missing alternative term name: {url}")
            if any(img.get("class") == "detail-illustration-image" for img in page.images):
                check(bool(primary), f"Missing fallacy poster metadata: {url}")
            comic = comics.get(term.get("termCode"))
            if comic:
                check(BASE + comic["full"] in listed, f"Missing comic in sitemap: {url}")

    glossary = pages[BASE + "fallacies/"]
    check(glossary.card_examples == len(terms), "Expected a readable example for each glossary entry")
    check(len(guides) == len(terms), "Expected one guide for each published fallacy")
    collection = next((s.get("mainEntity", {}) for s in glossary.schemas if s.get("@type") == "CollectionPage"), {})
    references = collection.get("hasDefinedTerm", [])
    check("glossary" in glossary.ids and collection.get("@id") == BASE + "fallacies/#glossary"
          and len(references) == len(terms) and {r["url"]: r["@id"] for r in references} == terms,
          "The glossary must link to each published definition exactly once")
    for field, values in [("title", [p.title for p in pages.values()]),
                          ("description", [p.value("description") for p in pages.values()])]:
        for value, count in Counter(values).items():
            check(count == 1, f"Duplicate {field}: {value}")

    for url, page in pages.items():
        for target in page.links:
            resolved = urljoin(url, target)
            parts = urlsplit(resolved)
            if parts.netloc != "logfall.com":
                continue
            check(local_path(resolved).is_file(), f"Broken local link: {url} -> {target}")
            destination = resolved.split("#")[0].split("?")[0]
            if parts.fragment and destination in pages:
                check(unquote(parts.fragment) in pages[destination].ids,
                      f"Broken section link: {url} -> {target}")

    features = json.loads((ROOT / "data/features.json").read_text())
    for feature in features:
        url = f"{BASE}features/{feature['slug']}/"
        page = pages[url]
        article = next((item for item in page.schemas if item.get("@type") == "Article"), {})
        check(article.get("datePublished") == feature["date"], f"Publication date mismatch: {url}")
        check(article.get("dateModified") == feature["updated"], f"Revision date mismatch: {url}")
        check(article.get("author", {}).get("url") == BASE + "about/", f"Missing author profile: {url}")
        check(page.open_details == 0 and page.case_levels == ["reasoning", "evidence"],
              f"Expect two closed readings: {url}")
        check(feature.get("layout") == "three-tier" and feature.get("image") and "poster-description" in page.ids,
              f"Missing visual verdict: {url}")
        if feature.get("image"):
            image = feature["image"]
            image_url = BASE + image["path"]
            check(image_url in image_urls, f"Missing case poster in sitemap: {url}")
            check(article.get("image") == [image_url], f"Article image mismatch: {url}")
            share_image = feature.get("shareImage", image)
            check(page.value("og:image") == BASE + share_image["path"], f"Preview image mismatch: {url}")
            check(page.value("og:image:width") == str(share_image["width"])
                  and page.value("og:image:height") == str(share_image["height"])
                  and page.value("og:image:alt") == share_image["alt"], f"Preview details mismatch: {url}")
            card = "summary_large_image" if share_image["width"] >= 1200 else "summary"
            check(page.value("twitter:card") == card, f"Wrong preview format: {url}")
            check(any(urljoin(url, img["src"]) == image_url
                      and img.get("width") == str(image["width"])
                      and img.get("height") == str(image["height"]) for img in page.images),
                  f"Preview image/dimensions do not match visible article: {url}")

    check("noindex" in Page(ROOT / "404.html").value("robots"), "404 must not be indexed")
    check(f"Sitemap: {BASE}sitemap.xml" in (ROOT / "robots.txt").read_text(), "robots.txt missing sitemap")
    print(json.dumps({"pages_checked": len(pages), "features_checked": len(features),
                      "terms_checked": len(terms), "sitemap_images": len(image_urls),
                      "errors": sorted(set(errors))}, indent=2))
    return 1 if errors else 0


if __name__ == "__main__":
    raise SystemExit(main())
