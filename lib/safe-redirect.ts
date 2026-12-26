/**
 * Resolves a safe internal redirect path on the same origin to prevent open-redirect attacks.
 */
export function resolveSafeNextPath(rawNext: string | null, origin: string, fallback = "/dashboard"): string {
  if (!rawNext) return fallback;

  const trimmed = rawNext.trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//")) {
    return fallback;
  }

  try {
    const base = new URL(origin);
    const target = new URL(trimmed, base);
    if (
      (target.protocol === "http:" || target.protocol === "https:") &&
      target.host === base.host &&
      !target.pathname.startsWith("//")
    ) {
      return `${target.pathname}${target.search}${target.hash}`;
    }
  } catch {
    return fallback;
  }

  return fallback;
}
