import { ReactElement, ReactNode } from "react";
import { Catalogs, Geometry } from "@leda/lib/clients/backend";
import { Quantity } from "@leda/lib/ui";
import {
  bibcodeMarkdownSelect,
  CatalogCard,
  CatalogNoData,
  Field,
} from "./CatalogCard";

function geometrySqlQuery(pgc: number): string {
  return `SELECT
  r.pgc
, e.band
, e.method
, e.level
, e.a
, e.e_a
, e.b
, e.e_b
, e.pa
, e.e_pa
, e.isophote
, ${bibcodeMarkdownSelect()}
FROM photometry.ellipse AS e
  JOIN layer0.records AS r ON e.record_id = r.id
  JOIN layer0.tables AS t ON r.table_id = t.id
  JOIN common.bib AS bib ON t.bib = bib.id
WHERE r.pgc = ${pgc}`;
}

function hasGeometry(geometry: Geometry | null | undefined): boolean {
  if (geometry === null || geometry === undefined) {
    return false;
  }

  return [
    geometry.a25,
    geometry.b25,
    geometry.pa25,
    geometry.a_re,
    geometry.b_re,
    geometry.pa_re,
  ].some((value) => value !== null && value !== undefined);
}

function axisField(
  label: string,
  value: number | null | undefined,
): ReactElement | null {
  if (value === null || value === undefined) {
    return null;
  }

  return (
    <Field label={label}>
      <Quantity value={value.toFixed(2)} unit="arcsec" />
    </Field>
  );
}

function paField(
  label: string,
  value: number | null | undefined,
): ReactElement | null {
  if (value === null || value === undefined) {
    return null;
  }

  return (
    <Field label={label}>
      <Quantity value={value.toFixed(1)} unit="°" spaced={false} />
    </Field>
  );
}

function hasEllipseValues(
  a: number | null | undefined,
  b: number | null | undefined,
  pa: number | null | undefined,
): boolean {
  return [a, b, pa].some((value) => value !== null && value !== undefined);
}

function EllipseColumn({
  title,
  a,
  b,
  pa,
}: {
  title: string;
  a: number | null | undefined;
  b: number | null | undefined;
  pa: number | null | undefined;
}): ReactElement {
  return (
    <section className="min-w-0 space-y-2">
      <h4 className="text-sm font-semibold text-muted">{title}</h4>
      <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 text-base">
        {axisField("Major", a)}
        {axisField("Minor", b)}
        {paField("PA", pa)}
      </dl>
    </section>
  );
}

export function GeometryCard({
  catalogs,
  pgc,
  anchorId,
  className,
}: {
  catalogs: Catalogs;
  pgc: number;
  anchorId?: string;
  className?: string;
}): ReactElement {
  const geometry = catalogs.geometry;
  const hasData = hasGeometry(geometry);

  let body: ReactNode = <CatalogNoData />;
  if (hasData && geometry) {
    const columns: ReactElement[] = [];
    if (hasEllipseValues(geometry.a25, geometry.b25, geometry.pa25)) {
      columns.push(
        <EllipseColumn
          key="d25"
          title="25-mag isophote"
          a={geometry.a25}
          b={geometry.b25}
          pa={geometry.pa25}
        />,
      );
    }
    if (hasEllipseValues(geometry.a_re, geometry.b_re, geometry.pa_re)) {
      columns.push(
        <EllipseColumn
          key="re"
          title="Half-light"
          a={geometry.a_re}
          b={geometry.b_re}
          pa={geometry.pa_re}
        />,
      );
    }

    body = (
      <div
        className={
          columns.length > 1
            ? "grid grid-cols-1 gap-4 md:grid-cols-2 md:gap-0 md:divide-x md:divide-border [&>*:first-child]:md:pr-4 [&>*:last-child]:md:pl-4"
            : undefined
        }
      >
        {columns}
      </div>
    );
  }

  return (
    <CatalogCard
      title="Geometry"
      variant="block"
      originalDataSql={hasData ? geometrySqlQuery(pgc) : undefined}
      anchorId={anchorId}
      className={className}
    >
      {body}
    </CatalogCard>
  );
}
