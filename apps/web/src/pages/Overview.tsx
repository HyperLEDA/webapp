import { ReactElement, useEffect } from "react";
import { config } from "@leda/lib/config";
import { Card, Link, Markdown, Stack } from "@leda/lib/ui";
import { catalogs, descriptionDoc } from "./docs";
import { TapTableName } from "./TapTableName";

export function OverviewPage(): ReactElement {
  useEffect(() => {
    document.title = "Overview | LEDA";
  }, []);

  const host = new URL(config.backendBaseUrl).hostname;
  const description = descriptionDoc.replace(/\$\{HOST\}/g, host);

  return (
    <Stack gap="md">
      <Card variant="block">
        <Markdown blocks>{description}</Markdown>
      </Card>
      <Card variant="block">
        <Stack as="ul" gap="sm">
          {catalogs.map((entry) => (
            <li key={entry.catalog}>
              <Stack direction="row" align="start" justify="between" gap="sm">
                <Link href={`/overview/${entry.catalog}`}>{entry.title}</Link>
                <TapTableName table={entry.table} />
              </Stack>
              <p className="text-sm text-muted mt-0.5">{entry.description}</p>
            </li>
          ))}
        </Stack>
      </Card>
    </Stack>
  );
}
