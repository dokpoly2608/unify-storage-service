/** Lowercase, dash-separated slug from arbitrary text. Falls back to "project". */
export function slugify(input: string): string {
  const slug = input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 64);
  return slug || "project";
}

/** Current UTC time as "YYYY-MM-DD HH:MM:SS" (matches the mysql2 dateStrings format). */
export function nowMysql(): string {
  return new Date().toISOString().slice(0, 19).replace("T", " ");
}
