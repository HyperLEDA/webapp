import { forwardRef } from "react";

import {
  AladinViewer,
  type AladinViewerHandle,
  type SkyViewFrame,
} from "./Aladin";
import type { SkyMarkerKind } from "./markers";

export type { SkyMarkerKind };

export type SkySource = {
  ra: number;
  dec: number;
  label: string;
  id?: string | number;
  description?: string;
  popupTitle?: string;
  color?: string;
  marker?: SkyMarkerKind;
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

export type { SkyViewFrame };

export type SkyViewerProps = {
  ra: number;
  dec: number;
  fov?: number;
  className?: string;
  additionalSources?: SkySource[];
  ellipses?: SkyEllipse[];
  legend?: boolean;
  showSourceLabels?: boolean;
  onSourceClick?: (id: string | number) => void;
  onViewChange?: (view: SkyViewFrame) => void;
};

export type SkyViewerHandle = AladinViewerHandle;

export const SkyViewer = forwardRef<SkyViewerHandle, SkyViewerProps>(
  function SkyViewer(props, ref) {
    return <AladinViewer ref={ref} {...props} />;
  },
);
