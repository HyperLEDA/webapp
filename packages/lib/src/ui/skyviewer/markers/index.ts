import * as circle from "./circle";
import * as cluster from "./cluster";
import * as error from "./error";
import * as galaxy from "./galaxy";
import * as ism from "./ism";
import * as source from "./source";
import * as star from "./star";

export type SkyMarkerKind =
  "circle" | "star" | "galaxy" | "cluster" | "ism" | "source" | "error";

export function drawMarker(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  color: string,
  marker: SkyMarkerKind | undefined,
): void {
  switch (marker) {
    case "star":
      star.draw(ctx, x, y, size, color);
      return;
    case "galaxy":
      galaxy.draw(ctx, x, y, size, color);
      return;
    case "cluster":
      cluster.draw(ctx, x, y, size, color);
      return;
    case "ism":
      ism.draw(ctx, x, y, size, color);
      return;
    case "source":
      source.draw(ctx, x, y, size, color);
      return;
    case "error":
      error.draw(ctx, x, y, size, color);
      return;
    case "circle":
    case undefined:
    default:
      circle.draw(ctx, x, y, size, color);
  }
}
