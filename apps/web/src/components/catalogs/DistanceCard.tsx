import { ReactElement } from "react";
import { Catalogs, Schema } from "@leda/lib/clients/backend";
import { Quantity, QuantityWithError } from "@leda/lib/ui";
import {
  bibcodeMarkdownSelect,
  CatalogCard,
  CatalogNoData,
  Field,
} from "./CatalogCard";

function distanceSqlQuery(pgc: number): string {
  return `SELECT
  r.pgc
, m.id AS method
, d.modulus
, d.em_modulus
, d.ep_modulus
, c.scatter
, ${bibcodeMarkdownSelect()}
FROM distance.data AS d
  JOIN distance.calibrations AS c ON d.calib_id = c.id
  JOIN distance.methods AS m ON c.method_id = m.id
  JOIN layer0.records AS r ON d.record_id = r.id
  JOIN layer0.tables AS t ON r.table_id = t.id
  JOIN common.bib AS bib ON t.bib = bib.id
WHERE r.pgc = ${pgc}`;
}

export function DistanceCard({
  catalogs,
  schema,
  pgc,
  anchorId,
  className,
}: {
  catalogs: Catalogs;
  schema: Schema;
  pgc: number;
  anchorId?: string;
  className?: string;
}): ReactElement {
  const distance = catalogs.distance;
  const unit = schema.units.distance.d;

  return (
    <CatalogCard
      title="Distance"
      originalDataSql={distance ? distanceSqlQuery(pgc) : undefined}
      anchorId={anchorId}
      className={className}
    >
      {!distance && <CatalogNoData />}
      {distance && (
        <Field label={distance.method}>
          <div className="flex flex-col">
            <QuantityWithError
              error={distance.e_d}
              unit={unit}
              decimalPlaces={2}
            >
              <Quantity value={distance.d.toFixed(2)} unit={unit} />
            </QuantityWithError>
            <span className="text-xs text-muted">{distance.indicator}</span>
          </div>
        </Field>
      )}
    </CatalogCard>
  );
}
