export function normalizeText(value: string | undefined): string {
  return (value ?? "")
    .toLowerCase()
    .replace(/[*:()[\]{}.,!?/\\|_-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function compactKey(value: string | undefined): string {
  return normalizeText(value).replace(/\s+/g, "_");
}

export function includesAny(haystack: string, needles: string[]): boolean {
  const normalized = normalizeText(haystack);
  return needles.some((needle) => normalized.includes(normalizeText(needle)));
}

export function profileHashSeed(values: unknown): string {
  const json = JSON.stringify(values);
  let hash = 0;
  for (let i = 0; i < json.length; i += 1) {
    hash = (hash * 31 + json.charCodeAt(i)) >>> 0;
  }
  return hash.toString(16);
}
