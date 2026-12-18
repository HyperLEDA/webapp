import { FormEvent, ReactElement, useEffect, useState } from "react";
import { calculateDistance } from "@leda/lib/clients/backend";
import { backendClient } from "@leda/lib/clients";
import { formatApiError, formatCaughtError } from "@leda/lib/tap";
import {
  Button,
  CommonTable,
  Quantity,
  QuantityWithError,
  Stack,
} from "@leda/lib/ui";
import {
  formatCoordinateInspectSummary,
  inspectCoordinateQuery,
  parseCoordinateQuery,
} from "../lib/astronomy/parseCoordinateQuery";

const inputClassName =
  "w-full bg-surface-2 border border-border rounded px-3 py-2 text-primary placeholder:text-muted";

type DistanceSolution = {
  distance_mpc: number;
  e_distance_mpc: number;
};

function distanceModulus(distanceMpc: number): number {
  return 5 * Math.log10(distanceMpc) + 25;
}

function modulusUncertainty(distanceMpc: number, eDistanceMpc: number): number {
  return (5 / Math.LN10) * Math.asinh(eDistanceMpc / distanceMpc);
}

export function DistanceCalculatorPage(): ReactElement {
  const [coordinatesInput, setCoordinatesInput] = useState("");
  const [redshiftInput, setRedshiftInput] = useState("");
  const [redshiftErrorInput, setRedshiftErrorInput] = useState("");
  const [calculating, setCalculating] = useState(false);
  const [calculateError, setCalculateError] = useState<string | null>(null);
  const [solutions, setSolutions] = useState<DistanceSolution[] | null>(null);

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
    setSolutions(null);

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

    const redshiftError =
      redshiftErrorInput.trim() === "" ? 0 : Number(redshiftErrorInput);
    if (!Number.isFinite(redshiftError) || redshiftError < 0) {
      setCalculateError("Enter a non-negative redshift uncertainty e_z.");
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
              e_z: redshiftError,
            },
          ],
        },
      });

      if (response.error) {
        throw new Error(formatApiError(response.error));
      }

      setSolutions(response.data.data.results[0].solutions);
    } catch (err) {
      setCalculateError(formatCaughtError(err));
    } finally {
      setCalculating(false);
    }
  }

  const distanceRows = (solutions ?? []).map((solution, index) => ({
    solution: String(index + 1),
    distance: (
      <QuantityWithError
        error={solution.e_distance_mpc}
        unit="Mpc"
        decimalPlaces={2}
      >
        <Quantity value={solution.distance_mpc.toFixed(2)} unit="Mpc" />
      </QuantityWithError>
    ),
    modulus: (
      <QuantityWithError
        error={modulusUncertainty(
          solution.distance_mpc,
          solution.e_distance_mpc,
        )}
        unit="mag"
        decimalPlaces={2}
      >
        <Quantity
          value={distanceModulus(solution.distance_mpc).toFixed(2)}
          unit="mag"
        />
      </QuantityWithError>
    ),
  }));

  return (
    <Stack gap="xl" className="max-w-3xl">
      <div>
        <h2 className="text-3xl font-bold mb-4">Distance calculator</h2>
        <p className="text-sm text-muted">
          Redshift distance from the CF4++ peculiar-velocity reconstruction
          (Courtois et al. 2025). The model is trusted inside 160 Mpc/h with h =
          0.75. The uncertainty currently propagates only the redshift error. A
          line of sight can have more than one distance when infall makes the
          velocity multi-valued.
        </p>
      </div>

      <form onSubmit={handleSubmit}>
        <Stack gap="md">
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

          <div>
            <label htmlFor="redshift-error" className="block mb-1 text-subtle">
              Redshift uncertainty e_z
            </label>
            <input
              id="redshift-error"
              type="text"
              inputMode="decimal"
              value={redshiftErrorInput}
              onChange={(event) => setRedshiftErrorInput(event.target.value)}
              placeholder="0"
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
        </Stack>
      </form>

      {solutions ? (
        <Stack gap="md">
          <h3 className="text-xl font-semibold">Results</h3>
          {solutions.length === 0 ? (
            <p className="text-muted text-sm" role="status">
              No distance inside the CF4++ model (160 Mpc/h).
            </p>
          ) : (
            <>
              {solutions.length > 1 ? (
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
                    hint: (
                      <p>
                        μ = 5 log10(d / Mpc) + 25. The modulus uncertainty is
                        propagated from the distance uncertainty.
                      </p>
                    ),
                  },
                ]}
                data={distanceRows}
              />
            </>
          )}
        </Stack>
      ) : null}
    </Stack>
  );
}
