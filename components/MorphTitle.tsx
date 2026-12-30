import { ViewTransition, type ReactNode } from "react";
import type { Project } from "@/content/projects";

/**
 * A project's title, wherever it appears. Following a link between two pages that
 * both show it moves and resizes the one title. The motion is .title-morph in
 * globals.css. Give every title the same max width in em, so it breaks into the same
 * lines at every size and the motion is a clean change of scale. The browser's own Back button swaps pages without it.
 */
export function MorphTitle({ slug, children }: { slug: Project["slug"]; children: ReactNode }) {
  return (
    <ViewTransition name={`title-${slug}`} share="title-morph" default="none">
      {children}
    </ViewTransition>
  );
}
