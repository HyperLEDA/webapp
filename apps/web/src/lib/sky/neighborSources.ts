import { angularDistanceDeg } from "@leda/lib/astronomy";
import { PgcObject, Schema } from "@leda/lib/clients/backend";
import type { SkyMarkerKind, SkySource } from "@leda/lib/ui";

const NEIGHBOR_SOURCE_COLOR = "#84cc16";

const GALAXY_NATURES = new Set(["G", "IG", "M", "M2", "M3", "M+"]);
const CLUSTER_NATURES = new Set(["cl*", "OC", "GC"]);
const ISM_NATURES = new Set(["HII", "Neb", "PNe", "SNR"]);

export function markerKindForNature(
  typeName: string | null | undefined,
): SkyMarkerKind {
  if (typeName === "*") {
    return "star";
  }
  if (typeName !== null && typeName !== undefined) {
    if (GALAXY_NATURES.has(typeName)) {
      return "galaxy";
    }
    if (CLUSTER_NATURES.has(typeName)) {
      return "cluster";
    }
    if (ISM_NATURES.has(typeName)) {
      return "ism";
    }
  }
  return "circle";
}

function natureText(typeName: string | null | undefined): string {
  if (typeName === null || typeName === undefined || typeName === "") {
    return "Unknown";
  }
  return typeName;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function formatAngularSeparation(distanceDeg: number): string {
  const arcsec = distanceDeg * 3600;
  if (arcsec < 60) {
    return `${arcsec.toFixed(1)}″`;
  }
  const arcmin = arcsec / 60;
  if (arcmin < 60) {
    return `${arcmin.toFixed(1)}′`;
  }
  return `${distanceDeg.toFixed(2)}°`;
}

function popupField(label: string, value: string): string {
  return `<div class="leda-popup-field"><span class="leda-popup-label">${escapeHtml(label)}</span><span class="leda-popup-value" title="${escapeHtml(value)}">${escapeHtml(value)}</span></div>`;
}

export function neighborPopupTitle(object: PgcObject): string {
  const name = escapeHtml(
    object.catalogs.designation?.name || `PGC ${object.pgc}`,
  );
  const nature = escapeHtml(natureText(object.catalogs.nature?.type_name));
  return `<div class="leda-popup-header"><a class="leda-popup-name" href="/object/${object.pgc}">${name}</a><span class="leda-popup-nature">${nature}</span></div>`;
}

export function neighborPopupDescription(
  object: PgcObject,
  current: { ra: number; dec: number } | null,
  schema: Schema,
): string {
  const fields = [
    popupField("PGC", String(object.pgc)),
    popupField("Nature", natureText(object.catalogs.nature?.type_name)),
  ];

  const coordinates = object.catalogs.coordinates?.equatorial;
  if (current !== null && coordinates) {
    fields.push(
      popupField(
        "Separation",
        formatAngularSeparation(
          angularDistanceDeg(
            current.ra,
            current.dec,
            coordinates.ra,
            coordinates.dec,
          ),
        ),
      ),
    );
  }

  const velocity = object.catalogs.corrected_cz?.heliocentric;
  if (velocity !== undefined) {
    const unit = schema.units.corrected_cz.heliocentric.v;
    fields.push(popupField("V_hel", `${velocity.v.toFixed(0)} ${unit}`));
  }

  return `<div class="leda-popup-grid">${fields.join("")}</div>`;
}

export function objectsToNeighborSources(
  objects: PgcObject[],
  current: PgcObject,
  schema: Schema,
): SkySource[] {
  const currentCoordinates = current.catalogs.coordinates?.equatorial;
  const currentPosition = currentCoordinates
    ? { ra: currentCoordinates.ra, dec: currentCoordinates.dec }
    : null;

  return objects.flatMap((object) => {
    if (object.pgc === current.pgc) {
      return [];
    }
    const coordinates = object.catalogs.coordinates;
    if (coordinates === null || coordinates === undefined) {
      return [];
    }
    return [
      {
        ra: coordinates.equatorial.ra,
        dec: coordinates.equatorial.dec,
        label: object.catalogs.designation?.name || `PGC ${object.pgc}`,
        id: object.pgc,
        color: NEIGHBOR_SOURCE_COLOR,
        marker: markerKindForNature(object.catalogs.nature?.type_name),
        popupTitle: neighborPopupTitle(object),
        description: neighborPopupDescription(object, currentPosition, schema),
      },
    ];
  });
}
