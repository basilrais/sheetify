const ALLOWED_TAGS = new Set([
  "svg",
  "g",
  "defs",
  "lineargradient",
  "radialgradient",
  "stop",
  "marker",
  "pattern",
  "clippath",
  "mask",
  "title",
  "desc",
  "rect",
  "circle",
  "ellipse",
  "line",
  "polyline",
  "polygon",
  "path",
  "text",
  "tspan",
]);

const STRIP_WITH_CONTENT_TAGS = [
  "script",
  "style",
  "foreignobject",
  "iframe",
  "object",
  "embed",
  "audio",
  "video",
  "canvas",
  "image",
  "a",
  "use",
  "animate",
  "animatemotion",
  "animatetransform",
  "set",
  "link",
  "meta",
];

const ALLOWED_ATTRS = new Set([
  "viewbox",
  "xmlns",
  "width",
  "height",
  "x",
  "y",
  "x1",
  "y1",
  "x2",
  "y2",
  "cx",
  "cy",
  "r",
  "rx",
  "ry",
  "d",
  "points",
  "fill",
  "fill-opacity",
  "fill-rule",
  "stroke",
  "stroke-width",
  "stroke-dasharray",
  "stroke-dashoffset",
  "stroke-linecap",
  "stroke-linejoin",
  "stroke-opacity",
  "opacity",
  "transform",
  "text-anchor",
  "dominant-baseline",
  "alignment-baseline",
  "font-family",
  "font-size",
  "font-weight",
  "font-style",
  "letter-spacing",
  "dx",
  "dy",
  "offset",
  "stop-color",
  "stop-opacity",
  "marker-start",
  "marker-mid",
  "marker-end",
  "markerwidth",
  "markerheight",
  "markerunits",
  "refx",
  "refy",
  "orient",
  "id",
  "clip-path",
  "mask",
  "gradientunits",
  "gradienttransform",
  "patternunits",
  "preserveaspectratio",
  "role",
  "aria-label",
]);

const CANONICAL_ATTR_NAMES: Record<string, string> = {
  viewbox: "viewBox",
  markerwidth: "markerWidth",
  markerheight: "markerHeight",
  markerunits: "markerUnits",
  refx: "refX",
  refy: "refY",
  gradientunits: "gradientUnits",
  gradienttransform: "gradientTransform",
  patternunits: "patternUnits",
  preserveaspectratio: "preserveAspectRatio",
};

const URL_REF_ATTRS = new Set([
  "fill",
  "stroke",
  "marker-start",
  "marker-mid",
  "marker-end",
  "clip-path",
  "mask",
]);

const DANGEROUS_VALUE_RE = /javascript:|vbscript:|data:|expression\s*\(/i;

function decodeHtmlNumericEntities(value: string): string {
  return value
    .replace(/&#x([0-9a-fA-F]+);?/g, (_m, hex: string) => {
      const code = Number.parseInt(hex, 16);
      return Number.isFinite(code) && code > 0 ? String.fromCodePoint(code) : "";
    })
    .replace(/&#(\d+);?/g, (_m, dec: string) => {
      const code = Number.parseInt(dec, 10);
      return Number.isFinite(code) && code > 0 ? String.fromCodePoint(code) : "";
    });
}

function isSafeAttributeValue(attrLower: string, value: string): boolean {
  const normalized = decodeHtmlNumericEntities(value).replace(/[\u0000-\u0020]+/g, "");
  if (DANGEROUS_VALUE_RE.test(value) || DANGEROUS_VALUE_RE.test(normalized)) {
    return false;
  }

  // Only allow local fragment references (#id) in url(...) expressions
  if (normalized.toLowerCase().includes("url(") || value.toLowerCase().includes("url(")) {
    if (!URL_REF_ATTRS.has(attrLower)) {
      return false;
    }
    const matches = [...value.matchAll(/url\(\s*(['"]?)([^)'"]+)\1\s*\)/gi)];
    if (matches.length === 0) return false;
    return matches.every((m) => m[2].trim().startsWith("#"));
  }

  return true;
}

function escapeXmlAttr(value: string): string {
  return value
    .replace(/&(?!(amp|lt|gt|quot|apos|#\d+|#x[\da-fA-F]+);)/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function sanitizeTagAttributes(tagLower: string, rawAttrs: string): string {
  const attrs = new Map<string, string>();
  const attrRe = /([a-zA-Z_:][\w:.-]*)\s*(?:=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;

  for (const match of rawAttrs.matchAll(attrRe)) {
    const rawName = match[1];
    const lowerName = rawName.toLowerCase();
    if (lowerName.startsWith("on") || !ALLOWED_ATTRS.has(lowerName)) {
      continue;
    }
    const rawValue = match[2] ?? match[3] ?? match[4] ?? "";
    const trimmed = rawValue.trim();
    if (!isSafeAttributeValue(lowerName, trimmed)) {
      continue;
    }
    const canonical = CANONICAL_ATTR_NAMES[lowerName] ?? lowerName;
    attrs.set(canonical, trimmed);
  }

  if (tagLower === "svg") {
    attrs.set("xmlns", "http://www.w3.org/2000/svg");
    if (!attrs.has("viewBox")) {
      attrs.set("viewBox", "0 0 360 220");
    }
    attrs.delete("width");
    attrs.delete("height");
    if (!attrs.has("role")) {
      attrs.set("role", "img");
    }
  }

  const serialized: string[] = [];
  for (const [k, v] of attrs.entries()) {
    serialized.push(`${k}="${escapeXmlAttr(v)}"`);
  }
  return serialized.length ? " " + serialized.join(" ") : "";
}

/**
 * Strict allowlist-based SVG sanitizer that runs identically on Node.js and the browser.
 * Strips scripts, foreignObject, event handlers, external URLs, and non-SVG elements.
 */
export function sanitizeSvg(raw: unknown): string | null {
  if (typeof raw !== "string") return null;

  let cleaned = raw
    .replace(/<\?[\s\S]*?\?>/g, "")
    .replace(/<!DOCTYPE[\s\S]*?>/gi, "")
    .replace(/<!--[\s\S]*?-->/g, "")
    .trim();

  const startIdx = cleaned.search(/<svg\b/i);
  const endMatch = cleaned.match(/<\/svg\s*>/i);
  if (startIdx === -1 || !endMatch || endMatch.index === undefined) {
    return null;
  }

  cleaned = cleaned.slice(startIdx, endMatch.index + endMatch[0].length);

  let prevCleaned = "";
  do {
    prevCleaned = cleaned;
    for (const dangerousTag of STRIP_WITH_CONTENT_TAGS) {
      const pairRe = new RegExp(
        `<${dangerousTag}\\b[^>]*>[\\s\\S]*?<\\/${dangerousTag}\\s*>`,
        "gi"
      );
      const selfRe = new RegExp(`<${dangerousTag}\\b[^>]*\\/?>`, "gi");
      cleaned = cleaned.replace(pairRe, "").replace(selfRe, "");
    }
  } while (cleaned !== prevCleaned);

  // Filter every remaining tag against the SVG allowlist
  cleaned = cleaned.replace(
    /<(\/?)([a-zA-Z][\w:-]*)((?:\s+[^<>]*?)?)(\/?)>/g,
    (_full, closingSlash: string, tagName: string, rawAttrs: string, selfSlash: string) => {
      const lowerTag = tagName.toLowerCase();
      if (!ALLOWED_TAGS.has(lowerTag)) {
        return "";
      }
      if (closingSlash) {
        return `</${lowerTag}>`;
      }
      const safeAttrs = sanitizeTagAttributes(lowerTag, rawAttrs ?? "");
      return `<${lowerTag}${safeAttrs}${selfSlash ? " /" : ""}>`;
    }
  );

  // Validate balanced outer <svg> after stripping
  if (!cleaned.startsWith("<svg") || !cleaned.endsWith("</svg>")) {
    return null;
  }

  // Extra browser-side XML parser validation when DOMParser is available
  // Return `cleaned` identically on server and browser to avoid SSR hydration mismatches.
  if (typeof DOMParser !== "undefined") {
    try {
      const doc = new DOMParser().parseFromString(cleaned, "image/svg+xml");
      if (doc.querySelector("parsererror")) {
        return null;
      }
      const svgEl = doc.querySelector("svg");
      return svgEl ? cleaned : null;
    } catch {
      return null;
    }
  }

  return cleaned;
}
