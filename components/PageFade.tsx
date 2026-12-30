import { ViewTransition, type ReactNode } from "react";

/** Fades a page in and out when a link moves between pages. Styled by .page in globals.css. */
export function PageFade({ children }: { children: ReactNode }) {
  return (
    <ViewTransition enter="page" exit="page" default="none">
      <div>{children}</div>
    </ViewTransition>
  );
}
