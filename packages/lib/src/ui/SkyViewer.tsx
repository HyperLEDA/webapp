import { forwardRef } from "react";

import { AladinViewer, type AladinViewerHandle } from "./Aladin";

export type SkySource = {
  ra: number;
  dec: number;
  label: string;
  id?: string | number;
  description?: string;
  color?: string;
};

export type SkyEllipse = {
  ra: number;
  dec: number;
  aDeg: number;
  bDeg: number;
  paDeg?: number;
  color?: string;
  label?: string;
};

export type SkyViewerProps = {
  ra: number;
  dec: number;
  fov?: number;
  className?: string;
  additionalSources?: SkySource[];
  ellipses?: SkyEllipse[];
  legend?: boolean;
  onSourceClick?: (id: string | number) => void;
};

export type SkyViewerHandle = AladinViewerHandle;

export {
  SkyLegend,
  skyLegendEntries,
  type SkyLegendEntry,
} from "./SkyLegend";

export const SkyViewer = forwardRef<SkyViewerHandle, SkyViewerProps>(
  function SkyViewer(props, ref) {
    return <AladinViewer ref={ref} {...props} />;
  },
);
