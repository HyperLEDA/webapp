export function getSourceLink(bibcode: string): string {
  return `https://scixplorer.org/abs/${bibcode}/abstract`;
}

export function sqlQueryLink(sql: string): string {
  return `/sql?q=${encodeURIComponent(sql)}`;
}
