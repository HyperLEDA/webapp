import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";

export function skyPopupHtml(
  description: ReactNode | undefined,
): string | undefined {
  if (
    description === undefined ||
    description === null ||
    description === false ||
    description === true ||
    description === ""
  ) {
    return undefined;
  }

  return renderToStaticMarkup(<>{description}</>);
}
