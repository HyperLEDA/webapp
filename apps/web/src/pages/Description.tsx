import { ReactElement, useEffect } from "react";
import { Card, Link, Markdown } from "@leda/lib/ui";
import { catalogs, descriptionDoc } from "./docs";
import { TapTableName } from "./TapTableName";

export function DescriptionPage(): ReactElement {
  useEffect(() => {
    document.title = "Description & Catalogs | LEDA";
  }, []);

  return (
    <div className="flex flex-col gap-4">
      <Card title="Description" variant="block">
        <Markdown blocks>{descriptionDoc}</Markdown>
      </Card>
      <Card title="Catalogs" variant="block">
        <ul className="flex flex-col gap-4">
          {catalogs.map((entry) => (
            <li key={entry.catalog}>
              <div className="flex items-start justify-between gap-3">
                <Link href={`/description/${entry.catalog}`}>
                  {entry.title}
                </Link>
                <TapTableName table={entry.table} />
              </div>
              <p className="text-sm text-muted mt-1">{entry.description}</p>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
