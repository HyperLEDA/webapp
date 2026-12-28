import { ReactElement, ReactNode } from "react";
import { Schema } from "@leda/lib/clients/backend";
import {
  Declination,
  Quantity,
  QuantityWithError,
  RightAscension,
} from "@leda/lib/ui";

type ObjectSummaryCatalogs = {
  coordinates?: {
    equatorial: {
      ra: number;
      dec: number;
      e_ra: number;
      e_dec: number;
    };
  } | null;
  redshift?: {
    z: number;
    e_z: number;
  } | null;
  nature?: {
    type_name: string;
  } | null;
};

export function ObjectSummary({
  catalogs,
  schema,
  name,
  layout = "rows",
  showCoordinates = true,
  astrometryPrecisionArcsec,
  separationArcsec,
  pValue,
}: {
  catalogs: ObjectSummaryCatalogs;
  schema: Schema;
  name: ReactNode;
  layout?: "rows" | "columnar";
  showCoordinates?: boolean;
  astrometryPrecisionArcsec?: number | null;
  separationArcsec?: number | null;
  pValue?: ReactNode;
}): ReactElement {
  const equatorial = catalogs.coordinates?.equatorial;
  const redshift = catalogs.redshift;
  const nature = catalogs.nature;
  const raUnit = schema.units.coordinates.equatorial.ra || "deg";
  const eRaUnit = schema.units.coordinates.equatorial.e_ra || raUnit;
  const eDecUnit = schema.units.coordinates.equatorial.e_dec || raUnit;
  const showAstrometryPrecision = astrometryPrecisionArcsec !== undefined;
  const showSeparation = separationArcsec !== undefined;

  const nameField = (
    <>
      <dt className="text-muted">Name</dt>
      <dd>{name}</dd>
    </>
  );

  const natureField = nature?.type_name ? (
    <>
      <dt className="text-muted">Nature</dt>
      <dd>{nature.type_name}</dd>
    </>
  ) : null;

  const astrometryPrecisionField = showAstrometryPrecision ? (
    <>
      <dt className="text-muted">Astrometry precision</dt>
      <dd>
        {astrometryPrecisionArcsec !== null ? (
          <>
            ±{" "}
            <Quantity
              value={astrometryPrecisionArcsec.toFixed(2)}
              unit="arcsec"
            />
          </>
        ) : (
          "—"
        )}
      </dd>
    </>
  ) : null;

  const separationField = showSeparation ? (
    <>
      <dt className="text-muted">Separation</dt>
      <dd>
        {separationArcsec !== null ? `${separationArcsec.toFixed(1)}″` : "—"}
      </dd>
    </>
  ) : null;

  const pValueField =
    pValue === undefined ? null : (
      <>
        <dt className="text-muted">p-value</dt>
        <dd className="tabular-nums">{pValue}</dd>
      </>
    );

  const raField =
    showCoordinates && equatorial ? (
      <>
        <dt className="text-muted">RA</dt>
        <dd>
          <QuantityWithError error={equatorial.e_ra} unit={eRaUnit}>
            <RightAscension value={equatorial.ra} />
          </QuantityWithError>
        </dd>
      </>
    ) : null;

  const decField =
    showCoordinates && equatorial ? (
      <>
        <dt className="text-muted">Dec</dt>
        <dd>
          <QuantityWithError error={equatorial.e_dec} unit={eDecUnit}>
            <Declination value={equatorial.dec} />
          </QuantityWithError>
        </dd>
      </>
    ) : null;

  const redshiftField = redshift ? (
    <>
      <dt className="text-muted">Redshift</dt>
      <dd>
        <QuantityWithError error={redshift.e_z} decimalPlaces={5}>
          {redshift.z.toFixed(5)}
        </QuantityWithError>
      </dd>
    </>
  ) : null;

  if (layout === "columnar") {
    return (
      <dl className="flex flex-wrap items-start gap-x-6 gap-y-1 text-sm">
        <div className="min-w-0">{nameField}</div>
        {separationField && <div className="min-w-0">{separationField}</div>}
        {pValueField && <div className="min-w-0">{pValueField}</div>}
        {natureField && <div className="min-w-0">{natureField}</div>}
        {astrometryPrecisionField && (
          <div className="min-w-0">{astrometryPrecisionField}</div>
        )}
        {raField && <div className="min-w-0">{raField}</div>}
        {decField && <div className="min-w-0">{decField}</div>}
        {redshiftField && <div className="min-w-0">{redshiftField}</div>}
      </dl>
    );
  }

  return (
    <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
      {nameField}
      {separationField}
      {pValueField}
      {natureField}
      {astrometryPrecisionField}
      {raField}
      {decField}
      {redshiftField}
    </dl>
  );
}
