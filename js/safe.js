export function safeParse(rawString, fallback = null) {
  if (typeof rawString !== "string") return fallback;
  const trimmed = rawString.trim();
  if (!trimmed) return fallback;

  try {
    return JSON.parse(trimmed);
  } catch {
    return fallback;
  }
}