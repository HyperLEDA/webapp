import { ReactElement, ReactNode } from "react";
import { MdHelpOutline } from "react-icons/md";
import { AppTooltip } from "./AppTooltip";

interface HintProps {
  children?: ReactElement;
  hintContent: ReactNode;
  className?: string;
  trigger?: "icon" | "child";
  placement?: "auto" | "top" | "right" | "bottom" | "left";
}

export function Hint(props: HintProps): ReactElement {
  const trigger = props.trigger ?? "icon";
  const placement = props.placement ?? "auto";

  if (trigger === "child") {
    return (
      <AppTooltip content={props.hintContent} placement={placement}>
        {props.children}
      </AppTooltip>
    );
  }

  return (
    <div
      className={`flex items-center justify-center gap-2 ${props.className ?? ""}`}
    >
      <div>{props.children}</div>
      <div>
        <AppTooltip content={props.hintContent} placement={placement}>
          <MdHelpOutline />
        </AppTooltip>
      </div>
    </div>
  );
}
