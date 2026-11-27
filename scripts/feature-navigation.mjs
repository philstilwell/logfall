// Article headings are the single source for the static, no-JavaScript menu.
export function buildFeatureNavigation(contentHtml) {
  const readAttributes = (source) => Object.fromEntries(
    Array.from(source.matchAll(/([^\s=/>]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g),
      ([, name, doubleQuoted, singleQuoted]) => [name, doubleQuoted ?? singleQuoted]),
  );
  const ids = new Set();
  const links = [];
  for (const [, attributes] of contentHtml.matchAll(/<h3\b([^>]*)>[\s\S]*?<\/h3>/g)) {
    const attrs = readAttributes(attributes);
    if (!attrs.class?.split(/\s+/).includes("section-title")) continue;
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(attrs.id || "") || ids.has(attrs.id)) {
      throw new Error(`Feature section heading needs a unique, stable ID: ${attrs.id || "(missing)"}`);
    }
    const label = attrs["data-nav-label"]?.trim();
    if (!label) throw new Error(`Feature section heading needs data-nav-label: ${attrs.id}`);
    ids.add(attrs.id);
    // Attribute values are already HTML-escaped; preserve their entities as text.
    const safeLabel = label.replaceAll("<", "&lt;").replaceAll(">", "&gt;");
    links.push(`<a href="#${attrs.id}">${safeLabel}</a>`);
  }
  if (!links.length) throw new Error("Feature article has no section headings");
  return `<nav class="feature-jump-links" aria-label="In this investigation">${links.join("")}</nav>`;
}
