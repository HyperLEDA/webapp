import { ReactElement } from "react";
import { MdOpenInNew } from "react-icons/md";
import { Catalogs, Schema } from "@leda/lib/clients/backend";
import {
  CollapsibleCell,
  Hint,
  Link,
  Quantity,
  QuantityWithError,
} from "@leda/lib/ui";
import hubbleSequence from "../../lib/astronomy/hubbleSequence.json";
import {
  bibcodeMarkdownSelect,
  CatalogCard,
  CatalogCardAction,
  Field,
  getSourceLink,
} from "./CatalogCard";

function morphologyHint(t: number): string {
  const nearest = Math.min(11, Math.max(-6, Math.round(t)));
  // SAFETY: nearest is clamped to [-6, 11], matching keys in hubbleSequence.json.
  const stage = hubbleSequence[String(nearest) as keyof typeof hubbleSequence];
  return `${stage.design}: ${stage.description}`;
}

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

export function IdentityCard({
  pgc,
  catalogs,
  schema,
  className,
}: {
  pgc: number;
  catalogs: Catalogs;
  schema: Schema;
  className?: string;
}): ReactElement {
  const name = catalogs.designation?.name || `PGC ${pgc}`;
  const redshift = catalogs.redshift;
  const morphology = catalogs.morphology;
  const heliocentric = catalogs.corrected_cz?.heliocentric;
  const heliocentricUnits = schema.units.corrected_cz.heliocentric;
  const distance = catalogs.distance;
  const distanceUnit = schema.units.distance.d;
  const ohpMirrorUrl = `http://atlas.obs-hp.fr/hyperleda/ledacat.cgi?o=%23${pgc}`;
  const identityActions: CatalogCardAction[] = [
    {
      title: "Open OHP mirror",
      icon: MdOpenInNew,
      href: ohpMirrorUrl,
    },
  ];

  return (
    <CatalogCard
      title={name}
      actions={identityActions}
      originalDataSql={distance ? distanceSqlQuery(pgc) : undefined}
      className={className}
    >
      <Field label="PGC">{pgc}</Field>
      {catalogs.nature?.type_name && (
        <Field label="Nature">{catalogs.nature.type_name}</Field>
      )}
      {catalogs.additional_designations &&
        catalogs.additional_designations.length > 0 && (
          <Field label="Also known as">
            <CollapsibleCell
              resetKey={`${pgc}:${catalogs.additional_designations.length}`}
              collapsedMaxHeightClassName="max-h-24"
              contentClassName="text-base"
            >
              <ul className="list-none grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1">
                {catalogs.additional_designations.map((d, i) => (
                  <li key={i} className="flex items-center gap-2 min-w-0">
                    <span>{d.name}</span>
                    <Hint
                      hintContent={
                        <span>
                          <Link
                            href={getSourceLink(d.source.bibcode)}
                            external
                          >
                            {d.source.bibcode}
                          </Link>
                          {`. ${d.source.title}. ${d.source.authors.join(", ")}. ${d.source.year}`}
                        </span>
                      }
                      className="gap-1"
                    />
                  </li>
                ))}
              </ul>
            </CollapsibleCell>
          </Field>
        )}
      {redshift !== null && redshift !== undefined && (
        <Field label="Redshift">
          <QuantityWithError error={redshift.e_z} decimalPlaces={5}>
            {redshift.z.toFixed(5)}
          </QuantityWithError>
        </Field>
      )}
      {heliocentric !== undefined && (
        <Field label="Heliocentric">
          <QuantityWithError
            error={heliocentric.e_v}
            unit={heliocentricUnits.v}
          >
            <Quantity
              value={heliocentric.v.toFixed(0)}
              unit={heliocentricUnits.v}
            />
          </QuantityWithError>
        </Field>
      )}
      {distance && (
        <Field label="Distance">
          <div className="flex flex-col">
            <QuantityWithError
              error={distance.e_d}
              unit={distanceUnit}
              decimalPlaces={2}
            >
              <Quantity value={distance.d.toFixed(2)} unit={distanceUnit} />
            </QuantityWithError>
            <span className="text-xs text-muted">
              {distance.method} · {distance.indicator}
            </span>
          </div>
        </Field>
      )}
      {morphology !== null && morphology !== undefined && (
        <Field label="Morphology">
          <Hint
            hintContent={morphologyHint(morphology.t)}
            className="gap-1 justify-start"
          >
            {morphology.em !== null &&
            morphology.em !== undefined &&
            morphology.ep !== null &&
            morphology.ep !== undefined &&
            morphology.em === morphology.ep ? (
              <QuantityWithError error={morphology.em} decimalPlaces={1}>
                {morphology.t.toFixed(1)}
              </QuantityWithError>
            ) : (
              <span>
                {morphology.t.toFixed(1)}
                {morphology.em !== null &&
                morphology.em !== undefined &&
                morphology.ep !== null &&
                morphology.ep !== undefined
                  ? ` (+${morphology.ep.toFixed(1)}/−${morphology.em.toFixed(1)})`
                  : null}
              </span>
            )}
          </Hint>
        </Field>
      )}
    </CatalogCard>
  );
}
