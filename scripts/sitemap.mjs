// Preserve crawl dates across rebuilds; only changed HTML receives a new date.
export function readSitemapDates(xml, siteUrl) {
  const dates = new Map();
  for (const [, block] of xml.matchAll(/<url>([\s\S]*?)<\/url>/g)) {
    const location = block.match(/<loc>([^<]+)<\/loc>/)?.[1];
    const date = block.match(/<lastmod>(\d{4}-\d{2}-\d{2})<\/lastmod>/)?.[1];
    if (location?.startsWith(siteUrl)) dates.set(location.slice(siteUrl.length), date || "");
  }
  return dates;
}

export function recordPageChange(dates, relativePath, previous, next, date) {
  if (!/(?:^|\/)index\.html$/.test(relativePath)) return;
  const canonicalPath = relativePath.replace(/index\.html$/, "");
  if (previous !== next) dates.set(canonicalPath, date);
  else if (!dates.has(canonicalPath)) dates.set(canonicalPath, "");
}
