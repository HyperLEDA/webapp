import { FormEvent, ReactElement, useEffect, useState } from "react";
import { calculateDistance } from "@leda/lib/clients/backend";
import { backendClient } from "@leda/lib/clients";
import { formatApiError, formatCaughtError } from "@leda/lib/tap";
import { Button, CommonTable } from "@leda/lib/ui";
import {
  formatCoordinateInspectSummary,
  inspectCoordinateQuery,
  parseCoordinateQuery,
} from "../lib/astronomy/parseCoordinateQuery";

const inputClassName =
  "w-full bg-surface-2 border border-border rounded px-3 py-2 text-primary placeholder:text-muted";

function formatNumber(value: number): string {
  return value.toLocaleString(undefined, { maximumFractionDigits: 2 });
}

function distanceModulus(distanceMpc: number): number {
  return 5 * Math.log10(distanceMpc) + 25;
}

export function DistanceCalculatorPage(): ReactElement {
  const [coordinatesInput, setCoordinatesInput] = useState("");
  const [redshiftInput, setRedshiftInput] = useState("");
  const [calculating, setCalculating] = useState(false);
  const [calculateError, setCalculateError] = useState<string | null>(null);
  const [distancesMpc, setDistancesMpc] = useState<number[] | null>(null);

  const coordinateHint = formatCoordinateInspectSummary(
    inspectCoordinateQuery(coordinatesInput),
  );

  useEffect(() => {
    document.title = "Distance calculator | LEDA";
  }, []);

  async function handleSubmit(
    event: FormEvent<HTMLFormElement>,
  ): Promise<void> {
    event.preventDefault();
    setCalculateError(null);
    setDistancesMpc(null);

    const coordinateQuery = parseCoordinateQuery(coordinatesInput);
    if (!coordinateQuery) {
      setCalculateError(
        'Enter valid J2000 equatorial coordinates (e.g. J123049.42+122328.0, 12h 30m 49.42s +12d 23m 28.0", or 171.145 +12.674).',
      );
      return;
    }

    if (coordinateQuery.system !== "j2000") {
      setCalculateError(
        "Distance calculation requires J2000 equatorial coordinates.",
      );
      return;
    }

    const redshift = Number(redshiftInput);
    if (!Number.isFinite(redshift)) {
      setCalculateError("Enter a heliocentric redshift z.");
      return;
    }

    setCalculating(true);

    try {
      const response = await calculateDistance({
        client: backendClient,
        body: {
          targets: [
            {
              coordinate: { ra: coordinateQuery.lon, dec: coordinateQuery.lat },
              z: redshift,
            },
          ],
        },
      });

      if (response.error) {
        throw new Error(formatApiError(response.error));
      }

      setDistancesMpc(response.data.data.results[0].distances_mpc);
    } catch (err) {
      setCalculateError(formatCaughtError(err));
    } finally {
      setCalculating(false);
    }
  }

  const distanceRows = (distancesMpc ?? []).map((distance, index) => ({
    solution: String(index + 1),
    distance: formatNumber(distance),
    modulus: formatNumber(distanceModulus(distance)),
  }));

  return (
    <div className="max-w-3xl flex flex-col gap-6">
      <div>
        <h2 className="text-3xl font-bold mb-4">Distance calculator</h2>
        <p className="text-sm text-muted">
          Redshift distance from the CF4++ peculiar-velocity reconstruction
          (Courtois et al. 2025). The model is trusted inside 160 Mpc/h with h =
          0.75. A line of sight can have more than one distance when infall
          makes the velocity multi-valued.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="coordinates" className="block mb-1 text-subtle">
            Coordinates (J2000)
          </label>
          <input
            id="coordinates"
            type="text"
            required
            value={coordinatesInput}
            onChange={(event) => setCoordinatesInput(event.target.value)}
            placeholder="171.145 +12.674"
            className={inputClassName}
            disabled={calculating}
          />
          {coordinateHint ? (
            <p className="mt-1 text-sm text-muted">{coordinateHint}</p>
          ) : null}
        </div>

        <div>
          <label htmlFor="redshift" className="block mb-1 text-subtle">
            Heliocentric redshift z
          </label>
          <input
            id="redshift"
            type="text"
            inputMode="decimal"
            required
            value={redshiftInput}
            onChange={(event) => setRedshiftInput(event.target.value)}
            placeholder="0.00382"
            className={inputClassName}
            disabled={calculating}
          />
        </div>

        <Button type="submit" disabled={calculating}>
          {calculating ? "Calculating…" : "Calculate"}
        </Button>

        {calculateError ? (
          <p className="text-danger text-sm" role="alert">
            {calculateError}
          </p>
        ) : null}
      </form>

      {distancesMpc ? (
        <div className="flex flex-col gap-4">
          <h3 className="text-xl font-semibold">Results</h3>
          {distancesMpc.length === 0 ? (
            <p className="text-muted text-sm" role="status">
              No distance inside the CF4++ model (160 Mpc/h).
            </p>
          ) : (
            <>
              {distancesMpc.length > 1 ? (
                <p className="text-sm text-muted">
                  This line of sight has more than one distance solution.
                </p>
              ) : null}
              <CommonTable
                columns={[
                  {
                    slug: "solution",
                    label: "Solution",
                    width: "fit",
                  },
                  {
                    slug: "distance",
                    label: "Distance (Mpc)",
                    width: "fit",
                  },
                  {
                    slug: "modulus",
                    label: "Distance modulus (mag)",
                    width: "fit",
                    hint: <p>μ = 5 log10(d / Mpc) + 25.</p>,
                  },
                ]}
                data={distanceRows}
              />
            </>
          )}
        </div>
      ) : null}
    </div>
  );
}
