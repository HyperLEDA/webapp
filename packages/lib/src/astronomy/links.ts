export function getSourceLink(bibcode: string): string {
  return `https://scixplorer.org/abs/${bibcode}/abstract`;
}

export function originalDataCatalogLink(sql: string): string {
  return `/data-catalog/query?q=${encodeURIComponent(sql)}`;
}
