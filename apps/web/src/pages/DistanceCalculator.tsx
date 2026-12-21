import { ReactElement, useEffect, useState } from "react";
import { calculateDistance } from "@leda/lib/clients/backend";
import { backendClient } from "@leda/lib/clients";
import { formatApiError, formatCaughtError } from "@leda/lib/tap";
import {
  Button,
  CommonTable,
  Form,
  formControlClassName,
  Quantity,
  QuantityWithError,
  Stack,
} from "@leda/lib/ui";
import {
  formatCoordinateInspectSummary,
  inspectCoordinateQuery,
  parseCoordinateQuery,
} from "../lib/astronomy/parseCoordinateQuery";

type DistanceFormValues = {
  coordinates: string;
  redshift: string;
  redshiftError: string;
};

const DEFAULTS: DistanceFormValues = {
  coordinates: "",
  redshift: "",
  redshiftError: "",
};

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
  const [form] = Form.useForm(DEFAULTS);
  const values = Form.useWatch(form);
  const [calculating, setCalculating] = useState(false);
  const [calculateError, setCalculateError] = useState<string | null>(null);
  const [solutions, setSolutions] = useState<DistanceSolution[] | null>(null);

  const coordinateHint = formatCoordinateInspectSummary(
    inspectCoordinateQuery(values.coordinates),
  );

  useEffect(() => {
    document.title = "Distance calculator | LEDA";
  }, []);

  async function handleFinish(current: DistanceFormValues): Promise<void> {
    setCalculateError(null);
    setSolutions(null);

    const coordinateQuery = parseCoordinateQuery(current.coordinates);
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

    const redshift = Number(current.redshift);
    if (!Number.isFinite(redshift)) {
      setCalculateError("Enter a heliocentric redshift z.");
      return;
    }

    const redshiftError =
      current.redshiftError.trim() === "" ? 0 : Number(current.redshiftError);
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
    <Stack>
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

      <Form
        form={form}
        initialValues={DEFAULTS}
        busy={calculating}
        error={calculateError}
        onValuesChange={() => {
          setCalculateError(null);
        }}
        onFinish={(current) => {
          void handleFinish(current);
        }}
      >
        <div className="space-y-5">
          <div>
            <Form.Item name="coordinates" label="Coordinates (J2000)">
              <input
                type="text"
                required
                placeholder="171.145 +12.674"
                className={formControlClassName}
              />
            </Form.Item>
            {coordinateHint ? (
              <p className="mt-1 text-sm text-muted">{coordinateHint}</p>
            ) : null}
          </div>

          <Form.Item name="redshift" label="Heliocentric redshift z">
            <input
              type="text"
              inputMode="decimal"
              required
              placeholder="0.00382"
              className={formControlClassName}
            />
          </Form.Item>

          <Form.Item name="redshiftError" label="Redshift uncertainty e_z">
            <input
              type="text"
              inputMode="decimal"
              placeholder="0"
              className={formControlClassName}
            />
          </Form.Item>

          <Form.Actions>
            <Button type="submit" disabled={calculating}>
              {calculating ? "Calculating…" : "Calculate"}
            </Button>
          </Form.Actions>
        </div>
      </Form>

      {solutions ? (
        <Stack>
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
