import { ReactElement } from "react";
import { getSourceLink, isBibcode } from "../astronomy";
import { Link } from "./Link";

export function BibliographyRef({ code }: { code: string }): ReactElement {
  if (!isBibcode(code)) {
    return <span>{code}</span>;
  }

  return (
    <Link href={getSourceLink(code)} external>
      {code}
    </Link>
  );
}
