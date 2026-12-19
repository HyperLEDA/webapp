import { ReactElement, useEffect } from "react";
import { config } from "@leda/lib/config";
import { Card, Link, Markdown, Stack } from "@leda/lib/ui";
import { catalogs, descriptionDoc, type Catalog } from "./docs";
import { TapTableName } from "./TapTableName";

function CatalogOverviewItem({ entry }: { entry: Catalog }): ReactElement {
  return (
    <div>
      <div className="flex items-start justify-between gap-1">
        <Link href={`/overview/${entry.catalog}`}>{entry.title}</Link>
        <TapTableName table={entry.table} />
      </div>
      <p className="text-sm text-muted mt-0.5">{entry.description}</p>
    </div>
  );
}

export function OverviewPage(): ReactElement {
  useEffect(() => {
    document.title = "Overview | LEDA";
  }, []);

  const host = new URL(config.backendBaseUrl).hostname;
  const description = descriptionDoc.replace(/\$\{HOST\}/g, host);

  return (
    <Stack>
      <Card variant="block">
        <Markdown blocks>{description}</Markdown>
      </Card>
      <Card variant="block">
        <Stack>
          {catalogs.map((entry) => (
            <CatalogOverviewItem key={entry.catalog} entry={entry} />
          ))}
        </Stack>
      </Card>
    </Stack>
  );
}
