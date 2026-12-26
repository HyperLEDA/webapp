import classNames from "classnames";
import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from "react";

import { Loading } from "../Loading";
import {
  ADDITIONAL_OBJECTS_COLOR,
  ADDITIONAL_OBJECTS_LABEL,
  SkyLegend,
  skyLegendEntries,
} from "./SkyLegend";

const ALADIN_SCRIPT_URL = "/aladin/aladin.js";
const ALADIN_LOGGER_PATH = "/cgi/AladinLiteLogger/log.py";

let aladinScriptPromise: Promise<void> | null = null;
let aladinLoggerSuppressed = false;

function hipsSurveyUrl(surveyPath: string): string {
  return new URL(surveyPath, window.location.origin).href;
}

function fetchInputUrl(input: RequestInfo | URL): string {
  if (input instanceof Request) {
    return input.url;
  }
  if (input instanceof URL) {
    return input.href;
  }
  return input;
}

function suppressAladinLogger(): void {
  if (aladinLoggerSuppressed) {
    return;
  }
  aladinLoggerSuppressed = true;
  const originalFetch = window.fetch.bind(window);
  window.fetch = (input, init) => {
    const url = fetchInputUrl(input);
    if (url.includes(ALADIN_LOGGER_PATH) || url.endsWith("/aladin/log")) {
      return Promise.resolve(new Response(null, { status: 204 }));
    }
    return originalFetch(input, init);
  };
}

function loadAladinScriptTag(): Promise<void> {
  if (window.A) {
    return Promise.resolve();
  }

  return new Promise((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(
      `script[src="${ALADIN_SCRIPT_URL}"]`,
    );
    if (existing) {
      if (window.A) {
        resolve();
        return;
      }
      existing.addEventListener("load", () => resolve(), { once: true });
      existing.addEventListener(
        "error",
        () => reject(new Error("Failed to load Aladin")),
        { once: true },
      );
      return;
    }

    const script = document.createElement("script");
    script.src = ALADIN_SCRIPT_URL;
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error("Failed to load Aladin"));
    document.head.appendChild(script);
  });
}

function loadAladinScript(): Promise<void> {
  if (aladinScriptPromise) {
    return aladinScriptPromise;
  }

  aladinScriptPromise = (async () => {
    try {
      suppressAladinLogger();
      await loadAladinScriptTag();
      if (!window.A) {
        throw new Error("Aladin failed to initialize");
      }
      if (window.A.init) {
        await window.A.init;
      }
    } catch (cause) {
      aladinScriptPromise = null;
      throw cause instanceof Error ? cause : new Error("Failed to load Aladin");
    }
  })();

  return aladinScriptPromise;
}

const ALADIN_SURVEYS = [
  {
    label: "DESI Legacy",
    survey: "/hips/desi-legacy",
  },
  {
    label: "SDSS",
    survey: "/hips/sdss9",
  },
  {
    label: "Pan-STARRS1",
    survey: "/hips/panstarrs",
  },
  {
    label: "DSS",
    survey: "/hips/dss2",
  },
  {
    label: "GALEX",
    survey: "/hips/galex",
  },
  {
    label: "2MASS",
    survey: "/hips/2mass",
  },
  {
    label: "unWISE",
    survey: "/hips/unwise",
  },
] as const;

const DEFAULT_ALADIN_SURVEY = ALADIN_SURVEYS[0].survey;
const ALADIN_MARKER_STYLE = "shape" as const;

const SOURCE_SIZE = 8;
const LABEL_FONT = "14px sans-serif";
const LABEL_PADDING_X = 4;
const LABEL_PADDING_Y = 2;

type SkyMarkerKind =
  "circle" | "star" | "galaxy" | "cluster" | "ism" | "source" | "error";

function strokeMarker(ctx: CanvasRenderingContext2D): void {
  ctx.strokeStyle = "rgba(0, 0, 0, 0.45)";
  ctx.lineWidth = 1;
  ctx.stroke();
}

function drawCircle(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  color: string,
): void {
  const radius = size / 2;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
  strokeMarker(ctx);
}

function drawStar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  color: string,
): void {
  const spikes = 5;
  const outer = size / 2 + 1;
  const inner = outer * 0.42;
  ctx.beginPath();
  for (let i = 0; i < spikes * 2; i += 1) {
    const radius = i % 2 === 0 ? outer : inner;
    const angle = (Math.PI / spikes) * i - Math.PI / 2;
    const px = x + Math.cos(angle) * radius;
    const py = y + Math.sin(angle) * radius;
    if (i === 0) {
      ctx.moveTo(px, py);
    } else {
      ctx.lineTo(px, py);
    }
  }
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  strokeMarker(ctx);
}

function drawGalaxy(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  color: string,
): void {
  ctx.beginPath();
  ctx.ellipse(x, y, size / 2 + 1, size / 3.2, -Math.PI / 5, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
  strokeMarker(ctx);
}

function drawCluster(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  color: string,
): void {
  const radius = size / 4.2;
  const offset = size / 4.4;
  const points: [number, number][] = [
    [x, y - offset],
    [x - offset, y + offset * 0.7],
    [x + offset, y + offset * 0.7],
  ];
  ctx.fillStyle = color;
  for (const [px, py] of points) {
    ctx.beginPath();
    ctx.arc(px, py, radius, 0, Math.PI * 2);
    ctx.fill();
    strokeMarker(ctx);
  }
}

function drawIsm(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  color: string,
): void {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x - size / 6, y, size / 3.2, 0, Math.PI * 2);
  ctx.arc(x + size / 7, y - size / 8, size / 3.6, 0, Math.PI * 2);
  ctx.arc(x + size / 8, y + size / 7, size / 3.8, 0, Math.PI * 2);
  ctx.fill();
  strokeMarker(ctx);
}

function drawSource(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  color: string,
): void {
  const radius = size / 2;
  ctx.beginPath();
  ctx.moveTo(x, y - radius);
  ctx.lineTo(x + radius, y);
  ctx.lineTo(x, y + radius);
  ctx.lineTo(x - radius, y);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  strokeMarker(ctx);
}

function drawError(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  color: string,
): void {
  const radius = size / 2.4;
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(x - radius, y - radius);
  ctx.lineTo(x + radius, y + radius);
  ctx.moveTo(x + radius, y - radius);
  ctx.lineTo(x - radius, y + radius);
  ctx.stroke();
}

function drawMarker(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  color: string,
  marker: SkyMarkerKind | undefined,
): void {
  switch (marker) {
    case "star":
      drawStar(ctx, x, y, size, color);
      return;
    case "galaxy":
      drawGalaxy(ctx, x, y, size, color);
      return;
    case "cluster":
      drawCluster(ctx, x, y, size, color);
      return;
    case "ism":
      drawIsm(ctx, x, y, size, color);
      return;
    case "source":
      drawSource(ctx, x, y, size, color);
      return;
    case "error":
      drawError(ctx, x, y, size, color);
      return;
    case "circle":
    case undefined:
    default:
      drawCircle(ctx, x, y, size, color);
  }
}

function drawLabelWithBackground(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
): void {
  ctx.font = LABEL_FONT;
  const metrics = ctx.measureText(text);
  const ascent = metrics.actualBoundingBoxAscent || 11;
  const descent = metrics.actualBoundingBoxDescent || 3;
  const textWidth = metrics.width;
  const textHeight = ascent + descent;

  const bgX = x;
  const bgY = y - ascent - LABEL_PADDING_Y;
  const bgWidth = textWidth + LABEL_PADDING_X * 2;
  const bgHeight = textHeight + LABEL_PADDING_Y * 2;

  ctx.fillStyle = "rgba(255, 255, 255, 0.88)";
  ctx.fillRect(bgX, bgY, bgWidth, bgHeight);

  ctx.strokeStyle = "rgba(0, 0, 0, 0.25)";
  ctx.lineWidth = 1;
  ctx.strokeRect(bgX + 0.5, bgY + 0.5, bgWidth - 1, bgHeight - 1);

  ctx.fillStyle = "#1a1a1a";
  ctx.fillText(text, x + LABEL_PADDING_X, y);
}

type AladinSourceData = {
  name?: string;
  id?: string | number;
  color?: string;
  marker?: SkyMarkerKind;
  popupTitle?: string;
  popupDesc?: string;
  useMarkerDefaultIcon?: boolean;
};

type AladinCanvasSource = {
  x: number;
  y: number;
  data?: AladinSourceData;
};

function drawSourcePoint(
  source: AladinCanvasSource,
  ctx: CanvasRenderingContext2D,
): void {
  drawMarker(
    ctx,
    source.x,
    source.y,
    SOURCE_SIZE,
    source.data?.color ?? "black",
    source.data?.marker,
  );
}

function drawSourceWithLabel(
  source: AladinCanvasSource,
  ctx: CanvasRenderingContext2D,
): void {
  drawSourcePoint(source, ctx);

  const label = source.data?.name;
  if (!label) {
    return;
  }

  drawLabelWithBackground(ctx, label, source.x + SOURCE_SIZE / 2, source.y);
}

interface AdditionalSource {
  ra: number;
  dec: number;
  label: string;
  id?: string | number;
  description?: string;
  popupTitle?: string;
  color?: string;
  marker?: SkyMarkerKind;
}

interface SkyEllipse {
  ra: number;
  dec: number;
  aDeg: number;
  bDeg: number;
  paDeg?: number;
  color?: string;
  label?: string;
}

export type SkyViewFrame = {
  ra: number;
  dec: number;
  fovX: number;
  fovY: number;
};

interface AladinViewerProps {
  ra: number;
  dec: number;
  fov?: number;
  survey?: string;
  className?: string;
  additionalSources?: AdditionalSource[];
  ellipses?: SkyEllipse[];
  legend?: boolean;
  showSourceLabels?: boolean;
  onSourceClick?: (id: string | number) => void;
  onViewChange?: (view: SkyViewFrame) => void;
}

export type AladinViewerHandle = {
  locate: (ra: number, dec: number, fov?: number) => void;
};

type AladinPopup = {
  setSource: (source: AladinSource) => void;
  show: () => void;
};

type AladinInstance = {
  gotoObject: (target: string) => void;
  gotoRaDec: (ra: number, dec: number) => void;
  setFov: (fov: number) => void;
  getRaDec: () => [number, number];
  getFov: () => [number, number];
  showPopup: (ra: number, dec: number, title: string, content: string) => void;
  addCatalog: (catalog: AladinCatalog) => void;
  addOverlay: (overlay: AladinGraphicOverlay) => void;
  on: (
    event:
      "objectClicked" | "positionChanged" | "zoomChanged" | "resizeChanged",
    callback: (payload?: AladinSource | null) => void,
  ) => void;
  view: {
    fixLayoutDimensions: () => void;
    popup?: AladinPopup;
  };
};

type OpenSkyPopup = {
  id?: string | number;
  ra: number;
  dec: number;
  title: string;
  content: string;
};

function bindPopupToSource(aladin: AladinInstance, source: AladinSource): void {
  const popup = aladin.view.popup;
  if (!popup) {
    return;
  }
  popup.setSource(source);
  popup.show();
}

function findPopupSource(
  sources: AladinSource[],
  popup: OpenSkyPopup,
): AladinSource | undefined {
  return sources.find((source) =>
    popup.id !== undefined
      ? source.data?.id === popup.id
      : source.ra === popup.ra && source.dec === popup.dec,
  );
}

type AladinGraphicOverlay = {
  add: (ellipse: AladinEllipse | AladinEllipse[]) => void;
  show: () => void;
  hide: () => void;
};

type AladinEllipse = {
  ra: number;
  dec: number;
};

export const AladinViewer = forwardRef<AladinViewerHandle, AladinViewerProps>(
  function AladinViewer(
    {
      ra,
      dec,
      fov = 0.5,
      survey = DEFAULT_ALADIN_SURVEY,
      className = "w-full h-96",
      additionalSources,
      ellipses,
      legend = false,
      showSourceLabels = true,
      onSourceClick,
      onViewChange,
    },
    ref,
  ) {
    const containerRef = useRef<HTMLDivElement>(null);
    const aladinDivRef = useRef<HTMLDivElement>(null);
    const aladinRef = useRef<AladinInstance | null>(null);
    const overlaysByLabelRef = useRef<Map<string, AladinGraphicOverlay>>(
      new Map(),
    );
    const sourceCatalogRef = useRef<AladinCatalog | null>(null);
    const catalogSourcesRef = useRef<AladinSource[]>([]);
    const openPopupRef = useRef<OpenSkyPopup | null>(null);
    const viewRef = useRef({ ra, dec, fov });
    const propViewRef = useRef({ ra, dec, fov });
    const onSourceClickRef = useRef(onSourceClick);
    const onViewChangeRef = useRef(onViewChange);
    const [selectedSurvey, setSelectedSurvey] = useState(survey);
    const [scriptReady, setScriptReady] = useState(() => Boolean(window.A));
    const [scriptError, setScriptError] = useState(false);
    const [hiddenLabels, setHiddenLabels] = useState<Set<string>>(
      () => new Set(),
    );
    const additionalSourcesKey = JSON.stringify(additionalSources ?? []);
    const ellipsesKey = JSON.stringify(ellipses ?? []);
    const hasAdditionalObjects = (additionalSources?.length ?? 0) > 0;
    const legendEntries = legend
      ? skyLegendEntries(ellipses, {
          additionalObjects: hasAdditionalObjects,
        })
      : [];
    const hiddenLabelsRef = useRef(hiddenLabels);
    hiddenLabelsRef.current = hiddenLabels;

    if (
      propViewRef.current.ra !== ra ||
      propViewRef.current.dec !== dec ||
      propViewRef.current.fov !== fov
    ) {
      propViewRef.current = { ra, dec, fov };
      viewRef.current = { ra, dec, fov };
    }

    function emitViewChange(options?: { syncFov?: boolean }): void {
      const aladin = aladinRef.current;
      if (!aladin) {
        return;
      }
      const [viewRa, viewDec] = aladin.getRaDec();
      const [fovX, fovY] = aladin.getFov();
      viewRef.current = {
        ra: viewRa,
        dec: viewDec,
        fov: options?.syncFov ? fovX : viewRef.current.fov,
      };
      onViewChangeRef.current?.({
        ra: viewRa,
        dec: viewDec,
        fovX,
        fovY,
      });
    }

    function setAdditionalObjectsVisible(visible: boolean): void {
      const catalog = sourceCatalogRef.current;
      if (!catalog) {
        return;
      }
      if (visible) {
        catalog.show();
      } else {
        catalog.hide();
      }
    }

    function toggleLegendLabel(label: string): void {
      setHiddenLabels((prev) => {
        const next = new Set(prev);
        if (label === ADDITIONAL_OBJECTS_LABEL) {
          if (next.has(label)) {
            next.delete(label);
            setAdditionalObjectsVisible(true);
          } else {
            next.add(label);
            setAdditionalObjectsVisible(false);
          }
          return next;
        }

        const overlay = overlaysByLabelRef.current.get(label);
        if (next.has(label)) {
          next.delete(label);
          overlay?.show();
        } else {
          next.add(label);
          overlay?.hide();
        }
        return next;
      });
    }

    useImperativeHandle(ref, () => ({
      locate(targetRa: number, targetDec: number, targetFov = 0.5) {
        containerRef.current?.scrollIntoView({
          behavior: "smooth",
          block: "start",
        });
        const aladin = aladinRef.current;
        if (!aladin) return;
        viewRef.current = { ra: targetRa, dec: targetDec, fov: targetFov };
        aladin.setFov(targetFov);
        aladin.gotoRaDec(targetRa, targetDec);
      },
    }));

    useEffect(() => {
      onSourceClickRef.current = onSourceClick;
    }, [onSourceClick]);

    useEffect(() => {
      onViewChangeRef.current = onViewChange;
    }, [onViewChange]);

    useEffect(() => {
      setSelectedSurvey(survey);
    }, [survey]);

    useEffect(() => {
      let cancelled = false;

      loadAladinScript()
        .then(() => {
          if (!cancelled) {
            setScriptReady(true);
            setScriptError(false);
          }
        })
        .catch(() => {
          if (!cancelled) {
            setScriptError(true);
          }
        });

      return () => {
        cancelled = true;
      };
    }, []);

    useEffect(() => {
      const aladinApi = window.A;
      if (!scriptReady || !aladinApi || !aladinDivRef.current) {
        return undefined;
      }

      try {
        aladinDivRef.current.replaceChildren();

        const {
          ra: initialRa,
          dec: initialDec,
          fov: initialFov,
        } = viewRef.current;
        const aladin = aladinApi.aladin(aladinDivRef.current, {
          survey: hipsSurveyUrl(selectedSurvey),
          fov: initialFov,
          showReticle: false,
          showZoomControl: true,
          showFullscreenControl: false,
          showLayersControl: true,
          showCooGridControl: false,
        });

        aladin.gotoRaDec(initialRa, initialDec);
        aladin.setFov(initialFov);
        aladinRef.current = aladin;

        aladin.on("objectClicked", (object) => {
          if (!object) {
            return;
          }
          const id = object.data?.id;
          if (onSourceClickRef.current) {
            if (id !== undefined) {
              onSourceClickRef.current(id);
            }
            return;
          }
          const title = object.data?.popupTitle;
          const content = object.data?.popupDesc ?? "";
          if (title) {
            openPopupRef.current = {
              id,
              ra: object.ra,
              dec: object.dec,
              title,
              content,
            };
            aladin.showPopup(object.ra, object.dec, title, content);
            bindPopupToSource(aladin, object);
          }
        });
        aladinDivRef.current
          .querySelector(".aladin-closeBtn")
          ?.addEventListener("click", () => {
            openPopupRef.current = null;
          });
        aladin.on("positionChanged", () => {
          emitViewChange();
        });
        aladin.on("zoomChanged", () => {
          emitViewChange({ syncFov: true });
        });
        aladin.on("resizeChanged", () => {
          emitViewChange();
        });

        const nameCatalog = aladinApi.catalog({
          [ALADIN_MARKER_STYLE]: showSourceLabels
            ? drawSourceWithLabel
            : drawSourcePoint,
          color: "black",
          displayLabel: false,
          sourceSize: SOURCE_SIZE,
        });
        aladin.addCatalog(nameCatalog);
        sourceCatalogRef.current = nameCatalog;

        // SAFETY: ellipsesKey is JSON.stringify of SkyEllipse[].
        const skyEllipses = JSON.parse(ellipsesKey) as SkyEllipse[];
        overlaysByLabelRef.current = new Map();
        skyEllipses.forEach((ellipse) => {
          const overlay = aladinApi.graphicOverlay({
            color: ellipse.color ?? "#38bdf8",
            lineWidth: 1,
          });
          aladin.addOverlay(overlay);
          overlay.add(
            aladinApi.ellipse(
              ellipse.ra,
              ellipse.dec,
              ellipse.aDeg,
              ellipse.bDeg,
              ellipse.paDeg ?? 0,
            ),
          );
          if (ellipse.label) {
            overlaysByLabelRef.current.set(ellipse.label, overlay);
            if (hiddenLabelsRef.current.has(ellipse.label)) {
              overlay.hide();
            }
          }
        });

        emitViewChange();
      } catch (error) {
        console.error("Error initializing Aladin:", error);
        aladinRef.current = null;
        sourceCatalogRef.current = null;
      }

      return () => {
        overlaysByLabelRef.current = new Map();
        sourceCatalogRef.current = null;
        catalogSourcesRef.current = [];
        openPopupRef.current = null;
        aladinRef.current = null;
      };
    }, [scriptReady, selectedSurvey, ellipsesKey, showSourceLabels]);

    useEffect(() => {
      const aladinApi = window.A;
      const catalog = sourceCatalogRef.current;
      if (!aladinApi || !catalog) {
        return;
      }

      catalog.removeAll();
      catalogSourcesRef.current = [];

      // SAFETY: additionalSourcesKey is JSON.stringify of AdditionalSource[].
      const sources = JSON.parse(additionalSourcesKey) as AdditionalSource[];
      sources.forEach((source) => {
        const data: AladinSourceData = {
          name: source.label,
          id: source.id,
          color: source.color ?? ADDITIONAL_OBJECTS_COLOR,
          marker: source.marker,
        };
        if (source.description || source.popupTitle) {
          data.popupTitle =
            source.popupTitle ?? source.description ?? source.label;
          data.popupDesc = source.popupTitle ? (source.description ?? "") : "";
        }
        const catalogSource = aladinApi.source(source.ra, source.dec, data);
        catalog.addSources(catalogSource);
        catalogSourcesRef.current.push(catalogSource);
      });

      setAdditionalObjectsVisible(
        !hiddenLabelsRef.current.has(ADDITIONAL_OBJECTS_LABEL),
      );

      const aladin = aladinRef.current;
      const openPopup = openPopupRef.current;
      if (aladin && openPopup) {
        const popupSource = findPopupSource(
          catalogSourcesRef.current,
          openPopup,
        );
        if (popupSource) {
          bindPopupToSource(aladin, popupSource);
        } else {
          aladin.showPopup(
            openPopup.ra,
            openPopup.dec,
            openPopup.title,
            openPopup.content,
          );
        }
      }
    }, [
      additionalSourcesKey,
      scriptReady,
      selectedSurvey,
      ellipsesKey,
      showSourceLabels,
    ]);

    useEffect(() => {
      const aladin = aladinRef.current;
      const host = aladinDivRef.current;
      if (!aladin || !host) {
        return undefined;
      }

      function syncLayoutAndView(): void {
        const current = aladinRef.current;
        const node = aladinDivRef.current;
        if (
          !current ||
          node === null ||
          node.clientWidth < 32 ||
          node.clientHeight < 32
        ) {
          return;
        }
        current.view.fixLayoutDimensions();
        current.setFov(viewRef.current.fov);
        current.gotoRaDec(viewRef.current.ra, viewRef.current.dec);
        emitViewChange();
      }

      syncLayoutAndView();

      const observer = new ResizeObserver(() => {
        syncLayoutAndView();
      });
      observer.observe(host);

      const frame = window.requestAnimationFrame(() => {
        window.requestAnimationFrame(syncLayoutAndView);
      });
      const timer = window.setTimeout(syncLayoutAndView, 100);

      return () => {
        window.cancelAnimationFrame(frame);
        window.clearTimeout(timer);
        observer.disconnect();
      };
    }, [ra, dec, fov, scriptReady, selectedSurvey, ellipsesKey]);

    return (
      <div
        ref={containerRef}
        className="flex h-full min-h-0 flex-1 flex-col gap-2"
      >
        <SkyLegend
          entries={legendEntries}
          hiddenLabels={hiddenLabels}
          onToggle={legend ? toggleLegendLabel : undefined}
        />
        {!scriptReady && !scriptError ? (
          <div className={classNames("border min-h-0", className)}>
            <Loading message="Loading sky viewer..." />
          </div>
        ) : scriptError ? (
          <div
            className={classNames(
              "border flex items-center justify-center text-subtle text-sm min-h-0",
              className,
            )}
          >
            Failed to load sky viewer
          </div>
        ) : (
          <div
            ref={aladinDivRef}
            className={classNames("border min-h-0", className)}
          />
        )}
        <select
          value={selectedSurvey}
          onChange={(event) => setSelectedSurvey(event.target.value)}
          className="bg-surface-2 border border-border rounded px-3 py-2 text-primary text-sm w-full shrink-0"
          aria-label="Image survey"
          disabled={!scriptReady}
        >
          {ALADIN_SURVEYS.map((option) => (
            <option key={option.survey} value={option.survey}>
              {option.label}
            </option>
          ))}
        </select>
      </div>
    );
  },
);

type AladinMarkerRenderer = (
  source: AladinCanvasSource,
  ctx: CanvasRenderingContext2D,
) => void;

type AladinCatalogOptions = {
  displayLabel?: boolean;
  sourceSize?: number;
  color?: string;
} & Partial<Record<typeof ALADIN_MARKER_STYLE, string | AladinMarkerRenderer>>;

interface AladinCatalog {
  addSources: (sources: AladinSource | AladinSource[]) => void;
  removeAll: () => void;
  show: () => void;
  hide: () => void;
}

interface AladinSource {
  ra: number;
  dec: number;
  data?: AladinSourceData;
  properties?: AladinSourceData;
}

declare global {
  interface Window {
    A?: {
      init?: Promise<void>;
      aladin: (
        element: HTMLElement,
        options?: {
          survey?: string;
          fov?: number;
          showReticle?: boolean;
          showZoomControl?: boolean;
          showFullscreenControl?: boolean;
          showLayersControl?: boolean;
          showCooGridControl?: boolean;
        },
      ) => AladinInstance;
      catalog: (options?: AladinCatalogOptions) => AladinCatalog;
      source: (
        ra: number,
        dec: number,
        properties?: AladinSourceData,
      ) => AladinSource;
      marker: (
        ra: number,
        dec: number,
        properties?: AladinSourceData,
      ) => AladinSource;
      graphicOverlay: (options?: {
        color?: string;
        lineWidth?: number;
        lineDash?: number[];
      }) => AladinGraphicOverlay;
      ellipse: (
        ra: number,
        dec: number,
        radiusRaDeg: number,
        radiusDecDeg: number,
        rotationDeg: number,
        options?: { color?: string },
      ) => AladinEllipse;
    };
  }
}
