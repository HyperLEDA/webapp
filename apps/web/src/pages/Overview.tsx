import { ReactElement, useEffect } from "react";
import { config } from "@leda/lib/config";
import { Card, Link, Markdown } from "@leda/lib/ui";
import { catalogs, descriptionDoc } from "./docs";
import { TapTableName } from "./TapTableName";

export function OverviewPage(): ReactElement {
  useEffect(() => {
    document.title = "Overview | LEDA";
  }, []);

  const host = new URL(config.backendBaseUrl).hostname;
  const description = descriptionDoc.replace(/\$\{HOST\}/g, host);

  return (
    <div className="flex flex-col gap-4">
      <Card variant="block">
        <Markdown blocks>{description}</Markdown>
      </Card>
      <Card variant="block">
        <ul className="flex flex-col gap-2">
          {catalogs.map((entry) => (
            <li key={entry.catalog}>
              <div className="flex items-start justify-between gap-3">
                <Link href={`/overview/${entry.catalog}`}>{entry.title}</Link>
                <TapTableName table={entry.table} />
              </div>
              <p className="text-sm text-muted mt-0.5">{entry.description}</p>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
