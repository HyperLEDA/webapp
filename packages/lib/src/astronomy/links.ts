const BIBCODE_PATTERN = /^([0-9]{4}[A-Za-z0-9&.]{5}[A-Za-z0-9.]{9}[A-Z.])$/;

export function isBibcode(code: string): boolean {
  return BIBCODE_PATTERN.test(code);
}

export function getSourceLink(bibcode: string): string {
  return `https://scixplorer.org/abs/${bibcode}/abstract`;
}

export function sqlQueryLink(sql: string): string {
  return `/sql?q=${encodeURIComponent(sql)}`;
}
